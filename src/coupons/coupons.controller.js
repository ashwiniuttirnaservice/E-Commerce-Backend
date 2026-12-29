const { Controller, Get, Post, Body, UseGuards, Inject, BadRequestException } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { CurrentUser } = require('../common/current-user.decorator');
const { CouponsService } = require('./coupons.service');

@UseGuards(JwtAuthGuard)
@Controller('coupons')
class CouponsController {
  constructor(@Inject(CouponsService) couponsService) {
    this.couponsService = couponsService;
  }

  @Get('active')
  listActive() {
    return this.couponsService.listActive();
  }

  @Post('validate')
  async validate(@Body() body) {
    if (!body || typeof body.subtotal !== 'number') {
      throw new BadRequestException('subtotal is required');
    }
    const { discount, coupon } = await this.couponsService.validateAndCompute(body.code, body.subtotal);
    return { discount, code: coupon && coupon.code };
  }
}

module.exports = { CouponsController };
