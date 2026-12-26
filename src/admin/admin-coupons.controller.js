const {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  Inject,
} = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { CouponsService } = require('../coupons/coupons.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/coupons')
class AdminCouponsController {
  constructor(@Inject(CouponsService) couponsService) {
    this.couponsService = couponsService;
  }

  @Get()
  list() {
    return this.couponsService.listAll();
  }

  @Post()
  create(@Body() body) {
    return this.couponsService.create(body);
  }

  @Patch(':id')
  update(@Param('id') id, @Body() body) {
    return this.couponsService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id) {
    return this.couponsService.remove(id);
  }
}

module.exports = { AdminCouponsController };
