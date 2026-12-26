/**
 * One-off script to create the first admin account.
 * Usage: node src/seed-admin.js admin@example.com "Admin Name" "StrongPassword123"
 */
require('dotenv/config');
require('./config/db'); // applies the public-DNS fix before resolving the Atlas hostname
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { UserSchema } = require('./users/user.schema');

async function main() {
  const [, , email, name, password] = process.argv;
  if (!email || !name || !password) {
    console.error('Usage: node src/seed-admin.js <email> <name> <password>');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ecommerce');
  const User = mongoose.model('User', UserSchema);

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    console.log(`User ${email} already exists (role: ${existing.role}).`);
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({ name, email, passwordHash, role: 'admin', status: 'active' });
  console.log(`Admin user created: ${email}`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
