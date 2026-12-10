import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import app from './app.js';
import Item from './models/Item.js';
import User from './models/User.js';

async function seedInitialItems() {
  const starterItems = [
    {
      name: 'Toyota Corolla',
      description: 'Comfortable and fuel-efficient sedan for everyday trips.',
      category: 'Sedan',
      dailyRent: 45,
      buyPrice: 24000,
      quantity: 2,
      reservedQuantity: 0,
      status: 'available'
    },
    {
      name: 'Honda Civic',
      description: 'A practical compact car with room for your daily commute.',
      category: 'Compact',
      dailyRent: 50,
      buyPrice: 26000,
      quantity: 2,
      reservedQuantity: 0,
      status: 'available'
    },
    {
      name: 'Ford Focus',
      description: 'Easy-to-drive compact car for city and weekend travel.',
      category: 'Compact',
      dailyRent: 40,
      buyPrice: 22000,
      quantity: 1,
      reservedQuantity: 0,
      status: 'available'
    }
  ];

  let addedCount = 0;
  for (const item of starterItems) {
    const result = await Item.updateOne(
      { name: item.name },
      { $setOnInsert: item },
      { upsert: true }
    );
    addedCount += result.upsertedCount;
  }
  if (addedCount) console.log(`Added ${addedCount} starter rental item(s) to the catalog.`);
}

async function createAdminFromEnvironment() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL && !ADMIN_PASSWORD && !ADMIN_NAME) return;
  if (!ADMIN_NAME?.trim() || !ADMIN_EMAIL?.trim() || !ADMIN_PASSWORD ||
      Buffer.byteLength(ADMIN_PASSWORD, 'utf8') < 12 || Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD (12 to 72 bytes) together.');
  }

  const normalizedEmail = ADMIN_EMAIL.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    if (existingUser.role !== 'admin') {
      throw new Error('ADMIN_EMAIL already belongs to a client account; choose a different email.');
    }
    return;
  }
  await User.create({
    name: ADMIN_NAME.trim(),
    email: normalizedEmail,
    password: await bcrypt.hash(ADMIN_PASSWORD, 12),
    role: 'admin'
  });
  console.log(`Created initial administrator account: ${normalizedEmail}`);
}

async function start() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET is required and must be at least 32 characters.');
  }
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.MONGODB_DATABASE || 'rental-cars'
  });
  console.log(`Connected to MongoDB database "${mongoose.connection.name}".`);
  await seedInitialItems();
  await createAdminFromEnvironment();
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`Rental system API listening on http://localhost:${port}`));
}

start().catch((error) => {
  console.error('Unable to start Rental System API:', error);
  process.exitCode = 1;
});
