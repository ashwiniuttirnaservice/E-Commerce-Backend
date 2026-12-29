const { Schema } = require('mongoose');

const VariantSchema = new Schema(
  {
    size: String,
    color: String,
    sku: { type: String, required: true, trim: true },
    stock: { type: Number, default: 0, min: 0 },
    priceOverride: { type: Number, min: 0 },
  },
  { _id: false },
);

const SpecificationSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const ProductInfoSchema = new Schema(
  {
    id: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    text: { type: String, trim: true },
  },
  { _id: false },
);

const ProductSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String },
    highlights: [{ type: String, trim: true }],
    specifications: [SpecificationSchema],
    /** Per-product expandable info (delivery/payment/etc). Falls back to the
     *  site-wide defaults in SiteContent when empty. */
    productInfo: [ProductInfoSchema],
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brand: { type: String, trim: true },
    images: [{ type: String }],
    price: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, min: 0 },
    sku: { type: String, required: true, unique: true },
    stock: { type: Number, default: 0, min: 0 },
    variants: [VariantSchema],
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  },
  { timestamps: true },
);

ProductSchema.index({ name: 'text', description: 'text', brand: 'text' });

module.exports = { ProductSchema };
