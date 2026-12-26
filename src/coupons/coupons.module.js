const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { CouponSchema } = require('./coupon.schema');
const { CouponsService } = require('./coupons.service');
const { CouponsController } = require('./coupons.controller');

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Coupon', schema: CouponSchema }])],
  controllers: [CouponsController],
  providers: [CouponsService],
  exports: [CouponsService],
})
class CouponsModule {}

module.exports = { CouponsModule };
