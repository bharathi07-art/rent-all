import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  image: { type: String, trim: true, default: '' },
  category: { type: String, required: true, trim: true, maxlength: 80 },
  dailyRent: { type: Number, required: true, min: 0 },
  buyPrice: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 0, validate: Number.isInteger },
  reservedQuantity: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  status: { type: String, enum: ['available', 'rented', 'sold'], default: 'available' }
}, {
  timestamps: { createdAt: true, updatedAt: false },
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

itemSchema.virtual('availableQuantity').get(function () {
  return Math.max(0, this.quantity - this.reservedQuantity);
});

export default mongoose.model('Item', itemSchema);
