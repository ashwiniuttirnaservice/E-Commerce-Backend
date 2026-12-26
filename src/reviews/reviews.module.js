const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { ReviewSchema } = require('./review.schema');
const { ReviewsService } = require('./reviews.service');
const { ReviewsController } = require('./reviews.controller');

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Review', schema: ReviewSchema }])],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
class ReviewsModule {}

module.exports = { ReviewsModule };
