const { Schema } = require('mongoose');

const AnnouncementSchema = new Schema(
  {
    text: { type: String, required: true, trim: true },
    href: { type: String, trim: true },
  },
  { _id: false },
);

const HeroCtaSchema = new Schema(
  {
    label: { type: String, trim: true },
    href: { type: String, trim: true },
  },
  { _id: false },
);

const HeroSlideSchema = new Schema(
  {
    id: { type: String, required: true, trim: true },
    eyebrow: { type: String, trim: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true },
    cta: HeroCtaSchema,
    theme: { type: String, enum: ['brand', 'dark', 'accent', 'sky'], default: 'brand' },
    productSource: { type: String, enum: ['deals', 'new-arrivals', null], default: null },
    icon: { type: String, trim: true },
    image: { type: String, default: null },
  },
  { _id: false },
);

const HighlightSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    desc: { type: String, trim: true },
    icon: { type: String, required: true, trim: true },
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

const BudgetRailSchema = new Schema(
  { maxPrice: { type: Number, required: true, min: 0 } },
  { _id: false },
);

const SiteContentSchema = new Schema(
  {
    announcements: { type: [AnnouncementSchema], default: [] },
    heroSlides: { type: [HeroSlideSchema], default: [] },
    highlights: { type: [HighlightSchema], default: [] },
    productInfo: { type: [ProductInfoSchema], default: [] },
    priceTiles: { type: [Number], default: [] },
    budgetRail: { type: BudgetRailSchema, default: () => ({ maxPrice: 999 }) },
  },
  { timestamps: true },
);

module.exports = { SiteContentSchema };
