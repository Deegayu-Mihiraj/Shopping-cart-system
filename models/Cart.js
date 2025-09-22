const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1'],
    validate: {
      validator: Number.isInteger,
      message: 'Quantity must be a whole number'
    }
  },
  
  // Store price at time of adding to cart for price consistency
  priceAtAddition: {
    type: Number,
    required: true,
    min: [0, 'Price cannot be negative']
  },
  
  // Store any applied discount at item level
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
  
  // Metadata
  addedAt: {
    type: Date,
    default: Date.now
  },
  
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update timestamp when item is modified
cartItemSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

const cartSchema = new mongoose.Schema({
  // Cart owner - can be user or session for guest users
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  
  sessionId: {
    type: String,
    default: null,
    index: true
  },
  
  // Cart items
  items: [cartItemSchema],
  
  // Cart totals (calculated fields)
  totals: {
    subtotal: {
      type: Number,
      default: 0,
      min: [0, 'Subtotal cannot be negative']
    },
    
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative']
    },
    
    tax: {
      type: Number,
      default: 0,
      min: [0, 'Tax cannot be negative']
    },
    
    shipping: {
      type: Number,
      default: 0,
      min: [0, 'Shipping cannot be negative']
    },
    
    total: {
      type: Number,
      default: 0,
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
  
  // Cart status
  status: {
    type: String,
    enum: ['active', 'abandoned', 'converted'],
    default: 'active'
  },
  
  // Cart metadata
  lastActivity: {
    type: Date,
    default: Date.now,
    index: true
  },
  
  // Guest cart conversion tracking
  mergedWith: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cart',
    default: null
  },
  
  // Shipping information (for calculation)
  shippingAddress: {
    country: String,
    state: String,
    zipCode: String
  },
  
  // Notes or special instructions
  notes: String,
  
  // Expiration for cleanup (30 days for guest carts, 90 days for user carts)
  expiresAt: {
    type: Date,
    index: { expireAfterSeconds: 0 }
  }
  
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for total items count
cartSchema.virtual('itemCount').get(function() {
  return this.items.reduce((total, item) => total + item.quantity, 0);
});

// Virtual for unique items count
cartSchema.virtual('uniqueItemCount').get(function() {
  return this.items.length;
});

// Virtual to check if cart is empty
cartSchema.virtual('isEmpty').get(function() {
  return this.items.length === 0;
});

// Indexes for performance
cartSchema.index({ user: 1, status: 1 });
cartSchema.index({ sessionId: 1, status: 1 });
cartSchema.index({ lastActivity: 1 });
cartSchema.index({ status: 1, lastActivity: 1 });

// Set expiration based on user/guest status
cartSchema.pre('save', function(next) {
  this.lastActivity = new Date();
  
  // Set expiration if not already set
  if (!this.expiresAt) {
    const expirationDays = this.user ? 90 : 30; // 90 days for users, 30 for guests
    this.expiresAt = new Date(Date.now() + expirationDays * 24 * 60 * 60 * 1000);
  }
  
  next();
});

// Static method to find cart by user or session
cartSchema.statics.findActiveCart = async function(userId = null, sessionId = null) {
  const query = { status: 'active' };
  
  if (userId) {
    query.user = userId;
  } else if (sessionId) {
    query.sessionId = sessionId;
    query.user = null;
  } else {
    return null;
  }
  
  return await this.findOne(query)
    .populate('items.product', 'name slug price images inventory isActive')
    .sort({ lastActivity: -1 });
};

// Static method to create or get cart
cartSchema.statics.getOrCreateCart = async function(userId = null, sessionId = null) {
  let cart = await this.findActiveCart(userId, sessionId);
  
  if (!cart) {
    cart = new this({
      user: userId || null,
      sessionId: !userId ? sessionId : null
    });
    await cart.save();
  }
  
  return cart;
};

// Instance method to add item to cart
cartSchema.methods.addItem = async function(productId, quantity, price = null) {
  const Product = mongoose.model('Product');
  const product = await Product.findById(productId);
  
  if (!product || !product.isActive) {
    throw new Error('Product not found or not available');
  }
  
  // Check availability
  if (!product.isAvailableForPurchase(quantity)) {
    throw new Error('Insufficient stock available');
  }
  
  // Use current price if not provided
  const itemPrice = price || product.price;
  
  // Check if item already exists in cart
  const existingItemIndex = this.items.findIndex(
    item => item.product.toString() === productId.toString()
  );
  
  if (existingItemIndex > -1) {
    // Update existing item
    const existingItem = this.items[existingItemIndex];
    const newQuantity = existingItem.quantity + quantity;
    
    // Check total availability
    if (!product.isAvailableForPurchase(newQuantity)) {
      throw new Error('Insufficient stock available for total quantity');
    }
    
    existingItem.quantity = newQuantity;
    existingItem.updatedAt = new Date();
  } else {
    // Add new item
    this.items.push({
      product: productId,
      quantity: quantity,
      priceAtAddition: itemPrice
    });
  }
  
  // Recalculate totals
  await this.calculateTotals();
  
  return await this.save();
};

// Instance method to update item quantity
cartSchema.methods.updateItemQuantity = async function(productId, quantity) {
  const itemIndex = this.items.findIndex(
    item => item.product.toString() === productId.toString()
  );
  
  if (itemIndex === -1) {
    throw new Error('Item not found in cart');
  }
  
  if (quantity <= 0) {
    return await this.removeItem(productId);
  }
  
  // Check availability
  const Product = mongoose.model('Product');
  const product = await Product.findById(productId);
  
  if (!product || !product.isAvailableForPurchase(quantity)) {
    throw new Error('Insufficient stock available');
  }
  
  this.items[itemIndex].quantity = quantity;
  this.items[itemIndex].updatedAt = new Date();
  
  await this.calculateTotals();
  return await this.save();
};

// Instance method to remove item from cart
cartSchema.methods.removeItem = async function(productId) {
  const initialLength = this.items.length;
  this.items = this.items.filter(
    item => item.product.toString() !== productId.toString()
  );
  
  if (this.items.length === initialLength) {
    throw new Error('Item not found in cart');
  }
  
  await this.calculateTotals();
  return await this.save();
};

// Instance method to clear cart
cartSchema.methods.clear = async function() {
  this.items = [];
  this.appliedCoupons = [];
  await this.calculateTotals();
  return await this.save();
};

// Instance method to calculate totals
cartSchema.methods.calculateTotals = async function() {
  let subtotal = 0;
  let totalDiscount = 0;
  
  // Calculate item subtotals
  for (const item of this.items) {
    const itemSubtotal = item.quantity * item.priceAtAddition;
    const itemDiscount = item.discount.type === 'percentage' 
      ? (itemSubtotal * item.discount.amount / 100)
      : (item.discount.amount * item.quantity);
    
    subtotal += itemSubtotal;
    totalDiscount += itemDiscount;
  }
  
  // Add coupon discounts
  for (const coupon of this.appliedCoupons) {
    const couponDiscount = coupon.discountType === 'percentage'
      ? (subtotal * coupon.discountAmount / 100)
      : coupon.discountAmount;
    
    totalDiscount += couponDiscount;
  }
  
  // Calculate tax (simplified - you might want to integrate with tax service)
  const taxRate = 0.08; // 8% tax rate - should be configurable
  const taxableAmount = Math.max(0, subtotal - totalDiscount);
  const tax = taxableAmount * taxRate;
  
  // Calculate shipping (simplified - you might want to integrate with shipping service)
  const shipping = this.calculateShipping(subtotal - totalDiscount);
  
  // Calculate total
  const total = Math.max(0, subtotal - totalDiscount + tax + shipping);
  
  this.totals = {
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(totalDiscount * 100) / 100,
    tax: Math.round(tax * 100) / 100,
    shipping: Math.round(shipping * 100) / 100,
    total: Math.round(total * 100) / 100
  };
};

// Instance method to calculate shipping (simplified)
cartSchema.methods.calculateShipping = function(orderValue) {
  // Free shipping over $50
  if (orderValue >= 50) {
    return 0;
  }
  
  // Flat rate shipping
  return 5.99;
};

// Instance method to apply coupon
cartSchema.methods.applyCoupon = async function(couponCode) {
  // Check if coupon already applied
  const existingCoupon = this.appliedCoupons.find(c => c.code === couponCode);
  if (existingCoupon) {
    throw new Error('Coupon already applied');
  }
  
  // Here you would typically validate the coupon against a coupons collection
  // For now, we'll use some hardcoded examples
  const validCoupons = {
    'WELCOME10': { discountAmount: 10, discountType: 'percentage' },
    'SAVE5': { discountAmount: 5, discountType: 'fixed' },
    'FREESHIP': { discountAmount: 0, discountType: 'fixed' } // Special handling for free shipping
  };
  
  const couponDetails = validCoupons[couponCode.toUpperCase()];
  if (!couponDetails) {
    throw new Error('Invalid coupon code');
  }
  
  this.appliedCoupons.push({
    code: couponCode.toUpperCase(),
    discountAmount: couponDetails.discountAmount,
    discountType: couponDetails.discountType
  });
  
  await this.calculateTotals();
  return await this.save();
};

// Instance method to remove coupon
cartSchema.methods.removeCoupon = async function(couponCode) {
  const initialLength = this.appliedCoupons.length;
  this.appliedCoupons = this.appliedCoupons.filter(
    coupon => coupon.code !== couponCode.toUpperCase()
  );
  
  if (this.appliedCoupons.length === initialLength) {
    throw new Error('Coupon not found');
  }
  
  await this.calculateTotals();
  return await this.save();
};

// Instance method to convert guest cart to user cart
cartSchema.methods.convertToUserCart = async function(userId) {
  if (this.user) {
    throw new Error('Cart is already associated with a user');
  }
  
  // Check if user already has an active cart
  const existingUserCart = await this.constructor.findActiveCart(userId);
  
  if (existingUserCart) {
    // Merge carts
    for (const item of this.items) {
      await existingUserCart.addItem(
        item.product, 
        item.quantity, 
        item.priceAtAddition
      );
    }
    
    // Mark this cart as merged and inactive
    this.status = 'converted';
    this.mergedWith = existingUserCart._id;
    await this.save();
    
    return existingUserCart;
  } else {
    // Convert this cart to user cart
    this.user = userId;
    this.sessionId = null;
    
    // Extend expiration for user cart
    this.expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
    
    return await this.save();
  }
};

// Static method to cleanup abandoned carts
cartSchema.statics.cleanupAbandonedCarts = async function() {
  const cutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
  
  const result = await this.updateMany(
    {
      status: 'active',
      lastActivity: { $lt: cutoffDate },
      $or: [
        { user: null }, // Guest carts
        { 'items.0': { $exists: false } } // Empty carts
      ]
    },
    {
      status: 'abandoned'
    }
  );
  
  console.log(`Marked ${result.modifiedCount} carts as abandoned`);
  return result;
};

module.exports = mongoose.model('Cart', cartSchema);
