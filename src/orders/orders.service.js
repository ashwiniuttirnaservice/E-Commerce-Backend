const { Injectable, Inject, NotFoundException, ForbiddenException, BadRequestException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');
const { CartService } = require('../cart/cart.service');
const { ProductsService } = require('../products/products.service');
const { CouponsService } = require('../coupons/coupons.service');
const { AddressesService } = require('../addresses/addresses.service');
const { PaymentsService } = require('../payments/payments.service');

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

    const order = await this.orderModel.create({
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

    for (const item of items) {
      await this.productsService.adjustStock(item.productId, -item.quantity, item.variantSku);
    }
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

  /** Called by PaymentsController once an ATOM callback has been signature-verified. */
  async markPaymentResult(orderId, success) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');

    if (success) {
      order.paymentStatus = 'paid';
      if (order.orderStatus === 'pending') order.orderStatus = 'confirmed';
    } else {
      order.paymentStatus = 'failed';
    }
    await order.save();
    return order;
  }

  async updateStatus(id, orderStatus) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundException('Order not found');
    order.orderStatus = orderStatus;
    await order.save();
    return order;
  }

  async requestCancellation(userId, id) {
    const order = await this.findOwned(userId, id);
    if (!['pending', 'confirmed'].includes(order.orderStatus)) {
      throw new ForbiddenException('This order can no longer be cancelled');
    }
    order.orderStatus = 'cancelled';
    await order.save();

    for (const item of order.items) {
      await this.productsService.adjustStock(item.productId, item.quantity, item.variantSku);
    }

    return order;
  }
}

module.exports = { OrdersService };
