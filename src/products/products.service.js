const { Injectable, NotFoundException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');

@Injectable()
class ProductsService {
  constructor(@InjectModel('Product') productModel) {
    this.productModel = productModel;
  }

  async list(query = {}) {
    const {
      category,
      brand,
      minPrice,
      maxPrice,
      search,
      sort = '-createdAt',
      page = 1,
      limit = 20,
    } = query;

    const filter = { status: 'published' };
    if (category) filter.categoryId = category;
    if (brand) filter.brand = brand;
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }
    if (search) filter.$text = { $search: search };

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));

    const [items, total] = await Promise.all([
      this.productModel
        .find(filter)
        .sort(sort)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      this.productModel.countDocuments(filter),
    ]);

    return { items, total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum) };
  }

  async findBySlug(slug) {
    const product = await this.productModel.findOne({ slug, status: 'published' });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async findById(id) {
    const product = await this.productModel.findById(id);
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  listAllForAdmin() {
    return this.productModel.find().sort({ createdAt: -1 });
  }

  create(data) {
    return this.productModel.create(data);
  }

  async update(id, data) {
    const product = await this.productModel.findByIdAndUpdate(id, data, { new: true });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async remove(id) {
    const result = await this.productModel.deleteOne({ _id: id });
    if (result.deletedCount === 0) throw new NotFoundException('Product not found');
    return { success: true };
  }

  async adjustStock(id, delta) {
    const product = await this.productModel.findByIdAndUpdate(
      id,
      { $inc: { stock: delta } },
      { new: true },
    );
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  lowStock(threshold = 5) {
    return this.productModel.find({ stock: { $lte: threshold }, status: 'published' });
  }
}

module.exports = { ProductsService };
