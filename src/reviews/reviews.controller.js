const { Controller, Get, Post, Param, Body, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { CurrentUser } = require('../common/current-user.decorator');
const { ReviewsService } = require('./reviews.service');

@Controller('products/:productId/reviews')
class ReviewsController {
  constructor(@Inject(ReviewsService) reviewsService) {
    this.reviewsService = reviewsService;
  }

  @Get()
  list(@Param('productId') productId) {
    return this.reviewsService.listApprovedForProduct(productId);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user, @Param('productId') productId, @Body() body) {
    return this.reviewsService.create(user.sub, { productId, ...body });
  }
}

module.exports = { ReviewsController };
