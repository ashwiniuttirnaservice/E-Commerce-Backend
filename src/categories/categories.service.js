const { Injectable, NotFoundException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');

@Injectable()
class CategoriesService {
  constructor(@InjectModel('Category') categoryModel) {
    this.categoryModel = categoryModel;
  }

  listActive() {
    return this.categoryModel.find({ status: 'active' }).sort({ name: 1 });
  }

  listAll() {
    return this.categoryModel.find().sort({ createdAt: -1 });
  }

  async findBySlug(slug) {
    const category = await this.categoryModel.findOne({ slug, status: 'active' });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  create(data) {
    return this.categoryModel.create(data);
  }

  async update(id, data) {
    const category = await this.categoryModel.findByIdAndUpdate(id, data, { new: true });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async remove(id) {
    const result = await this.categoryModel.deleteOne({ _id: id });
    if (result.deletedCount === 0) throw new NotFoundException('Category not found');
    return { success: true };
  }
}

module.exports = { CategoriesService };
