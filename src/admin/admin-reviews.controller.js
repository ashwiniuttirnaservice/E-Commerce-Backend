const { Controller, Get, Patch, Param, Body, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { ReviewsService } = require('../reviews/reviews.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/reviews')
class AdminReviewsController {
  constructor(@Inject(ReviewsService) reviewsService) {
    this.reviewsService = reviewsService;
  }

  @Get()
  list() {
    return this.reviewsService.listAllForAdmin();
  }

  @Patch(':id/moderate')
  moderate(@Param('id') id, @Body() body) {
    return this.reviewsService.moderate(id, body.moderationStatus);
  }
}

module.exports = { AdminReviewsController };
