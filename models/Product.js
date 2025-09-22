const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true,
    maxlength: [100, 'Product name cannot exceed 100 characters']
  },
  
  slug: {
    type: String,
    unique: true,
    lowercase: true
  },
  
  sku: {
    type: String,
    required: [true, 'Product SKU is required'],
    unique: true,
    trim: true,
    uppercase: true
  },
  
  description: {
    type: String,
    required: [true, 'Product description is required'],
    trim: true,
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  
  shortDescription: {
    type: String,
    trim: true,
    maxlength: [200, 'Short description cannot exceed 200 characters']
  },
  
  // Pricing information
  price: {
    type: Number,
    required: [true, 'Product price is required'],
    min: [0, 'Price cannot be negative']
  },
  
  comparePrice: {
    type: Number,
    min: [0, 'Compare price cannot be negative']
  },
  
  costPrice: {
    type: Number,
    min: [0, 'Cost price cannot be negative']
  },
  
  // Category reference
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'Product category is required'],
    index: true
  },
  
  // Images
  images: [{
    original: String,
    thumb: String,
    small: String,
    medium: String,
    large: String,
    alt: String,
    isPrimary: {
      type: Boolean,
      default: false
    }
  }],
  
  // Inventory management
  inventory: {
    trackQuantity: {
      type: Boolean,
      default: true
    },
    quantity: {
      type: Number,
      default: 0,
      min: [0, 'Quantity cannot be negative']
    },
    lowStockThreshold: {
      type: Number,
      default: 5
    },
    allowBackorder: {
      type: Boolean,
      default: false
    }
  },
  
  // Product specifications
  specifications: {
    weight: Number,
    dimensions: {
      length: Number,
      width: Number,
      height: Number,
      unit: {
        type: String,
        enum: ['cm', 'in'],
        default: 'cm'
      }
    },
    // For food items
    nutritionalInfo: {
      calories: Number,
      protein: Number,
      carbs: Number,
      fat: Number,
      fiber: Number,
      sugar: Number
    },
    // For perishable items
    expiryInfo: {
      shelfLife: Number, // in days
      storageConditions: String
    }
  },
  
  // Product status and visibility
  isActive: {
    type: Boolean,
    default: true
  },
  
  isFeatured: {
    type: Boolean,
    default: false
  },
  
  isOnSale: {
    type: Boolean,
    default: false
  },
  
  // SEO fields
  metaTitle: String,
  metaDescription: String,
  metaKeywords: [String],
  
  // Product tags for better searchability
  tags: [String],
  
  // Ratings and reviews
  rating: {
    average: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    count: {
      type: Number,
      default: 0
    }
  },
  
  // Sales statistics
  sales: {
    totalSold: {
      type: Number,
      default: 0
    },
    revenue: {
      type: Number,
      default: 0
    }
  },
  
  // Sorting and display order
  sortOrder: {
    type: Number,
    default: 0
  },
  
  // Timestamps for special pricing
  saleStartDate: Date,
  saleEndDate: Date,
  
  // Created/updated by admin
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
  
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for primary image
productSchema.virtual('primaryImage').get(function() {
  const primaryImg = this.images.find(img => img.isPrimary);
  return primaryImg || this.images[0] || null;
});

// Virtual for discount percentage
productSchema.virtual('discountPercentage').get(function() {
  if (this.comparePrice && this.comparePrice > this.price) {
    return Math.round(((this.comparePrice - this.price) / this.comparePrice) * 100);
  }
  return 0;
});

// Virtual for stock status
productSchema.virtual('stockStatus').get(function() {
  if (!this.inventory.trackQuantity) return 'in-stock';
  
  if (this.inventory.quantity <= 0) {
    return this.inventory.allowBackorder ? 'backorder' : 'out-of-stock';
  } else if (this.inventory.quantity <= this.inventory.lowStockThreshold) {
    return 'low-stock';
  }
  return 'in-stock';
});

// Virtual to check if product is on sale
productSchema.virtual('onSale').get(function() {
  const now = new Date();
  const saleActive = (!this.saleStartDate || this.saleStartDate <= now) &&
                    (!this.saleEndDate || this.saleEndDate >= now);
  return this.isOnSale && saleActive;
});

// Create slug from name before saving
productSchema.pre('save', function(next) {
  if (this.isModified('name') || this.isNew) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-zA-Z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }
  next();
});

// Update category product count when product is saved/updated
productSchema.post('save', async function() {
  const Category = mongoose.model('Category');
  if (this.category) {
    await Category.findById(this.category).then(category => {
      if (category) {
        category.updateProductCount();
      }
    });
  }
});

// Update category product count when product is removed
productSchema.post('remove', async function() {
  const Category = mongoose.model('Category');
  if (this.category) {
    await Category.findById(this.category).then(category => {
      if (category) {
        category.updateProductCount();
      }
    });
  }
});

// Indexes for performance
productSchema.index({ name: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ price: 1 });
productSchema.index({ isFeatured: 1, isActive: 1 });
productSchema.index({ isOnSale: 1, isActive: 1 });
productSchema.index({ 'rating.average': -1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ sortOrder: 1 });

// Static method to get featured products
productSchema.statics.getFeaturedProducts = function(limit = 10) {
  return this.find({ 
    isFeatured: true, 
    isActive: true 
  })
  .populate('category', 'name slug')
  .sort({ sortOrder: 1, createdAt: -1 })
  .limit(limit);
};

// Static method to get products on sale
productSchema.statics.getOnSaleProducts = function(limit = 10) {
  const now = new Date();
  return this.find({ 
    isOnSale: true, 
    isActive: true,
    $or: [
      { saleStartDate: { $exists: false } },
      { saleStartDate: { $lte: now } }
    ],
    $or: [
      { saleEndDate: { $exists: false } },
      { saleEndDate: { $gte: now } }
    ]
  })
  .populate('category', 'name slug')
  .sort({ sortOrder: 1, createdAt: -1 })
  .limit(limit);
};

// Static method to search products
productSchema.statics.searchProducts = function(query, options = {}) {
  const {
    category,
    minPrice,
    maxPrice,
    inStock = true,
    featured,
    onSale,
    sort = 'name',
    page = 1,
    limit = 20
  } = options;

  let searchQuery = { isActive: true };

  // Text search
  if (query) {
    searchQuery.$text = { $search: query };
  }

  // Category filter
  if (category) {
    searchQuery.category = category;
  }

  // Price range filter
  if (minPrice !== undefined || maxPrice !== undefined) {
    searchQuery.price = {};
    if (minPrice !== undefined) searchQuery.price.$gte = minPrice;
    if (maxPrice !== undefined) searchQuery.price.$lte = maxPrice;
  }

  // Stock filter
  if (inStock) {
    searchQuery.$or = [
      { 'inventory.trackQuantity': false },
      { 'inventory.quantity': { $gt: 0 } },
      { 'inventory.allowBackorder': true }
    ];
  }

  // Featured filter
  if (featured !== undefined) {
    searchQuery.isFeatured = featured;
  }

  // Sale filter
  if (onSale !== undefined) {
    searchQuery.isOnSale = onSale;
    if (onSale) {
      const now = new Date();
      searchQuery.$and = [
        {
          $or: [
            { saleStartDate: { $exists: false } },
            { saleStartDate: { $lte: now } }
          ]
        },
        {
          $or: [
            { saleEndDate: { $exists: false } },
            { saleEndDate: { $gte: now } }
          ]
        }
      ];
    }
  }

  // Sort options
  let sortOptions = {};
  switch (sort) {
    case 'price-low-high':
      sortOptions = { price: 1 };
      break;
    case 'price-high-low':
      sortOptions = { price: -1 };
      break;
    case 'rating':
      sortOptions = { 'rating.average': -1, 'rating.count': -1 };
      break;
    case 'newest':
      sortOptions = { createdAt: -1 };
      break;
    case 'popular':
      sortOptions = { 'sales.totalSold': -1 };
      break;
    default:
      sortOptions = query ? { score: { $meta: 'textScore' } } : { name: 1 };
  }

  const skip = (page - 1) * limit;

  return this.find(searchQuery)
    .populate('category', 'name slug')
    .sort(sortOptions)
    .skip(skip)
    .limit(limit);
};

// Instance method to update stock
productSchema.methods.updateStock = async function(quantity, operation = 'subtract') {
  if (!this.inventory.trackQuantity) return this;
  
  if (operation === 'subtract') {
    this.inventory.quantity = Math.max(0, this.inventory.quantity - quantity);
  } else if (operation === 'add') {
    this.inventory.quantity += quantity;
  }
  
  await this.save();
  return this;
};

// Instance method to check if available for purchase
productSchema.methods.isAvailableForPurchase = function(requestedQuantity = 1) {
  if (!this.isActive) return false;
  
  if (!this.inventory.trackQuantity) return true;
  
  if (this.inventory.quantity >= requestedQuantity) return true;
  
  return this.inventory.allowBackorder;
};

module.exports = mongoose.model('Product', productSchema);
