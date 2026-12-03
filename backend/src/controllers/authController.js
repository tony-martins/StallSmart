import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';
import { validationResult } from 'express-validator';

// @desc    Register new shop owner (Admin)
// @route   POST /api/auth/register
// @access  Public
export const register = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }

  const { name, email, phone, password, shopName } = req.body;

  const userExists = await User.findOne({ email });
  if (userExists) {
    return res.status(400).json({ message: 'Email already registered' });
  }

  const user = await User.create({
    name,
    email,
    phone,
    password,
    shopName,
    role: 'admin',
    plan: 'free',
  });

  if (user) {
    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      shopName: user.shopName,
      role: user.role,
      plan: user.plan,
      token: generateToken(user._id),
    });
  } else {
    res.status(400).json({ message: 'Invalid user data' });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }

  const { email, password } = req.body;

  // Find user and include password
  const user = await User.findOne({ email }).select('+password +loginAttempts +lockUntil');

  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  // Check if account is locked
  if (user.isLocked()) {
    const remaining = Math.ceil((user.lockUntil - Date.now()) / 60000);
    return res.status(423).json({
      message: `Account temporarily locked due to too many failed attempts. Try again in ${remaining} minute(s).`,
    });
  }

  const isMatch = await user.matchPassword(password);

  if (!isMatch) {
    await user.incLoginAttempts();
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  // Successful login - reset attempts
  await user.resetLoginAttempts();

  res.json({
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    shopName: user.shopName,
    role: user.role,
    plan: user.plan,
    planExpiresAt: user.planExpiresAt,
    shopId: user.shopId,
    token: generateToken(user._id),
  });
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    shopName: user.shopName,
    role: user.role,
    plan: user.plan,
    planExpiresAt: user.planExpiresAt,
    shopId: user.shopId,
  });
};

// @desc    Upgrade to Premium (manual / demo payment)
// @route   POST /api/auth/upgrade-premium
// @access  Private (Admin only)
export const upgradePremium = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only shop owners can upgrade the plan' });
  }

  const user = await User.findById(req.user._id);

  if (user.plan === 'premium' || user.plan === 'pro') {
    return res.status(400).json({ message: 'You are already on a paid plan' });
  }

  // Manual / demo success - grant 30 days premium
  user.plan = 'premium';
  user.planExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
  await user.save();

  res.json({
    message: 'Successfully upgraded to Premium!',
    plan: user.plan,
    planExpiresAt: user.planExpiresAt,
  });
};
