import { Router } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item.js';
import Rental from '../models/Rental.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { updateItemStatus } from '../utils/item-status.js';

const router = Router();
const adminOnly = [authenticate, requireRole('admin')];

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.category) filter.category = req.query.category;
    if (req.query.available === 'true') {
      filter.$expr = { $gt: ['$quantity', { $ifNull: ['$reservedQuantity', 0] }] };
    }
    if (req.query.minPrice || req.query.maxPrice) {
      filter.dailyRent = {};
      if (req.query.minPrice) filter.dailyRent.$gte = Number(req.query.minPrice);
      if (req.query.maxPrice) filter.dailyRent.$lte = Number(req.query.maxPrice);
    }
    if (req.query.search) {
      const search = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } }
      ];
    }
    res.json({ items: await Item.find(filter).sort({ createdAt: -1 }) });
  } catch (error) {
    next(error);
  }
});

router.post('/', ...adminOnly, async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ message: 'Item details must be sent as a JSON object.' });
    }
    const item = updateItemStatus(new Item({
      name: req.body.name,
      description: req.body.description,
      image: req.body.image,
      category: req.body.category,
      dailyRent: req.body.dailyRent,
      buyPrice: req.body.buyPrice,
      quantity: req.body.quantity,
      reservedQuantity: 0
    }));
    await item.save();
    res.status(201).json({ item });
  } catch (error) {
    next(error);
  }
});

router.put('/:id', ...adminOnly, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid item ID.' });
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ message: 'Item updates must be sent as a JSON object.' });
    }
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    const editableFields = ['name', 'description', 'image', 'category', 'dailyRent', 'buyPrice', 'quantity'];
    for (const field of editableFields) {
      if (Object.hasOwn(req.body, field)) item[field] = req.body[field];
    }
    if (item.quantity < item.reservedQuantity) {
      return res.status(409).json({ message: 'Quantity cannot be lower than the number of active rentals.' });
    }
    updateItemStatus(item);
    await item.save();
    res.json({ item });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', ...adminOnly, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid item ID.' });
    const hasOpenRental = await Rental.exists({
      itemId: req.params.id,
      status: { $in: ['pending', 'approved', 'active'] }
    });
    if (hasOpenRental) return res.status(409).json({ message: 'This item has a pending or active rental and cannot be deleted.' });
    const item = await Item.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    res.json({ message: 'Item deleted.' });
  } catch (error) {
    next(error);
  }
});

export default router;
