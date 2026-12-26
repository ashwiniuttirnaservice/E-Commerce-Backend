const { Controller, Get, Post, Patch, Param, Body, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { CurrentUser } = require('../common/current-user.decorator');
const { OrdersService } = require('./orders.service');

@UseGuards(JwtAuthGuard)
@Controller('orders')
class OrdersController {
  constructor(@Inject(OrdersService) ordersService) {
    this.ordersService = ordersService;
  }

  @Post()
  create(@CurrentUser() user, @Body() body) {
    return this.ordersService.createFromCart(user.sub, body);
  }

  @Get('my')
  listMine(@CurrentUser() user) {
    return this.ordersService.listForUser(user.sub);
  }

  @Get(':id')
  findOne(@CurrentUser() user, @Param('id') id) {
    return this.ordersService.findOwned(user.sub, id);
  }

  @Patch(':id/cancel')
  cancel(@CurrentUser() user, @Param('id') id) {
    return this.ordersService.requestCancellation(user.sub, id);
  }
}

module.exports = { OrdersController };
