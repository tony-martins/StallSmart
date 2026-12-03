import Customer from '../models/Customer.js';
import Sale from '../models/Sale.js';
import { getShopId } from '../middleware/auth.js';
import { validationResult } from 'express-validator';

// @desc    Get all customers (with last credit info)
// @route   GET /api/customers
// @access  Private
export const getCustomers = async (req, res) => {
  const shopId = getShopId(req.user);

  const customers = await Customer.find({ shopId }).sort({ totalCredit: -1 });

  // Get recent credit sales to know who gave credit
  const creditSales = await Sale.find({
    shopId,
    paymentType: 'credit',
    customer: { $in: customers.map((c) => c._id) },
  })
    .sort({ createdAt: -1 })
    .populate('soldBy', 'name role')
    .limit(200);

  // Map customerId -> last staff who gave them credit
  const lastCreditByMap = {};
  creditSales.forEach((sale) => {
    const custId = sale.customer?.toString();
    if (custId && !lastCreditByMap[custId]) {
      lastCreditByMap[custId] = {
        name: sale.soldBy?.name || 'Unknown',
        role: sale.soldBy?.role || 'staff',
        date: sale.createdAt,
        amount: sale.totalAmount,
      };
    }
  });

  const enriched = customers.map((cust) => {
    const lastCredit = lastCreditByMap[cust._id.toString()];
    return {
      ...cust.toObject(),
      lastCreditBy: lastCredit
        ? {
            staffName: lastCredit.name,
            staffRole: lastCredit.role,
            date: lastCredit.date,
            amount: lastCredit.amount,
          }
        : null,
    };
  });

  res.json(enriched);
};

// @desc    Create customer
// @route   POST /api/customers
// @access  Private
export const createCustomer = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }

  const shopId = getShopId(req.user);
  const { name, phone } = req.body;

  const customer = await Customer.create({
    shopId,
    name,
    phone: phone || '',
  });

  res.status(201).json(customer);
};

// @desc    Record credit payment
// @route   POST /api/customers/:id/payment
// @access  Private
export const recordPayment = async (req, res) => {
  const shopId = getShopId(req.user);
  const { amount } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({ message: 'Valid payment amount is required' });
  }

  const customer = await Customer.findOne({ _id: req.params.id, shopId });

  if (!customer) {
    return res.status(404).json({ message: 'Customer not found' });
  }

  if (amount > customer.totalCredit) {
    return res.status(400).json({ message: 'Payment cannot exceed outstanding credit' });
  }

  customer.totalCredit -= amount;
  await customer.save();

  res.json({
    message: 'Payment recorded successfully',
    customer,
  });
};
