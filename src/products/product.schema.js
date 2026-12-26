const { Schema } = require('mongoose');

const VariantSchema = new Schema(
  {
    size: String,
    color: String,
    sku: String,
    stock: { type: Number, default: 0 },
    priceOverride: Number,
  },
  { _id: false },
);

const ProductSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String },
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
