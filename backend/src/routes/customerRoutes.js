import express from 'express';
import { body } from 'express-validator';
import {
  getCustomers,
  createCustomer,
  recordPayment,
} from '../controllers/customerController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getCustomers);

router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Customer name is required')],
  createCustomer
);

router.post('/:id/payment', recordPayment);

export default router;
