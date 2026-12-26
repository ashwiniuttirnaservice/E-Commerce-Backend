const { Controller, Get, Patch, Param, Body, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { UsersService } = require('../users/users.service');
const { OrdersService } = require('../orders/orders.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/customers')
class AdminCustomersController {
  constructor(@Inject(UsersService) usersService, @Inject(OrdersService) ordersService) {
    this.usersService = usersService;
    this.ordersService = ordersService;
  }

  @Get()
  list() {
    return this.usersService.list({ role: 'customer' });
  }

  @Get(':id/orders')
  orders(@Param('id') id) {
    return this.ordersService.listForUser(id);
  }

  @Patch(':id/status')
  setStatus(@Param('id') id, @Body() body) {
    return this.usersService.setStatus(id, body.status);
  }
}

module.exports = { AdminCustomersController };
