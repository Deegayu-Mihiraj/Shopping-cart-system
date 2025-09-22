const express = require('express');
const { body, validationResult } = require('express-validator');
const { isLoggedIn } = require('../middleware/auth');
const Cart = require('../models/Cart');
const Product = require('../models/Product');

const router = express.Router();

// Validation rules
const addToCartValidation = [
  body('productId')
    .notEmpty()
    .withMessage('Product ID is required')
    .isMongoId()
    .withMessage('Invalid product ID'),
  
  body('quantity')
    .isInt({ min: 1, max: 100 })
    .withMessage('Quantity must be between 1 and 100'),
  
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number')
];

const updateQuantityValidation = [
  body('quantity')
    .isInt({ min: 1, max: 100 })
    .withMessage('Quantity must be between 1 and 100')
];

const applyCouponValidation = [
  body('couponCode')
    .trim()
    .notEmpty()
    .withMessage('Coupon code is required')
    .isLength({ min: 2, max: 20 })
    .withMessage('Coupon code must be between 2 and 20 characters')
];

// Helper function to get or create cart
const getCartForUser = async (userId, sessionId) => {
  if (userId) {
    return await Cart.getOrCreateCart(userId, null);
  } else if (sessionId) {
    return await Cart.getOrCreateCart(null, sessionId);
  }
  throw new Error('No user or session ID provided');
};

// Get current cart
router.get('/', isLoggedIn, async (req, res) => {
  try {
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    if (!userId && !sessionId) {
      return res.json({
        status: 'success',
        data: {
          cart: null,
          isEmpty: true,
          itemCount: 0,
          totals: {
            subtotal: 0,
            discount: 0,
            tax: 0,
            shipping: 0,
            total: 0
          }
        }
      });
    }

    const cart = await Cart.findActiveCart(userId, sessionId);

    if (!cart) {
      return res.json({
        status: 'success',
        data: {
          cart: null,
          isEmpty: true,
          itemCount: 0,
          totals: {
            subtotal: 0,
            discount: 0,
            tax: 0,
            shipping: 0,
            total: 0
          }
        }
      });
    }

    res.json({
      status: 'success',
      data: {
        cart,
        isEmpty: cart.isEmpty,
        itemCount: cart.itemCount,
        uniqueItemCount: cart.uniqueItemCount,
        totals: cart.totals
      }
    });

  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch cart'
    });
  }
});

// Add item to cart
router.post('/items', isLoggedIn, addToCartValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { productId, quantity, price } = req.body;
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    if (!userId && !sessionId) {
      return res.status(401).json({
        status: 'error',
        message: 'Session required to add items to cart'
      });
    }

    // Verify product exists and is available
    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found or not available'
      });
    }

    // Check if product is available for purchase
    if (!product.isAvailableForPurchase(quantity)) {
      return res.status(400).json({
        status: 'error',
        message: 'Insufficient stock available',
        data: {
          available: product.inventory.quantity,
          requested: quantity
        }
      });
    }

    const cart = await getCartForUser(userId, sessionId);
    
    // Add item to cart (price will be taken from product if not provided)
    await cart.addItem(productId, quantity, price);

    // Populate cart items for response
    await cart.populate('items.product', 'name slug price images inventory isActive');

    res.json({
      status: 'success',
      message: 'Item added to cart successfully',
      data: {
        cart,
        itemCount: cart.itemCount,
        totals: cart.totals
      }
    });

  } catch (error) {
    console.error('Add to cart error:', error);
    
    if (error.message.includes('Product not found') || 
        error.message.includes('not available') ||
        error.message.includes('Insufficient stock')) {
      return res.status(400).json({
        status: 'error',
        message: error.message
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to add item to cart'
    });
  }
});

// Update item quantity
router.patch('/items/:productId', isLoggedIn, updateQuantityValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { productId } = req.params;
    const { quantity } = req.body;
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    const cart = await Cart.findActiveCart(userId, sessionId);
    if (!cart) {
      return res.status(404).json({
        status: 'error',
        message: 'Cart not found'
      });
    }

    await cart.updateItemQuantity(productId, quantity);

    // Populate cart items for response
    await cart.populate('items.product', 'name slug price images inventory isActive');

    res.json({
      status: 'success',
      message: 'Cart item updated successfully',
      data: {
        cart,
        itemCount: cart.itemCount,
        totals: cart.totals
      }
    });

  } catch (error) {
    console.error('Update cart item error:', error);
    
    if (error.message.includes('Item not found') ||
        error.message.includes('Insufficient stock')) {
      return res.status(400).json({
        status: 'error',
        message: error.message
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to update cart item'
    });
  }
});

// Remove item from cart
router.delete('/items/:productId', isLoggedIn, async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    const cart = await Cart.findActiveCart(userId, sessionId);
    if (!cart) {
      return res.status(404).json({
        status: 'error',
        message: 'Cart not found'
      });
    }

    await cart.removeItem(productId);

    // Populate cart items for response
    await cart.populate('items.product', 'name slug price images inventory isActive');

    res.json({
      status: 'success',
      message: 'Item removed from cart successfully',
      data: {
        cart,
        itemCount: cart.itemCount,
        totals: cart.totals
      }
    });

  } catch (error) {
    console.error('Remove cart item error:', error);
    
    if (error.message.includes('Item not found')) {
      return res.status(404).json({
        status: 'error',
        message: error.message
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to remove item from cart'
    });
  }
});

// Clear cart
router.delete('/', isLoggedIn, async (req, res) => {
  try {
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    const cart = await Cart.findActiveCart(userId, sessionId);
    if (!cart) {
      return res.json({
        status: 'success',
        message: 'Cart is already empty',
        data: {
          cart: null,
          itemCount: 0,
          totals: {
            subtotal: 0,
            discount: 0,
            tax: 0,
            shipping: 0,
            total: 0
          }
        }
      });
    }

    await cart.clear();

    res.json({
      status: 'success',
      message: 'Cart cleared successfully',
      data: {
        cart,
        itemCount: cart.itemCount,
        totals: cart.totals
      }
    });

  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to clear cart'
    });
  }
});

// Apply coupon
router.post('/coupons', isLoggedIn, applyCouponValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { couponCode } = req.body;
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    const cart = await Cart.findActiveCart(userId, sessionId);
    if (!cart) {
      return res.status(404).json({
        status: 'error',
        message: 'Cart not found'
      });
    }

    if (cart.isEmpty) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot apply coupon to empty cart'
      });
    }

    await cart.applyCoupon(couponCode);

    // Populate cart items for response
    await cart.populate('items.product', 'name slug price images inventory isActive');

    res.json({
      status: 'success',
      message: 'Coupon applied successfully',
      data: {
        cart,
        totals: cart.totals,
        appliedCoupons: cart.appliedCoupons
      }
    });

  } catch (error) {
    console.error('Apply coupon error:', error);
    
    if (error.message.includes('Invalid coupon') ||
        error.message.includes('already applied') ||
        error.message.includes('expired') ||
        error.message.includes('minimum')) {
      return res.status(400).json({
        status: 'error',
        message: error.message
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to apply coupon'
    });
  }
});

// Remove coupon
router.delete('/coupons/:couponCode', isLoggedIn, async (req, res) => {
  try {
    const { couponCode } = req.params;
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    const cart = await Cart.findActiveCart(userId, sessionId);
    if (!cart) {
      return res.status(404).json({
        status: 'error',
        message: 'Cart not found'
      });
    }

    await cart.removeCoupon(couponCode);

    // Populate cart items for response
    await cart.populate('items.product', 'name slug price images inventory isActive');

    res.json({
      status: 'success',
      message: 'Coupon removed successfully',
      data: {
        cart,
        totals: cart.totals,
        appliedCoupons: cart.appliedCoupons
      }
    });

  } catch (error) {
    console.error('Remove coupon error:', error);
    
    if (error.message.includes('Coupon not found')) {
      return res.status(404).json({
        status: 'error',
        message: error.message
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to remove coupon'
    });
  }
});

// Update shipping address for calculation
router.patch('/shipping-address', isLoggedIn, [
  body('country')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Country is required'),
  
  body('state')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('State is required'),
  
  body('zipCode')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('ZIP code is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    const cart = await Cart.findActiveCart(userId, sessionId);
    if (!cart) {
      return res.status(404).json({
        status: 'error',
        message: 'Cart not found'
      });
    }

    // Update shipping address
    cart.shippingAddress = {
      ...cart.shippingAddress,
      ...req.body
    };

    // Recalculate totals with new shipping
    await cart.calculateTotals();
    await cart.save();

    res.json({
      status: 'success',
      message: 'Shipping address updated successfully',
      data: {
        cart,
        totals: cart.totals
      }
    });

  } catch (error) {
    console.error('Update shipping address error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update shipping address'
    });
  }
});

// Get cart summary (lightweight version for quick checks)
router.get('/summary', isLoggedIn, async (req, res) => {
  try {
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    if (!userId && !sessionId) {
      return res.json({
        status: 'success',
        data: {
          itemCount: 0,
          uniqueItemCount: 0,
          total: 0,
          isEmpty: true
        }
      });
    }

    const cart = await Cart.findActiveCart(userId, sessionId);

    if (!cart) {
      return res.json({
        status: 'success',
        data: {
          itemCount: 0,
          uniqueItemCount: 0,
          total: 0,
          isEmpty: true
        }
      });
    }

    res.json({
      status: 'success',
      data: {
        itemCount: cart.itemCount,
        uniqueItemCount: cart.uniqueItemCount,
        total: cart.totals.total,
        isEmpty: cart.isEmpty
      }
    });

  } catch (error) {
    console.error('Get cart summary error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch cart summary'
    });
  }
});

// Validate cart before checkout
router.get('/validate', isLoggedIn, async (req, res) => {
  try {
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    const cart = await Cart.findActiveCart(userId, sessionId);
    if (!cart || cart.isEmpty) {
      return res.status(400).json({
        status: 'error',
        message: 'Cart is empty'
      });
    }

    const validationErrors = [];
    const unavailableItems = [];

    // Validate each item in cart
    for (const item of cart.items) {
      const product = await Product.findById(item.product);
      
      if (!product || !product.isActive) {
        unavailableItems.push({
          itemId: item._id,
          productId: item.product,
          reason: 'Product no longer available'
        });
        continue;
      }

      // Check stock availability
      if (!product.isAvailableForPurchase(item.quantity)) {
        validationErrors.push({
          itemId: item._id,
          productId: product._id,
          productName: product.name,
          requested: item.quantity,
          available: product.inventory.quantity,
          reason: 'Insufficient stock'
        });
      }

      // Check if price has changed significantly (more than 5%)
      const currentPrice = product.price;
      const cartPrice = item.priceAtAddition;
      const priceDifference = Math.abs(currentPrice - cartPrice) / cartPrice;
      
      if (priceDifference > 0.05) { // 5% threshold
        validationErrors.push({
          itemId: item._id,
          productId: product._id,
          productName: product.name,
          cartPrice: cartPrice,
          currentPrice: currentPrice,
          reason: 'Price has changed'
        });
      }
    }

    const isValid = validationErrors.length === 0 && unavailableItems.length === 0;

    res.json({
      status: 'success',
      data: {
        isValid,
        validationErrors,
        unavailableItems,
        cart: isValid ? cart : null
      }
    });

  } catch (error) {
    console.error('Validate cart error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to validate cart'
    });
  }
});

// Refresh cart prices and availability
router.post('/refresh', isLoggedIn, async (req, res) => {
  try {
    const userId = req.user ? req.user._id : null;
    const sessionId = req.session.id;

    const cart = await Cart.findActiveCart(userId, sessionId);
    if (!cart || cart.isEmpty) {
      return res.status(404).json({
        status: 'error',
        message: 'Cart not found or empty'
      });
    }

    const updatedItems = [];
    const removedItems = [];

    // Process each item
    for (let i = cart.items.length - 1; i >= 0; i--) {
      const item = cart.items[i];
      const product = await Product.findById(item.product);
      
      if (!product || !product.isActive) {
        // Remove unavailable products
        removedItems.push({
          productId: item.product,
          reason: 'Product no longer available'
        });
        cart.items.splice(i, 1);
        continue;
      }

      // Update price if changed
      if (product.price !== item.priceAtAddition) {
        item.priceAtAddition = product.price;
        updatedItems.push({
          productId: product._id,
          productName: product.name,
          oldPrice: item.priceAtAddition,
          newPrice: product.price
        });
      }

      // Adjust quantity if insufficient stock
      if (!product.isAvailableForPurchase(item.quantity)) {
        const availableQuantity = Math.max(0, product.inventory.quantity);
        if (availableQuantity === 0) {
          removedItems.push({
            productId: product._id,
            productName: product.name,
            reason: 'Out of stock'
          });
          cart.items.splice(i, 1);
        } else {
          item.quantity = availableQuantity;
          updatedItems.push({
            productId: product._id,
            productName: product.name,
            oldQuantity: item.quantity,
            newQuantity: availableQuantity,
            reason: 'Quantity adjusted due to limited stock'
          });
        }
      }
    }

    // Recalculate totals
    await cart.calculateTotals();
    await cart.save();

    // Populate for response
    await cart.populate('items.product', 'name slug price images inventory isActive');

    res.json({
      status: 'success',
      message: 'Cart refreshed successfully',
      data: {
        cart,
        updatedItems,
        removedItems,
        hasChanges: updatedItems.length > 0 || removedItems.length > 0
      }
    });

  } catch (error) {
    console.error('Refresh cart error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to refresh cart'
    });
  }
});

module.exports = router;
