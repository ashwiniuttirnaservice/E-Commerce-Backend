const { Controller, Get, Patch, Param, Body, Query, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { OrdersService } = require('../orders/orders.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/orders')
class AdminOrdersController {
  constructor(@Inject(OrdersService) ordersService) {
    this.ordersService = ordersService;
  }

  @Get()
  list(@Query() query) {
    const filter = {};
    if (query.status) filter.orderStatus = query.status;
    return this.ordersService.listAllForAdmin(filter);
  }

  @Get(':id')
  findOne(@Param('id') id) {
    return this.ordersService.findByIdForAdmin(id);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id, @Body() body) {
    return this.ordersService.updateStatus(id, body.orderStatus);
  }
}

module.exports = { AdminOrdersController };
