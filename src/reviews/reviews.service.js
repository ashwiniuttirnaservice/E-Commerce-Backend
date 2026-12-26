const { Injectable, NotFoundException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');

@Injectable()
class ReviewsService {
  constructor(@InjectModel('Review') reviewModel) {
    this.reviewModel = reviewModel;
  }

  listApprovedForProduct(productId) {
    return this.reviewModel
      .find({ productId, moderationStatus: 'approved' })
      .sort({ createdAt: -1 });
  }

  create(userId, { productId, rating, comment }) {
    return this.reviewModel.create({ userId, productId, rating, comment });
  }

  listAllForAdmin(filter = {}) {
    return this.reviewModel.find(filter).sort({ createdAt: -1 });
  }

  async moderate(id, moderationStatus) {
    const review = await this.reviewModel.findByIdAndUpdate(id, { moderationStatus }, { new: true });
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }
}

module.exports = { ReviewsService };
