const { Injectable, BadRequestException, NotFoundException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');

const EDITABLE_FIELDS = [
  'name',
  'slug',
  'description',
  'highlights',
  'specifications',
  'productInfo',
  'categoryId',
  'brand',
  'images',
  'price',
  'salePrice',
  'sku',
  'stock',
  'variants',
  'status',
];

const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Copies admin input onto a product and checks the rules the schema can't express. */
function applyProductData(product, data = {}) {
  for (const field of EDITABLE_FIELDS) {
    // null clears an optional field, e.g. ending a sale.
    if (data[field] !== undefined) product.set(field, data[field] === null ? undefined : data[field]);
  }

  if (data.slug !== undefined || !product.slug) {
    product.slug = slugify(data.slug) || slugify(product.name);
  }

  if (product.salePrice != null && product.salePrice >= product.price) {
    throw new BadRequestException('Sale price must be lower than the price');
  }

  if (product.variants.length) {
    const skus = product.variants.map((v) => v.sku);
    if (new Set(skus).size !== skus.length) {
      throw new BadRequestException('Each option needs its own SKU');
    }
    // Options hold the real stock; the product total is always their sum.
    product.stock = product.variants.reduce((sum, v) => sum + (v.stock || 0), 0);
  }
}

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
    const product = new this.productModel();
    applyProductData(product, data);
    return product.save();
  }

  async update(id, data) {
    const product = await this.findById(id);
    applyProductData(product, data);
    return product.save();
  }

  /** Published products among the given ids, as a Map keyed by id string. */
  async findPublishedByIds(ids) {
    const products = await this.productModel.find({ _id: { $in: ids }, status: 'published' });
    return new Map(products.map((p) => [p._id.toString(), p]));
  }

  /** Units a customer can buy, for one option when the product has options. */
  availableStock(product, variantSku) {
    if (!product.variants.length) return product.stock;
    const variant = product.variants.find((v) => v.sku === variantSku);
    return variant ? Math.min(variant.stock, product.stock) : 0;
  }

  async remove(id) {
    const result = await this.productModel.deleteOne({ _id: id });
    if (result.deletedCount === 0) throw new NotFoundException('Product not found');
    return { success: true };
  }

  async adjustStock(id, delta, variantSku) {
    const product = await this.productModel.findByIdAndUpdate(
      id,
      variantSku
        ? { $inc: { stock: delta, 'variants.$[option].stock': delta } }
        : { $inc: { stock: delta } },
      variantSku ? { new: true, arrayFilters: [{ 'option.sku': variantSku }] } : { new: true },
    );
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  /**
   * Takes stock for an order. The check and the deduction are one atomic
   * update, so two customers can never both get the last unit.
   * Returns false when there is not enough stock.
   */
  async reserveStock(id, quantity, variantSku) {
    const enough = { $gte: quantity };
    const result = variantSku
      ? await this.productModel.updateOne(
          { _id: id, stock: enough, variants: { $elemMatch: { sku: variantSku, stock: enough } } },
          { $inc: { stock: -quantity, 'variants.$.stock': -quantity } },
        )
      : await this.productModel.updateOne({ _id: id, stock: enough }, { $inc: { stock: -quantity } });
    return result.modifiedCount === 1;
  }

  /** Puts reserved stock back. Returns false if the product or option no longer exists. */
  async releaseStock(id, quantity, variantSku) {
    const result = variantSku
      ? await this.productModel.updateOne(
          { _id: id, variants: { $elemMatch: { sku: variantSku } } },
          { $inc: { stock: quantity, 'variants.$.stock': quantity } },
        )
      : await this.productModel.updateOne({ _id: id }, { $inc: { stock: quantity } });
    return result.modifiedCount === 1;
  }

  lowStock(threshold = 5) {
    return this.productModel.find({ stock: { $lte: threshold }, status: 'published' });
  }
}

module.exports = { ProductsService };
