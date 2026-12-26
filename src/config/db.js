const mongoose = require('mongoose');
const dns = require('dns');

// Some networks/VPNs ship a flaky default DNS resolver that fails to resolve
// even basic hostnames (seen failing on mongodb+srv:// SRV lookups during
// local dev). Pointing at public DNS servers first avoids that entirely.
dns.setServers(['8.8.8.8', '8.8.4.4']);

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
