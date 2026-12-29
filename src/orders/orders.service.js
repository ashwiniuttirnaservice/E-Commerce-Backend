const {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');
const { CartService } = require('../cart/cart.service');
const { ProductsService } = require('../products/products.service');
const { CouponsService } = require('../coupons/coupons.service');
const { AddressesService } = require('../addresses/addresses.service');
const { PaymentsService } = require('../payments/payments.service');

/** If ATOM cannot confirm a payment's status, keep the stock on hold this long before giving up. */
const MAX_UNRESOLVED_HOLD_MS = 24 * 60 * 60 * 1000;

const DELIVERY_FEE = 0; // flat free delivery for this scaffold; wire up shipping rules as needed

@Injectable()
class OrdersService {
  constructor(
    @InjectModel('Order') orderModel,
    @Inject(CartService) cartService,
    @Inject(ProductsService) productsService,
    @Inject(CouponsService) couponsService,
    @Inject(AddressesService) addressesService,
    @Inject(PaymentsService) paymentsService,
  ) {
    this.orderModel = orderModel;
    this.cartService = cartService;
    this.productsService = productsService;
    this.couponsService = couponsService;
    this.addressesService = addressesService;
    this.paymentsService = paymentsService;
  }

  /**
   * Creates an order from the user's current cart. Price, stock and coupon are all
   * rechecked here against the database — the cart/frontend figures are never trusted.
   */
  async createFromCart(userId, { addressId, paymentMethod, couponCode }) {
    const cart = await this.cartService.getOrCreate(userId);
    if (!cart.items.length) {
      throw new BadRequestException('Cart is empty');
    }
    if (!['cod', 'online'].includes(paymentMethod)) {
      throw new BadRequestException('Invalid payment method');
    }

    const address = await this.addressesService.findOwned(userId, addressId);

    const products = await this.productsService.findPublishedByIds(
      cart.items.map((item) => item.productId),
    );

    const items = [];
    for (const cartItem of cart.items) {
      const product = products.get(cartItem.productId.toString());
      if (!product) {
        throw new BadRequestException(
          'An item in your cart is no longer available. Please review your cart and try again.',
        );
      }
      if (this.productsService.availableStock(product, cartItem.variantSku) < cartItem.quantity) {
        throw new BadRequestException(`"${product.name}" does not have enough stock`);
      }
      const variant = (product.variants || []).find((v) => v.sku === cartItem.variantSku);
      const unitPrice = (variant && variant.priceOverride) || product.salePrice || product.price;
      items.push({
        productId: product._id,
        name: product.name,
        variantSku: cartItem.variantSku,
        quantity: cartItem.quantity,
        unitPrice,
        lineTotal: unitPrice * cartItem.quantity,
      });
    }

    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const { discount, coupon } = await this.couponsService.validateAndCompute(couponCode, subtotal);
    const total = Math.max(0, subtotal - discount + DELIVERY_FEE);

    await this.reserveItems(items);

    const order = await this.createOrReleaseStock({
      userId,
      items,
      address: {
        recipientName: address.recipientName,
        phone: address.phone,
        addressLine: address.addressLine,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
      },
      subtotal,
      discount,
      deliveryFee: DELIVERY_FEE,
      total,
      couponCode: coupon ? coupon.code : undefined,
      paymentMethod,
      paymentStatus: 'pending',
      orderStatus: 'pending',
    });

    if (coupon) {
      await this.couponsService.markUsed(coupon._id);
    }
    if (paymentMethod === 'cod') {
      await this.paymentsService.recordCodPayment(order._id, total);
    }

    cart.items = [];
    await cart.save();

    return order;
  }

  /** Reserves stock for every item, or for none of them. */
  async reserveItems(items) {
    const reserved = [];
    try {
      for (const item of items) {
        const ok = await this.productsService.reserveStock(item.productId, item.quantity, item.variantSku);
        if (!ok) throw new BadRequestException(`"${item.name}" does not have enough stock`);
        reserved.push(item);
      }
    } catch (err) {
      await this.releaseItems(reserved);
      throw err;
    }
  }

  async releaseItems(items) {
    for (const item of items) {
      const ok = await this.productsService.releaseStock(item.productId, item.quantity, item.variantSku);
      if (!ok) {
        console.warn(`[orders] stock not returned, product or option was removed — productId=${item.productId} sku=${item.variantSku}`);
      }
    }
  }

  async createOrReleaseStock(data) {
    try {
      return await this.orderModel.create(data);
    } catch (err) {
      await this.releaseItems(data.items);
      throw err;
    }
  }

  listForUser(userId) {
    return this.orderModel.find({ userId }).sort({ createdAt: -1 });
  }

  async findOwned(userId, id) {
    const order = await this.orderModel.findOne({ _id: id, userId });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  listAllForAdmin(filter = {}) {
    return this.orderModel.find(filter).sort({ createdAt: -1 });
  }

  async findByIdForAdmin(id) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  /** Records a payment result that has been verified with ATOM. Safe to call more than once. */
  async markPaymentResult(orderId, success) {
    if (!success) {
      // A failed attempt must never undo another attempt that was paid.
      await this.orderModel.updateOne(
        { _id: orderId, paymentStatus: { $nin: ['paid', 'refunded'] } },
        { $set: { paymentStatus: 'failed' } },
      );
      return this.findByIdForAdmin(orderId);
    }

    await this.orderModel.updateOne(
      { _id: orderId, paymentStatus: { $ne: 'refunded' } },
      { $set: { paymentStatus: 'paid' } },
    );
    await this.orderModel.updateOne(
      { _id: orderId, orderStatus: 'pending' },
      { $set: { orderStatus: 'confirmed' } },
    );

    const order = await this.findByIdForAdmin(orderId);
    if (order.orderStatus === 'cancelled' && order.paymentStatus === 'paid') {
      return this.handlePaidAfterCancel(order);
    }
    return order;
  }

  /** Money arrived for a cancelled order: revive it if it only timed out and stock remains. */
  async handlePaidAfterCancel(order) {
    if (order.cancelReason === 'payment_timeout') {
      try {
        return await this.changeStatus(order, 'confirmed');
      } catch (err) {
        console.error(`[orders] could not revive order ${order._id}:`, err.message);
      }
    }
    console.error(`[orders] REFUND NEEDED — order ${order._id} is cancelled but was paid`);
    return order;
  }

  /** Asks ATOM about unsettled payment attempts and updates the order if one was paid. */
  async reconcilePayment(order) {
    const { paid, unresolved } = await this.paymentsService.reconcileAttempts(order._id);
    const updated = paid ? await this.markPaymentResult(order._id, true) : order;
    return { order: updated, paid, unresolved };
  }

  async updateStatus(id, orderStatus) {
    const allowed = this.orderModel.schema.path('orderStatus').enumValues;
    if (!allowed.includes(orderStatus)) {
      throw new BadRequestException('Order status is not valid');
    }
    return this.changeStatus(await this.findByIdForAdmin(id), orderStatus);
  }

  async requestCancellation(userId, id) {
    const order = await this.findOwned(userId, id);
    if (!['pending', 'confirmed'].includes(order.orderStatus)) {
      throw new ForbiddenException('This order can no longer be cancelled');
    }
    return this.changeStatus(order, 'cancelled');
  }

  /**
   * The only place an existing order's status moves in or out of "cancelled".
   * Stock is returned on the way in and taken again on the way out. The update
   * applies only if the status is unchanged since it was read, so stock can
   * never be returned twice for one cancellation.
   */
  async changeStatus(order, orderStatus, { cancelReason, onlyIf = {} } = {}) {
    if (order.orderStatus === orderStatus) return order;

    const reopening = order.orderStatus === 'cancelled';
    if (reopening) await this.reserveItems(order.items);

    let updated;
    try {
      updated = await this.orderModel.findOneAndUpdate(
        { ...onlyIf, _id: order._id, orderStatus: order.orderStatus },
        cancelReason
          ? { $set: { orderStatus, cancelReason } }
          : { $set: { orderStatus }, $unset: { cancelReason: '' } },
        { returnDocument: 'after' },
      );
      if (!updated) {
        throw new ConflictException('This order was just updated. Please refresh and try again.');
      }
    } catch (err) {
      if (reopening) await this.releaseItems(order.items);
      throw err;
    }

    if (orderStatus === 'cancelled') await this.releaseItems(order.items);
    return updated;
  }

  /** Cancels online orders left unpaid for longer than `maxAgeMs` and returns their stock. */
  async expireUnpaidOrders(maxAgeMs) {
    const cutoff = new Date(Date.now() - maxAgeMs);
    const unpaid = { paymentMethod: 'online', paymentStatus: { $in: ['pending', 'failed'] } };
    const orders = await this.orderModel.find({
      ...unpaid,
      orderStatus: 'pending',
      createdAt: { $lt: cutoff },
    });

    let expired = 0;
    for (const order of orders) {
      try {
        // The customer may have retried recently and still be paying.
        if (await this.paymentsService.hasAttemptSince(order._id, cutoff)) continue;

        const { paid, unresolved } = await this.reconcilePayment(order);
        if (paid) continue;
        if (unresolved && Date.now() - order.createdAt.getTime() < MAX_UNRESOLVED_HOLD_MS) continue;

        await this.changeStatus(order, 'cancelled', { cancelReason: 'payment_timeout', onlyIf: unpaid });
        expired += 1;
      } catch (err) {
        console.error(`[orders] could not expire order ${order._id}:`, err.message);
      }
    }
    return expired;
  }
}

module.exports = { OrdersService };
