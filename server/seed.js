import 'dotenv/config';
import mongoose from 'mongoose';
import User from './src/models/User.js';
import ConnectDB from './src/config/db.js';

const seedAdmin = async () => {
  await ConnectDB();
  const email = process.env.ADMIN_EMAIL || 'admin@hms.local';
  const existing = await User.findOne({ email });
  if (existing) {
    console.log('Admin already exists:', email);
  } else {
    await User.create({
      name: process.env.ADMIN_NAME || 'HMS Admin',
      email,
      username: process.env.ADMIN_USERNAME || 'admin',
      password: process.env.ADMIN_PASSWORD || 'Admin@123',
      phone: process.env.ADMIN_PHONE || '00000000000',
      role: 'admin',
    });
    console.log('Admin created:', email);
  }
  await mongoose.disconnect();
};

seedAdmin().catch((error) => {
  console.error('Admin seed failed:', error);
  process.exitCode = 1;
});