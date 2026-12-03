import User from '../models/User.js';
import { getShopId } from '../middleware/auth.js';
import { validationResult } from 'express-validator';
import generateToken from '../utils/generateToken.js';

// @desc    Get all staff for the shop
// @route   GET /api/staff
// @access  Private (Admin + Premium)
export const getStaff = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only shop owners can manage staff' });
  }

  if (req.user.plan === 'free') {
    return res.status(403).json({
      message: 'Staff accounts require a Premium subscription',
      code: 'PREMIUM_REQUIRED',
    });
  }

  const staff = await User.find({
    shopId: req.user._id,
    role: 'staff',
  }).select('-password');

  res.json(staff);
};

// @desc    Add a staff member
// @route   POST /api/staff
// @access  Private (Admin + Premium)
export const addStaff = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only shop owners can add staff' });
  }

  if (req.user.plan === 'free') {
    return res.status(403).json({
      message: 'Staff accounts require a Premium subscription',
      code: 'PREMIUM_REQUIRED',
    });
  }

  const { name, email, phone, password } = req.body;

  const exists = await User.findOne({ email });
  if (exists) {
    return res.status(400).json({ message: 'Email already in use' });
  }

  const staff = await User.create({
    name,
    email,
    phone,
    password,
    role: 'staff',
    shopId: req.user._id,
    shopName: req.user.shopName,
    plan: req.user.plan, // inherit for simplicity
  });

  res.status(201).json({
    _id: staff._id,
    name: staff.name,
    email: staff.email,
    phone: staff.phone,
    role: staff.role,
  });
};

// @desc    Deactivate staff
// @route   PUT /api/staff/:id/deactivate
// @access  Private (Admin)
export const deactivateStaff = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only shop owners can manage staff' });
  }

  const staff = await User.findOne({
    _id: req.params.id,
    shopId: req.user._id,
    role: 'staff',
  });

  if (!staff) {
    return res.status(404).json({ message: 'Staff member not found' });
  }

  staff.isActive = false;
  await staff.save();

  res.json({ message: 'Staff member deactivated' });
};
