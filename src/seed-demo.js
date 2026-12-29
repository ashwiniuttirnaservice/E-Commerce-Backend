/**
 * One-off script to seed 50 demo categories and 50 demo products for testing.
 * Safe to re-run: skips any category/product whose slug already exists.
 * Usage: node src/seed-demo.js
 */
require('dotenv/config');
require('./config/db'); // applies the public-DNS fix before resolving the Atlas hostname
const mongoose = require('mongoose');
const { CategorySchema } = require('./categories/category.schema');
const { ProductSchema } = require('./products/product.schema');

const CATEGORY_COUNT = 50;
const PRODUCT_COUNT = 50;

const BRANDS = ['Northline', 'Aurora', 'Crestmark', 'Bluepeak', 'Ferro', 'Lumio'];

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function seedCategories() {
  const Category = mongoose.model('Category', CategorySchema);
  const categories = [];

  for (let i = 1; i <= CATEGORY_COUNT; i++) {
    const name = `Demo Category ${i}`;
    const slug = slugify(name);

    const existing = await Category.findOne({ slug });
    if (existing) {
      categories.push(existing);
      continue;
    }

    const created = await Category.create({
      name,
      slug,
      description: `Auto-generated demo category #${i}.`,
      image: `https://picsum.photos/seed/${slug}/400/400`,
      status: 'active',
    });
    categories.push(created);
  }

  return categories;
}

async function seedProducts(categories) {
  const Product = mongoose.model('Product', ProductSchema);
  let created = 0;

  for (let i = 1; i <= PRODUCT_COUNT; i++) {
    const name = `Demo Product ${i}`;
    const slug = slugify(name);

    const existing = await Product.findOne({ slug });
    if (existing) continue;

    const category = categories[i % categories.length];
    const price = 299 + ((i * 137) % 4701); // spreads prices roughly across ₹299–5000
    const onSale = i % 3 === 0;

    await Product.create({
      name,
      slug,
      description: `Auto-generated demo product #${i}, assigned to ${category.name}.`,
      categoryId: category._id,
      brand: BRANDS[i % BRANDS.length],
      images: [`https://picsum.photos/seed/${slug}/600/600`],
      price,
      salePrice: onSale ? Math.round(price * 0.8) : undefined,
      sku: `DEMO-${String(i).padStart(3, '0')}`,
      stock: 10 + (i % 40),
      status: 'published',
    });
    created++;
  }

  return created;
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ecommerce');

  const categories = await seedCategories();
  console.log(`Categories ready: ${categories.length}`);

  const createdProducts = await seedProducts(categories);
  console.log(`Products created: ${createdProducts} (existing ones were left untouched)`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
