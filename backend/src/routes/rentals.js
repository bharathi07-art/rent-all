import { Router } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item.js';
import Rental from '../models/Rental.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { updateItemStatus } from '../utils/item-status.js';
import { rentalPeriodComplete } from '../utils/rental-eligibility.js';

const router = Router();

async function populatedRental(id) {
  return Rental.findById(id)
    .populate('itemId', 'name category image dailyRent buyPrice')
    .populate('clientId', 'name email');
}

router.post('/', authenticate, requireRole('client'), async (req, res, next) => {
  try {
    const { itemId, days } = req.body ?? {};
    const rentalDays = Number(days);
    if (!mongoose.isValidObjectId(itemId) || !Number.isInteger(rentalDays) || rentalDays < 1 || rentalDays > 365) {
      return res.status(400).json({ message: 'Choose an item and a rental period from 1 to 365 days.' });
    }
    const item = await Item.findById(itemId);
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    if (item.quantity <= item.reservedQuantity || item.status === 'sold') {
      return res.status(409).json({ message: 'This item is not currently available.' });
    }

    const rental = await Rental.create({
      clientId: req.user.id,
      itemId: item._id,
      days: rentalDays,
      totalRent: item.dailyRent * rentalDays
    });
    res.status(201).json({ rental: await populatedRental(rental._id) });
  } catch (error) {
    next(error);
  }
});

router.get('/mine', authenticate, requireRole('client'), async (req, res, next) => {
  try {
    const rentals = await Rental.find({ clientId: req.user.id })
      .populate('itemId', 'name category image dailyRent buyPrice')
      .sort({ createdAt: -1 });
    res.json({ rentals });
  } catch (error) {
    next(error);
  }
});

router.get('/', authenticate, requireRole('admin'), async (_req, res, next) => {
  try {
    const rentals = await Rental.find()
      .populate('itemId', 'name category image dailyRent buyPrice')
      .populate('clientId', 'name email')
      .sort({ createdAt: -1 });
    res.json({ rentals });
  } catch (error) {
    next(error);
  }
});

router.put('/:id/approve', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid rental ID.' });
    const rental = await Rental.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { $set: { status: 'active', startDate: new Date() } },
      { new: true }
    );
    if (!rental) return res.status(409).json({ message: 'Rental is no longer pending.' });

    const item = await Item.findOneAndUpdate(
      {
        _id: rental.itemId,
        $expr: { $gt: ['$quantity', { $ifNull: ['$reservedQuantity', 0] }] },
        status: { $ne: 'sold' }
      },
      { $inc: { reservedQuantity: 1 } },
      { new: true }
    );
    if (!item) {
      await Rental.updateOne({ _id: rental._id, status: 'active' }, { $set: { status: 'pending', startDate: null } });
      return res.status(409).json({ message: 'Item is no longer available to rent.' });
    }
    updateItemStatus(item);
    await item.save();
    res.json({ rental: await populatedRental(rental._id) });
  } catch (error) {
    next(error);
  }
});

router.put('/:id/reject', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid rental ID.' });
    const rental = await Rental.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { $set: { status: 'rejected' } },
      { new: true }
    );
    if (!rental) return res.status(409).json({ message: 'Rental is no longer pending.' });
    res.json({ rental: await populatedRental(rental._id) });
  } catch (error) {
    next(error);
  }
});

router.put('/:id/return', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid rental ID.' });
    const rental = await Rental.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ['active', 'approved'] } },
      { $set: { status: 'returned', returnedAt: new Date() } },
      { new: true }
    );
    if (!rental) return res.status(409).json({ message: 'Rental is not active or has already been returned.' });
    const item = await Item.findOneAndUpdate(
      { _id: rental.itemId, reservedQuantity: { $gt: 0 } },
      { $inc: { reservedQuantity: -1 } },
      { new: true }
    );
    if (!item) {
      await Rental.updateOne(
        { _id: rental._id, status: 'returned' },
        { $set: { status: 'active', returnedAt: null } }
      );
      return res.status(409).json({ message: 'The item has no matching active reservation to return.' });
    }
    updateItemStatus(item);
    await item.save();
    res.json({ rental: await populatedRental(rental._id) });
  } catch (error) {
    next(error);
  }
});

router.put('/:id/buy', authenticate, requireRole('client'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid rental ID.' });
    const rental = await Rental.findOne({ _id: req.params.id, clientId: req.user.id });
    if (!rental) return res.status(404).json({ message: 'Rental not found.' });
    if (!['active', 'approved'].includes(rental.status) || !rental.startDate) {
      return res.status(409).json({ message: 'Only an active rental can be purchased.' });
    }
    if (!rentalPeriodComplete(rental.startDate, rental.days)) {
      return res.status(409).json({ message: 'The full rental period must be completed before purchase.' });
    }

    const updatedRental = await Rental.findOneAndUpdate(
      { _id: rental._id, clientId: req.user.id, status: { $in: ['active', 'approved'] } },
      { $set: { status: 'purchased', buyDate: new Date() } },
      { new: true }
    );
    if (!updatedRental) return res.status(409).json({ message: 'This rental has already been closed.' });

    const item = await Item.findOneAndUpdate(
      { _id: rental.itemId, quantity: { $gt: 0 }, reservedQuantity: { $gt: 0 } },
      { $inc: { quantity: -1, reservedQuantity: -1 } },
      { new: true }
    );
    if (!item) {
      await Rental.updateOne(
        { _id: updatedRental._id, status: 'purchased' },
        { $set: { status: 'active', buyDate: null } }
      );
      return res.status(409).json({ message: 'This rental is no longer available for purchase.' });
    }
    updatedRental.purchasePrice = item.buyPrice;
    await updatedRental.save();
    updateItemStatus(item);
    await item.save();
    res.json({ rental: await populatedRental(updatedRental._id) });
  } catch (error) {
    next(error);
  }
});

export default router;
