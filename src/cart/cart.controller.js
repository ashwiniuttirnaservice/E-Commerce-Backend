const { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { CurrentUser } = require('../common/current-user.decorator');
const { CartService } = require('./cart.service');

@UseGuards(JwtAuthGuard)
@Controller('cart')
class CartController {
  constructor(@Inject(CartService) cartService) {
    this.cartService = cartService;
  }

  @Get()
  get(@CurrentUser() user) {
    return this.cartService.getCart(user.sub);
  }

  @Post('items')
  addItem(@CurrentUser() user, @Body() body) {
    return this.cartService.addItem(user.sub, body);
  }

  @Patch('items/:productId')
  updateItem(@CurrentUser() user, @Param('productId') productId, @Body() body) {
    return this.cartService.updateItem(user.sub, productId, body.variantSku, body.quantity);
  }

  @Delete('items/:productId')
  removeItem(@CurrentUser() user, @Param('productId') productId, @Body() body = {}) {
    return this.cartService.removeItem(user.sub, productId, body.variantSku);
  }
}

module.exports = { CartController };
