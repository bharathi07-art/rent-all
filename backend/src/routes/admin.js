import { Router } from 'express';
import Item from '../models/Item.js';
import Rental from '../models/Rental.js';
import User from '../models/User.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

router.get('/dashboard', async (_req, res, next) => {
  try {
    const [totalItems, clients, rentals] = await Promise.all([
      Item.countDocuments(),
      User.countDocuments({ role: 'client' }),
      Rental.find().select('status totalRent purchasePrice')
    ]);
    const stats = rentals.reduce((result, rental) => {
      if (['active', 'approved'].includes(rental.status)) result.activeRentals += 1;
      if (rental.status === 'pending') result.pendingRentals += 1;
      if (['returned', 'purchased'].includes(rental.status)) result.rentalRevenue += rental.totalRent;
      if (rental.status === 'purchased') result.salesRevenue += rental.purchasePrice || 0;
      return result;
    }, { activeRentals: 0, pendingRentals: 0, rentalRevenue: 0, salesRevenue: 0 });

    res.json({ stats: { totalItems, clients, ...stats, totalRevenue: stats.rentalRevenue + stats.salesRevenue } });
  } catch (error) {
    next(error);
  }
});

router.get('/clients', async (_req, res, next) => {
  try {
    const clients = await User.find({ role: 'client' }).select('name email createdAt').sort({ createdAt: -1 });
    res.json({ clients });
  } catch (error) {
    next(error);
  }
});

export default router;
