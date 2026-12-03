import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Protect routes - require valid JWT
export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
      return res.status(401).json({ message: 'User not found' });
    }

    if (!req.user.isActive) {
      return res.status(401).json({ message: 'Account is deactivated' });
    }

    next();
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};

// Restrict to specific roles
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Role '${req.user.role}' is not authorized to access this resource`,
      });
    }
    next();
  };
};

// Check if user has Premium or higher
export const requirePremium = (req, res, next) => {
  const plan = req.user.plan;
  if (plan !== 'premium' && plan !== 'pro') {
    return res.status(403).json({
      message: 'This feature requires a Premium subscription',
      code: 'PREMIUM_REQUIRED',
    });
  }
  next();
};

// Helper to get the effective shopId (for staff it is their shopId, for admin it is their own id)
export const getShopId = (user) => {
  return user.role === 'admin' ? user._id : user.shopId;
};
