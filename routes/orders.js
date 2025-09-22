const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { requireAuth, requireAdmin, isLoggedIn } = require('../middleware/auth');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');

const router = express.Router();

// Validation rules
const checkoutValidation = [
  body('shippingAddress.firstName')
    .trim()
    .notEmpty()
    .withMessage('First name is required'),
  
  body('shippingAddress.lastName')
    .trim()
    .notEmpty()
    .withMessage('Last name is required'),
  
  body('shippingAddress.street')
    .trim()
    .notEmpty()
    .withMessage('Street address is required'),
  
  body('shippingAddress.city')
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  
  body('shippingAddress.state')
    .trim()
    .notEmpty()
    .withMessage('State is required'),
  
  body('shippingAddress.zipCode')
    .trim()
    .notEmpty()
    .withMessage('ZIP code is required'),
  
  body('shippingAddress.country')
    .trim()
    .notEmpty()
    .withMessage('Country is required'),
  
  body('shippingAddress.phone')
    .optional()
    .trim()
    .isMobilePhone()
    .withMessage('Invalid phone number'),
  
  body('billingAddress.firstName')
    .trim()
    .notEmpty()
    .withMessage('Billing first name is required'),
  
  body('billingAddress.lastName')
    .trim()
    .notEmpty()
    .withMessage('Billing last name is required'),
  
  body('billingAddress.street')
    .trim()
    .notEmpty()
    .withMessage('Billing street address is required'),
  
  body('billingAddress.city')
    .trim()
    .notEmpty()
    .withMessage('Billing city is required'),
  
  body('billingAddress.state')
    .trim()
    .notEmpty()
    .withMessage('Billing state is required'),
  
  body('billingAddress.zipCode')
    .trim()
    .notEmpty()
    .withMessage('Billing ZIP code is required'),
  
  body('billingAddress.country')
    .trim()
    .notEmpty()
    .withMessage('Billing country is required'),
  
  body('paymentMethod')
    .isIn(['credit_card', 'debit_card', 'paypal', 'stripe', 'cash_on_delivery'])
    .withMessage('Invalid payment method'),
  
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters')
];

const updateOrderValidation = [
  body('status')
    .optional()
    .isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'])
    .withMessage('Invalid order status'),
  
  body('trackingNumber')
    .optional()
    .trim()
    .isLength({ min: 5, max: 50 })
    .withMessage('Tracking number must be between 5 and 50 characters'),
  
  body('carrier')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Carrier name must be between 2 and 50 characters'),
  
  body('adminNotes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Admin notes cannot exceed 1000 characters')
];

// Get order summary for checkout (requires auth)
router.get('/checkout-summary', requireAuth, async (req, res) => {
  try {
    const userId = req.user._id;
    const cart = await Cart.findActiveCart(userId, null);

    if (!cart || cart.isEmpty) {
      return res.status(400).json({
        status: 'error',
        message: 'Cart is empty'
      });
    }

    // Validate cart items before checkout
    const validationErrors = [];
    for (const item of cart.items) {
      const product = await Product.findById(item.product);
      
      if (!product || !product.isActive) {
        validationErrors.push({
          productId: item.product,
          reason: 'Product no longer available'
        });
        continue;
      }

      if (!product.isAvailableForPurchase(item.quantity)) {
        validationErrors.push({
          productId: product._id,
          productName: product.name,
          requested: item.quantity,
          available: product.inventory.quantity,
          reason: 'Insufficient stock'
        });
      }
    }

    if (validationErrors.length > 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Cart validation failed',
        data: {
          validationErrors
        }
      });
    }

    // Calculate final totals
    await cart.calculateTotals();

    res.json({
      status: 'success',
      data: {
        cart: {
          items: cart.items,
          totals: cart.totals,
          appliedCoupons: cart.appliedCoupons
        },
        user: {
          firstName: req.user.firstName,
          lastName: req.user.lastName,
          email: req.user.email,
          shippingAddresses: req.user.shippingAddresses,
          billingAddress: req.user.billingAddress
        }
      }
    });

  } catch (error) {
    console.error('Get checkout summary error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch checkout summary'
    });
  }
});

// Create order (checkout process)
router.post('/', requireAuth, checkoutValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const userId = req.user._id;
    const {
      shippingAddress,
      billingAddress,
      paymentMethod,
      notes,
      source = 'web'
    } = req.body;

    // Get user's cart
    const cart = await Cart.findActiveCart(userId, null);
    if (!cart || cart.isEmpty) {
      return res.status(400).json({
        status: 'error',
        message: 'Cart is empty'
      });
    }

    // Final validation of cart items
    for (const item of cart.items) {
      const product = await Product.findById(item.product);
      
      if (!product || !product.isActive) {
        return res.status(400).json({
          status: 'error',
          message: `Product ${item.product} is no longer available`
        });
      }

      if (!product.isAvailableForPurchase(item.quantity)) {
        return res.status(400).json({
          status: 'error',
          message: `Insufficient stock for ${product.name}. Available: ${product.inventory.quantity}, Requested: ${item.quantity}`
        });
      }
    }

    // Create order data
    const orderData = {
      customer: userId,
      shippingAddress,
      billingAddress,
      paymentMethod,
      source,
      notes,
      analytics: {
        userAgent: req.get('User-Agent'),
        ipAddress: req.ip || req.connection.remoteAddress,
        referrer: req.get('Referrer')
      }
    };

    // Create order from cart
    const order = await Order.createFromCart(cart, orderData);

    // Update product inventory
    for (const orderItem of order.items) {
      const product = await Product.findById(orderItem.product);
      if (product && product.inventory.trackQuantity) {
        await product.updateStock(orderItem.quantity, 'subtract');
        
        // Update sales statistics
        product.sales.totalSold += orderItem.quantity;
        product.sales.revenue += orderItem.total;
        await product.save();
      }
    }

    // Mark cart as converted
    cart.status = 'converted';
    await cart.save();

    // Populate order for response
    await order.populate('customer', 'firstName lastName email');

    res.status(201).json({
      status: 'success',
      message: 'Order created successfully',
      data: {
        order: {
          _id: order._id,
          orderNumber: order.orderNumber,
          status: order.status,
          totals: order.totals,
          createdAt: order.createdAt
        }
      }
    });

  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create order'
    });
  }
});

// Get user's orders
router.get('/', requireAuth, [
  query('status')
    .optional()
    .isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'])
    .withMessage('Invalid status filter'),
  
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50')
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

    const {
      status,
      page = 1,
      limit = 10
    } = req.query;

    const query = { customer: req.user._id };
    if (status) {
      query.status = status;
    }

    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .select('orderNumber status totals createdAt items.productSnapshot items.quantity items.total');

    const totalOrders = await Order.countDocuments(query);
    const totalPages = Math.ceil(totalOrders / limit);

    res.json({
      status: 'success',
      data: {
        orders,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalOrders,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch orders'
    });
  }
});

// Get single order
router.get('/:identifier', requireAuth, async (req, res) => {
  try {
    const { identifier } = req.params;
    
    // Try to find by ID first, then by order number
    let order;
    if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(identifier);
    } else {
      order = await Order.findOne({ orderNumber: identifier });
    }

    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Order not found'
      });
    }

    // Check if user owns this order or is admin
    if (order.customer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    // Populate customer info if admin is viewing
    if (req.user.role === 'admin') {
      await order.populate('customer', 'firstName lastName email');
    }

    res.json({
      status: 'success',
      data: {
        order
      }
    });

  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch order'
    });
  }
});

// Admin: Get all orders
router.get('/admin/all', requireAuth, requireAdmin, [
  query('status')
    .optional()
    .isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'])
    .withMessage('Invalid status filter'),
  
  query('customer')
    .optional()
    .isMongoId()
    .withMessage('Invalid customer ID'),
  
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid start date'),
  
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid end date'),
  
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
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

    const {
      status,
      customer,
      startDate,
      endDate,
      page = 1,
      limit = 20
    } = req.query;

    const query = {};
    
    if (status) query.status = status;
    if (customer) query.customer = customer;
    
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const orders = await Order.find(query)
      .populate('customer', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const totalOrders = await Order.countDocuments(query);
    const totalPages = Math.ceil(totalOrders / limit);

    res.json({
      status: 'success',
      data: {
        orders,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalOrders,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Get all orders error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch orders'
    });
  }
});

// Admin: Update order
router.patch('/:id', requireAuth, requireAdmin, updateOrderValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Order not found'
      });
    }

    const {
      status,
      trackingNumber,
      carrier,
      estimatedDelivery,
      adminNotes
    } = req.body;

    // Update order status
    if (status && status !== order.status) {
      await order.updateStatus(status, `Status updated by admin: ${req.user.firstName} ${req.user.lastName}`, req.user._id);
    }

    // Update shipping information
    if (trackingNumber || carrier || estimatedDelivery) {
      if (trackingNumber) order.shipping.trackingNumber = trackingNumber;
      if (carrier) order.shipping.carrier = carrier;
      if (estimatedDelivery) order.shipping.estimatedDelivery = new Date(estimatedDelivery);
      
      // Automatically update status to shipped if tracking is added and order is processing
      if (trackingNumber && order.status === 'processing') {
        await order.updateStatus('shipped', `Package shipped with tracking: ${trackingNumber}`, req.user._id);
        order.shipping.shippedDate = new Date();
      }
    }

    // Update admin notes
    if (adminNotes !== undefined) {
      order.adminNotes = adminNotes;
    }

    await order.save();

    // Populate for response
    await order.populate('customer', 'firstName lastName email');

    res.json({
      status: 'success',
      message: 'Order updated successfully',
      data: {
        order
      }
    });

  } catch (error) {
    console.error('Update order error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update order'
    });
  }
});

// Admin: Mark order as paid
router.patch('/:id/mark-paid', requireAuth, requireAdmin, [
  body('transactionId')
    .trim()
    .notEmpty()
    .withMessage('Transaction ID is required'),
  
  body('paymentDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid payment date')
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

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Order not found'
      });
    }

    const { transactionId, paymentDate } = req.body;
    
    await order.markAsPaid(
      transactionId, 
      paymentDate ? new Date(paymentDate) : new Date()
    );

    res.json({
      status: 'success',
      message: 'Order marked as paid successfully',
      data: {
        order: {
          _id: order._id,
          orderNumber: order.orderNumber,
          status: order.status,
          payment: order.payment
        }
      }
    });

  } catch (error) {
    console.error('Mark order paid error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to mark order as paid'
    });
  }
});

// Admin: Process refund
router.post('/:id/refund', requireAuth, requireAdmin, [
  body('refundAmount')
    .isFloat({ min: 0 })
    .withMessage('Refund amount must be a positive number'),
  
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Refund reason cannot exceed 500 characters')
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

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Order not found'
      });
    }

    const { refundAmount, reason = '' } = req.body;
    
    await order.processRefund(refundAmount, reason);

    res.json({
      status: 'success',
      message: 'Refund processed successfully',
      data: {
        order: {
          _id: order._id,
          orderNumber: order.orderNumber,
          status: order.status,
          payment: order.payment
        }
      }
    });

  } catch (error) {
    console.error('Process refund error:', error);
    
    if (error.message.includes('exceed order total')) {
      return res.status(400).json({
        status: 'error',
        message: error.message
      });
    }

    res.status(500).json({
      status: 'error',
      message: 'Failed to process refund'
    });
  }
});

// Admin: Get order statistics
router.get('/admin/statistics', requireAuth, requireAdmin, [
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid start date'),
  
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid end date')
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

    const { startDate, endDate } = req.query;
    
    let dateRange = null;
    if (startDate || endDate) {
      dateRange = {};
      if (startDate) dateRange.start = new Date(startDate);
      if (endDate) dateRange.end = new Date(endDate);
    }

    const stats = await Order.getOrderStats(dateRange);
    const topProducts = await Order.getTopProducts(10, dateRange);

    res.json({
      status: 'success',
      data: {
        stats,
        topProducts,
        dateRange
      }
    });

  } catch (error) {
    console.error('Get order statistics error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch order statistics'
    });
  }
});

// Cancel order (user can cancel pending orders)
router.patch('/:id/cancel', requireAuth, [
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Cancellation reason cannot exceed 500 characters')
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

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Order not found'
      });
    }

    // Check if user owns this order
    if (order.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    // Check if order can be cancelled
    if (!['pending', 'confirmed'].includes(order.status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Order cannot be cancelled at this stage'
      });
    }

    const { reason = 'Cancelled by customer' } = req.body;
    
    await order.updateStatus('cancelled', reason, req.user._id);

    // Restore product inventory
    for (const orderItem of order.items) {
      const product = await Product.findById(orderItem.product);
      if (product && product.inventory.trackQuantity) {
        await product.updateStock(orderItem.quantity, 'add');
        
        // Update sales statistics
        product.sales.totalSold = Math.max(0, product.sales.totalSold - orderItem.quantity);
        product.sales.revenue = Math.max(0, product.sales.revenue - orderItem.total);
        await product.save();
      }
    }

    res.json({
      status: 'success',
      message: 'Order cancelled successfully',
      data: {
        order: {
          _id: order._id,
          orderNumber: order.orderNumber,
          status: order.status
        }
      }
    });

  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to cancel order'
    });
  }
});

module.exports = router;
