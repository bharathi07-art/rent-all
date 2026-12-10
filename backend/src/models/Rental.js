import mongoose from 'mongoose';

const rentalSchema = new mongoose.Schema({
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
  startDate: { type: Date, default: null },
  days: { type: Number, required: true, min: 1, max: 365, validate: Number.isInteger },
  totalRent: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['pending', 'approved', 'active', 'returned', 'purchased', 'rejected'],
    default: 'pending'
  },
  buyDate: { type: Date, default: null },
  purchasePrice: { type: Number, default: null },
  returnedAt: { type: Date, default: null }
}, { timestamps: { createdAt: true, updatedAt: false } });

export default mongoose.model('Rental', rentalSchema);
