import express from 'express';
import { body } from 'express-validator';
import { createSale, getSales, getStats } from '../controllers/saleController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/stats', getStats);
router.get('/', getSales);

router.post(
  '/',
  [
    body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
    body('paymentType').isIn(['cash', 'credit']).withMessage('Invalid payment type'),
  ],
  createSale
);

export default router;
