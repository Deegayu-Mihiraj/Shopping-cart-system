const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  
  // Snapshot of product data at time of order
  productSnapshot: {
    name: String,
    slug: String,
    description: String,
    category: String,
    image: String
  },
  
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1']
  },
  
  price: {
    type: Number,
    required: true,
    min: [0, 'Price cannot be negative']
  },
  
  discount: {
    amount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative']
    },
    type: {
      type: String,
      enum: ['fixed', 'percentage'],
      default: 'fixed'
    }
  },
  
  // Item total (quantity * price - discount)
  total: {
    type: Number,
    required: true,
    min: [0, 'Total cannot be negative']
  }
});

const orderSchema = new mongoose.Schema({
  // Order identification
  orderNumber: {
    type: String,
    required: true,
    unique: true
  },
  
  // Customer information
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // Customer details snapshot (in case user data changes)
  customerSnapshot: {
    email: String,
    firstName: String,
    lastName: String,
    phone: String
  },
  
  // Order items
  items: [orderItemSchema],
  
  // Order totals
  totals: {
    subtotal: {
      type: Number,
      required: true,
      min: [0, 'Subtotal cannot be negative']
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative']
    },
    tax: {
      type: Number,
      required: true,
      min: [0, 'Tax cannot be negative']
    },
    shipping: {
      type: Number,
      required: true,
      min: [0, 'Shipping cannot be negative']
    },
    total: {
      type: Number,
      required: true,
      min: [0, 'Total cannot be negative']
    }
  },
  
  // Applied coupons/promotions
  appliedCoupons: [{
    code: String,
    discountAmount: Number,
    discountType: {
      type: String,
      enum: ['fixed', 'percentage']
    }
  }],
  
  // Order status tracking
  status: {
    type: String,
    enum: [
      'pending',
      'confirmed',
      'processing', 
      'shipped',
      'delivered',
      'cancelled',
      'refunded'
    ],
    default: 'pending',
    index: true
  },
  
  // Shipping information
  shippingAddress: {
    firstName: {
      type: String,
      required: true
    },
    lastName: {
      type: String,
      required: true
    },
    company: String,
    street: {
      type: String,
      required: true
    },
    apartment: String,
    city: {
      type: String,
      required: true
    },
    state: {
      type: String,
      required: true
    },
    zipCode: {
      type: String,
      required: true
    },
    country: {
      type: String,
      required: true
    },
    phone: String
  },
  
  // Billing information
  billingAddress: {
    firstName: {
      type: String,
      required: true
    },
    lastName: {
      type: String,
      required: true
    },
    company: String,
    street: {
      type: String,
      required: true
    },
    apartment: String,
    city: {
      type: String,
      required: true
    },
    state: {
      type: String,
      required: true
    },
    zipCode: {
      type: String,
      required: true
    },
    country: {
      type: String,
      required: true
    }
  },
  
  // Payment information
  payment: {
    method: {
      type: String,
      enum: ['credit_card', 'debit_card', 'paypal', 'stripe', 'cash_on_delivery'],
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded', 'partial_refund'],
      default: 'pending'
    },
    transactionId: String,
    paymentDate: Date,
    refundAmount: {
      type: Number,
      default: 0
    },
    refundReason: String
  },
  
  // Shipping information
  shipping: {
    method: {
      type: String,
      enum: ['standard', 'express', 'overnight', 'pickup'],
      default: 'standard'
    },
    carrier: String,
    trackingNumber: String,
    estimatedDelivery: Date,
    shippedDate: Date,
    deliveredDate: Date
  },
  
  // Order metadata
  source: {
    type: String,
    enum: ['web', 'mobile', 'admin', 'api'],
    default: 'web'
  },
  
  notes: String,
  adminNotes: String,
  
  // Status history tracking
  statusHistory: [{
    status: String,
    date: {
      type: Date,
      default: Date.now
    },
    note: String,
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  
  // Invoice information
  invoice: {
    generated: {
      type: Boolean,
      default: false
    },
    invoiceNumber: String,
    generatedDate: Date,
    dueDate: Date
  },
  
  // Analytics and tracking
  analytics: {
    userAgent: String,
    ipAddress: String,
    referrer: String
  }
  
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full customer name
orderSchema.virtual('customerName').get(function() {
  if (this.customerSnapshot) {
    return `${this.customerSnapshot.firstName} ${this.customerSnapshot.lastName}`;
  }
  return '';
});

// Virtual for full shipping address
orderSchema.virtual('fullShippingAddress').get(function() {
  const addr = this.shippingAddress;
  if (!addr) return '';
  
  let address = `${addr.firstName} ${addr.lastName}\n`;
  if (addr.company) address += `${addr.company}\n`;
  address += `${addr.street}`;
  if (addr.apartment) address += `, ${addr.apartment}`;
  address += `\n${addr.city}, ${addr.state} ${addr.zipCode}\n${addr.country}`;
  
  return address;
});

// Virtual for order age in days
orderSchema.virtual('ageInDays').get(function() {
  const now = new Date();
  const diffTime = Math.abs(now - this.createdAt);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual to check if order is recent (within 24 hours)
orderSchema.virtual('isRecent').get(function() {
  const now = new Date();
  const diffTime = Math.abs(now - this.createdAt);
  return diffTime <= (1000 * 60 * 60 * 24); // 24 hours
});

// Indexes for performance
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ 'payment.status': 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'totals.total': -1 });

// Generate order number before saving
orderSchema.pre('save', async function(next) {
  if (this.isNew && !this.orderNumber) {
    this.orderNumber = await this.constructor.generateOrderNumber();
  }
  next();
});

// Add status to history when status changes
orderSchema.pre('save', function(next) {
  if (this.isModified('status')) {
    this.statusHistory.push({
      status: this.status,
      date: new Date(),
      note: `Status changed to ${this.status}`
    });
  }
  next();
});

// Static method to generate unique order number
orderSchema.statics.generateOrderNumber = async function() {
  const today = new Date();
  const datePrefix = today.getFullYear().toString() + 
                    (today.getMonth() + 1).toString().padStart(2, '0') + 
                    today.getDate().toString().padStart(2, '0');
  
  // Find the last order of today
  const lastOrder = await this.findOne({
    orderNumber: new RegExp(`^${datePrefix}`)
  }).sort({ orderNumber: -1 });
  
  let sequence = 1;
  if (lastOrder) {
    const lastSequence = parseInt(lastOrder.orderNumber.slice(-4));
    sequence = lastSequence + 1;
  }
  
  return `${datePrefix}${sequence.toString().padStart(4, '0')}`;
};

// Static method to create order from cart
orderSchema.statics.createFromCart = async function(cart, orderData) {
  const {
    customer,
    shippingAddress,
    billingAddress,
    paymentMethod,
    source = 'web',
    notes = '',
    analytics = {}
  } = orderData;
  
  // Get user data
  const User = mongoose.model('User');
  const user = await User.findById(customer);
  if (!user) {
    throw new Error('Customer not found');
  }
  
  // Create order items from cart items
  const orderItems = [];
  for (const cartItem of cart.items) {
    const Product = mongoose.model('Product');
    const product = await Product.findById(cartItem.product).populate('category');
    
    if (!product) {
      throw new Error(`Product ${cartItem.product} not found`);
    }
    
    // Create product snapshot
    const productSnapshot = {
      name: product.name,
      slug: product.slug,
      description: product.shortDescription || product.description,
      category: product.category.name,
      image: product.primaryImage ? product.primaryImage.url : null
    };
    
    orderItems.push({
      product: product._id,
      productSnapshot,
      quantity: cartItem.quantity,
      price: cartItem.priceAtAddition,
      discount: cartItem.discount,
      total: cartItem.quantity * cartItem.priceAtAddition - 
             (cartItem.discount.amount * (cartItem.discount.type === 'percentage' ? cartItem.priceAtAddition / 100 : 1))
    });
  }
  
  // Create customer snapshot
  const customerSnapshot = {
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: shippingAddress.phone || user.phone
  };
  
  // Create the order
  const order = new this({
    customer: customer,
    customerSnapshot,
    items: orderItems,
    totals: cart.totals,
    appliedCoupons: cart.appliedCoupons,
    shippingAddress,
    billingAddress,
    payment: {
      method: paymentMethod,
      status: 'pending'
    },
    source,
    notes,
    analytics
  });
  
  await order.save();
  return order;
};

// Instance method to update status
orderSchema.methods.updateStatus = async function(newStatus, note = '', updatedBy = null) {
  const oldStatus = this.status;
  this.status = newStatus;
  
  // Add to status history
  this.statusHistory.push({
    status: newStatus,
    date: new Date(),
    note: note || `Status changed from ${oldStatus} to ${newStatus}`,
    updatedBy
  });
  
  return await this.save();
};

// Instance method to mark as paid
orderSchema.methods.markAsPaid = async function(transactionId, paymentDate = new Date()) {
  this.payment.status = 'paid';
  this.payment.transactionId = transactionId;
  this.payment.paymentDate = paymentDate;
  
  // Update order status if still pending
  if (this.status === 'pending') {
    await this.updateStatus('confirmed', 'Payment received');
  }
  
  return await this.save();
};

// Instance method to add tracking information
orderSchema.methods.addTracking = async function(trackingNumber, carrier, estimatedDelivery) {
  this.shipping.trackingNumber = trackingNumber;
  this.shipping.carrier = carrier;
  this.shipping.estimatedDelivery = estimatedDelivery;
  
  if (this.status === 'processing') {
    await this.updateStatus('shipped', `Package shipped with ${carrier}, tracking: ${trackingNumber}`);
    this.shipping.shippedDate = new Date();
  }
  
  return await this.save();
};

// Instance method to mark as delivered
orderSchema.methods.markAsDelivered = async function(deliveredDate = new Date()) {
  this.shipping.deliveredDate = deliveredDate;
  await this.updateStatus('delivered', 'Package delivered');
  
  return await this.save();
};

// Instance method to process refund
orderSchema.methods.processRefund = async function(refundAmount, reason = '') {
  if (refundAmount > this.totals.total) {
    throw new Error('Refund amount cannot exceed order total');
  }
  
  this.payment.refundAmount = (this.payment.refundAmount || 0) + refundAmount;
  this.payment.refundReason = reason;
  
  if (this.payment.refundAmount >= this.totals.total) {
    this.payment.status = 'refunded';
    await this.updateStatus('refunded', `Full refund processed: $${refundAmount}`);
  } else {
    this.payment.status = 'partial_refund';
    await this.updateStatus('processing', `Partial refund processed: $${refundAmount}`);
  }
  
  return await this.save();
};

// Static method to get order statistics
orderSchema.statics.getOrderStats = async function(dateRange = null) {
  let matchStage = {};
  
  if (dateRange) {
    matchStage.createdAt = {
      $gte: dateRange.start,
      $lte: dateRange.end
    };
  }
  
  const stats = await this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalRevenue: { $sum: '$totals.total' },
        avgOrderValue: { $avg: '$totals.total' },
        pendingOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
        },
        confirmedOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] }
        },
        shippedOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'shipped'] }, 1, 0] }
        },
        deliveredOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] }
        },
        cancelledOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
        }
      }
    }
  ]);
  
  return stats[0] || {
    totalOrders: 0,
    totalRevenue: 0,
    avgOrderValue: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    shippedOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0
  };
};

// Static method to get top products
orderSchema.statics.getTopProducts = async function(limit = 10, dateRange = null) {
  let matchStage = {};
  
  if (dateRange) {
    matchStage.createdAt = {
      $gte: dateRange.start,
      $lte: dateRange.end
    };
  }
  
  return await this.aggregate([
    { $match: matchStage },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        totalQuantity: { $sum: '$items.quantity' },
        totalRevenue: { $sum: '$items.total' },
        orderCount: { $sum: 1 },
        productName: { $first: '$items.productSnapshot.name' }
      }
    },
    { $sort: { totalQuantity: -1 } },
    { $limit: limit }
  ]);
};

module.exports = mongoose.model('Order', orderSchema);
