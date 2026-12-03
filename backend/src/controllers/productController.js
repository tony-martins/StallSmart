import Product from '../models/Product.js';
import { getShopId } from '../middleware/auth.js';
import { validationResult } from 'express-validator';

// Free plan product limit
const FREE_PRODUCT_LIMIT = 40;

// @desc    Get all products for the shop
// @route   GET /api/products
// @access  Private
export const getProducts = async (req, res) => {
  const shopId = getShopId(req.user);
  const products = await Product.find({ shopId, isActive: true }).sort({ createdAt: -1 });
  res.json(products);
};

// @desc    Create a product
// @route   POST /api/products
// @access  Private (Admin only)
export const createProduct = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only shop owners can add products' });
  }

  const shopId = getShopId(req.user);

  // Check free plan limit
  if (req.user.plan === 'free') {
    const count = await Product.countDocuments({ shopId, isActive: true });
    if (count >= FREE_PRODUCT_LIMIT) {
      return res.status(403).json({
        message: `Free plan is limited to ${FREE_PRODUCT_LIMIT} products. Upgrade to Premium for unlimited products.`,
        code: 'PRODUCT_LIMIT_REACHED',
      });
    }
  }

  const { name, price, stockQuantity, lowStockThreshold } = req.body;

  const product = await Product.create({
    shopId,
    name,
    price,
    stockQuantity: stockQuantity || 0,
    lowStockThreshold: lowStockThreshold ?? 5,
  });

  res.status(201).json(product);
};

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private (Admin only)
export const updateProduct = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only shop owners can edit products' });
  }

  const shopId = getShopId(req.user);
  const product = await Product.findOne({ _id: req.params.id, shopId });

  if (!product) {
    return res.status(404).json({ message: 'Product not found' });
  }

  const { name, price, stockQuantity, lowStockThreshold } = req.body;

  product.name = name ?? product.name;
  product.price = price ?? product.price;
  product.stockQuantity = stockQuantity ?? product.stockQuantity;
  product.lowStockThreshold = lowStockThreshold ?? product.lowStockThreshold;

  const updated = await product.save();
  res.json(updated);
};

// @desc    Delete (soft) a product
// @route   DELETE /api/products/:id
// @access  Private (Admin only)
export const deleteProduct = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only shop owners can delete products' });
  }

  const shopId = getShopId(req.user);
  const product = await Product.findOne({ _id: req.params.id, shopId });

  if (!product) {
    return res.status(404).json({ message: 'Product not found' });
  }

  product.isActive = false;
  await product.save();

  res.json({ message: 'Product deleted successfully' });
};
