const { Injectable, NotFoundException, BadRequestException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');

@Injectable()
class CouponsService {
  constructor(@InjectModel('Coupon') couponModel) {
    this.couponModel = couponModel;
  }

  listAll() {
    return this.couponModel.find().sort({ createdAt: -1 });
  }

  /** Coupons a customer can currently use, for display at checkout. */
  listActive() {
    const now = new Date();
    return this.couponModel
      .find({
        status: 'active',
        startDate: { $lte: now },
        endDate: { $gte: now },
        $or: [{ usageLimit: 0 }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
      })
      .select('code discountType discountValue minOrderAmount endDate')
      .sort({ createdAt: -1 });
  }

  create(data) {
    return this.couponModel.create(data);
  }

  async update(id, data) {
    const coupon = await this.couponModel.findByIdAndUpdate(id, data, { new: true });
    if (!coupon) throw new NotFoundException('Coupon not found');
    return coupon;
  }

  async remove(id) {
    const result = await this.couponModel.deleteOne({ _id: id });
    if (result.deletedCount === 0) throw new NotFoundException('Coupon not found');
    return { success: true };
  }

  /** Validates a coupon against an order subtotal and returns the discount amount. Backend-authoritative — never trust a discount sent from the client. */
  async validateAndCompute(code, subtotal) {
    if (!code) return { discount: 0, coupon: null };

    const coupon = await this.couponModel.findOne({ code: code.toUpperCase(), status: 'active' });
    const now = new Date();

    if (!coupon) throw new BadRequestException('Invalid coupon code');
    if (now < coupon.startDate || now > coupon.endDate) {
      throw new BadRequestException('Coupon is not valid at this time');
    }
    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
      throw new BadRequestException('Coupon usage limit reached');
    }
    if (subtotal < coupon.minOrderAmount) {
      throw new BadRequestException(`Minimum order amount for this coupon is ${coupon.minOrderAmount}`);
    }

    const discount =
      coupon.discountType === 'percentage'
        ? Math.round((subtotal * coupon.discountValue) / 100)
        : coupon.discountValue;

    return { discount: Math.min(discount, subtotal), coupon };
  }

  markUsed(couponId) {
    return this.couponModel.updateOne({ _id: couponId }, { $inc: { usedCount: 1 } });
  }
}

module.exports = { CouponsService };
