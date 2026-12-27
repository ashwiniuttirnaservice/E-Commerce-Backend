const { Injectable, Inject, BadRequestException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');
const { ProductsService } = require('../products/products.service');

@Injectable()
class CartService {
  constructor(@InjectModel('Cart') cartModel, @Inject(ProductsService) productsService) {
    this.cartModel = cartModel;
    this.productsService = productsService;
  }

  async getOrCreate(userId) {
    let cart = await this.cartModel.findOne({ userId });
    if (!cart) {
      cart = await this.cartModel.create({ userId, items: [] });
    }
    return cart;
  } 

  async addItem(userId, { productId, variantSku, quantity = 1 }) {
    const product = await this.productsService.findById(productId);
    if (product.status !== 'published') {
      throw new BadRequestException('This product is no longer available');
    }
    if (this.productsService.availableStock(product, variantSku) < quantity) {
      throw new BadRequestException('Not enough stock for this product');
    }

    const cart = await this.getOrCreate(userId);
    const existing = cart.items.find(
      (item) => item.productId.toString() === productId && item.variantSku === variantSku,
    );

    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.items.push({ productId, variantSku, quantity });
    }

    await cart.save();
    return this.withTotals(cart);
  }

  async updateItem(userId, productId, variantSku, quantity) {
    const cart = await this.getOrCreate(userId);
    const item = cart.items.find(
      (i) => i.productId.toString() === productId && i.variantSku === variantSku,
    );
    if (!item) throw new BadRequestException('Item not in cart');

    if (quantity <= 0) {
      cart.items = cart.items.filter((i) => i !== item);
    } else {
      item.quantity = quantity;
    }

    await cart.save();
    return this.withTotals(cart);
  }

  async removeItem(userId, productId, variantSku) {
    const cart = await this.getOrCreate(userId);
    cart.items = cart.items.filter(
      (i) => !(i.productId.toString() === productId && i.variantSku === variantSku),
    );
    await cart.save();
    return this.withTotals(cart);
  }

  async getCart(userId) {
    const cart = await this.getOrCreate(userId);
    return this.withTotals(cart);
  }

  async withTotals(cart) {
    const products = await this.productsService.findPublishedByIds(
      cart.items.map((item) => item.productId),
    );

    // Products deleted or unpublished by the admin drop out of the cart.
    const available = cart.items.filter((item) => products.has(item.productId.toString()));
    if (available.length !== cart.items.length) {
      cart.items = available;
      await cart.save();
    }

    const lines = cart.items.map((item) => {
      const product = products.get(item.productId.toString());
      const variant = (product.variants || []).find((v) => v.sku === item.variantSku);
      const unitPrice = (variant && variant.priceOverride) || product.salePrice || product.price;
      return {
        productId: product._id,
        name: product.name,
        image: product.images && product.images[0],
        variantSku: item.variantSku,
        quantity: item.quantity,
        unitPrice,
        lineTotal: unitPrice * item.quantity,
      };
    });

    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    return { id: cart._id, items: lines, subtotal };
  }
}

module.exports = { CartService };
