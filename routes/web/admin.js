const express = require('express');
const { body, validationResult } = require('express-validator');
const { requireAdminSession } = require('../../middleware/auth');
const { uploadProductImages, uploadCategoryImage } = require('../../middleware/upload');
const Product = require('../../models/Product');
const Category = require('../../models/Category');
const Order = require('../../models/Order');
const User = require('../../models/User');

const router = express.Router();

// Apply admin authentication to all routes FIRST
router.use(requireAdminSession);

// Import management routes
const imagesRouter = require('../admin-images');
const usersRouter = require('../admin/users');
const ordersRouter = require('../admin/orders');

// Mount routes AFTER authentication
router.use('/images', imagesRouter);
router.use('/users', usersRouter);
router.use('/orders', ordersRouter);

// Admin Dashboard
router.get('/', async (req, res) => {
  try {
    // Get comprehensive statistics
    const stats = {
      totalProducts: await Product.countDocuments({ isActive: true }),
      inactiveProducts: await Product.countDocuments({ isActive: false }),
      totalCategories: await Category.countDocuments({ isActive: true }),
      lowStockProducts: await Product.countDocuments({ 
        'inventory.quantity': { $lte: 5 },
        'inventory.trackQuantity': true 
      }),
      outOfStockProducts: await Product.countDocuments({ 
        'inventory.quantity': 0,
        'inventory.trackQuantity': true 
      }),
      totalValue: await Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: null, total: { $sum: { $multiply: ['$price', '$inventory.quantity'] } } } }
      ]).then(result => result[0]?.total || 0),
      // Users stats
      totalUsers: await User.countDocuments(),
      activeUsers: await User.countDocuments({ lastLoginAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }),
      newUsersToday: await User.countDocuments({
        createdAt: {
          $gte: new Date(new Date().setHours(0, 0, 0, 0)),
          $lte: new Date(new Date().setHours(23, 59, 59, 999))
        }
      }),
      newUsersWeek: await User.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      }),
      usersWithOrders: await Order.distinct('customer').then(users => users.length),
      // Orders stats
      totalOrders: await Order.countDocuments(),
      pendingOrders: await Order.countDocuments({ status: { $in: ['confirmed', 'processing'] } }),
      totalRevenue: await Order.aggregate([
        { $match: { status: { $nin: ['cancelled'] } } },
        { $group: { _id: null, total: { $sum: '$totals.total' } } }
      ]).then(result => result[0]?.total || 0),
      monthlyRevenue: await Order.aggregate([
        { 
          $match: { 
            status: { $nin: ['cancelled'] },
            createdAt: { 
              $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
              $lt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
            }
          }
        },
        { $group: { _id: null, total: { $sum: '$totals.total' } } }
      ]).then(result => result[0]?.total || 0)
    };

    // Get recent product activity (recently added/updated products)
    const recentProducts = await Product.find()
      .populate('category', 'name')
      .sort({ updatedAt: -1 })
      .select('name category price inventory createdAt updatedAt')
      .limit(8);

    // Get critical stock alerts
    const criticalStockProducts = await Product.find({ 
      $or: [
        { 'inventory.quantity': 0, 'inventory.trackQuantity': true },
        { 'inventory.quantity': { $lte: 5, $gt: 0 }, 'inventory.trackQuantity': true }
      ]
    })
    .populate('category', 'name')
    .select('name category inventory price')
    .sort({ 'inventory.quantity': 1 })
    .limit(10);

    // Get category breakdown
    const categoryStats = await Product.aggregate([
      { $match: { isActive: true } },
      { $group: { 
        _id: '$category',
        count: { $sum: 1 },
        totalValue: { $sum: { $multiply: ['$price', '$inventory.quantity'] } }
      }},
      { $lookup: { 
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'categoryInfo'
      }},
      { $sort: { count: -1 } },
      { $limit: 6 }
    ]);
    
    // Get recent orders
    const recentOrders = await Order.find()
      .populate('customer', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5)
      .select('orderNumber customer status totals.total createdAt');
      
    // Get recent users
    const recentUsers = await User.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('firstName lastName email avatar createdAt');

    res.render('admin/dashboard', {
      pageTitle: 'Inventory Management Dashboard',
      stats,
      recentProducts,
      criticalStockProducts,
      categoryStats,
      recentOrders,
      recentUsers
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    req.flash('error', 'Error loading admin dashboard');
    res.redirect('/');
  }
});

// PRODUCTS MANAGEMENT

// Products list page
router.get('/products', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 20;
    const skip = (page - 1) * limit;

    const search = req.query.search || '';
    const category = req.query.category || '';
    const status = req.query.status || '';
    const stock = req.query.stock || '';
    const sort = req.query.sort || 'createdAt';
    const order = req.query.order || 'desc';

    // Build query
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    if (category) query.category = category;
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;
    
    // Stock filtering
    if (stock === 'in-stock') {
      query['inventory.quantity'] = { $gt: 10 };
      query['inventory.trackQuantity'] = true;
    } else if (stock === 'low-stock') {
      query['inventory.quantity'] = { $gte: 1, $lte: 10 };
      query['inventory.trackQuantity'] = true;
    } else if (stock === 'out-of-stock') {
      query['inventory.quantity'] = 0;
      query['inventory.trackQuantity'] = true;
    }

    // Build sort options
    const sortOptions = {};
    if (sort === 'price') {
      sortOptions.price = order === 'asc' ? 1 : -1;
    } else if (sort === 'stock') {
      sortOptions['inventory.quantity'] = order === 'asc' ? 1 : -1;
    } else {
      sortOptions[sort] = order === 'asc' ? 1 : -1;
    }

    const products = await Product.find(query)
      .populate('category', 'name')
      .sort(sortOptions)
      .limit(limit)
      .skip(skip);

    const total = await Product.countDocuments(query);
    const totalPages = Math.ceil(total / limit);
    const startItem = skip + 1;
    const endItem = Math.min(skip + limit, total);

    // Generate pagination pages array
    const pages = [];
    const maxPagesToShow = 5;
    let startPage = Math.max(1, page - Math.floor(maxPagesToShow / 2));
    let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
    
    if (endPage - startPage < maxPagesToShow - 1) {
      startPage = Math.max(1, endPage - maxPagesToShow + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push({
        page: i,
        isCurrent: i === page
      });
    }

    // Build query string for pagination links
    const queryParams = new URLSearchParams();
    if (search) queryParams.set('search', search);
    if (category) queryParams.set('category', category);
    if (status) queryParams.set('status', status);
    if (stock) queryParams.set('stock', stock);
    if (sort && sort !== 'createdAt') queryParams.set('sort', sort);
    if (order && order !== 'desc') queryParams.set('order', order);
    
    // Get categories for filter
    const categories = await Category.find({ isActive: true }).sort('name');

    res.render('admin/products/list', {
      pageTitle: 'Product Management',
      products,
      categories,
      pagination: {
        current: page,
        total: totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
        next: page + 1,
        prev: page - 1,
        startItem,
        endItem,
        totalItems: total,
        pages
      },
      queryString: queryParams.toString(),
      search,
      category,
      status,
      stock,
      sort,
      order
    });
  } catch (error) {
    console.error('Products list error:', error);
    req.flash('error', 'Error loading products');
    res.redirect('/admin');
  }
});

// Add product page
router.get('/products/add', async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).sort('name');
    res.render('admin/products/add', {
      pageTitle: 'Add Product',
      categories
    });
  } catch (error) {
    console.error('Add product page error:', error);
    req.flash('error', 'Error loading add product page');
    res.redirect('/admin/products');
  }
});

const { createProductValidation, updateProductValidation } = require('../../middleware/validation');

// Create product
router.post('/products', uploadProductImages, createProductValidation, async (req, res) => {
  try {
    console.log('--- Create Product Start ---');
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      const categories = await Category.find({ isActive: true }).sort('name');
      return res.render('admin/products/add', {
        pageTitle: 'Add Product',
        categories,
        errors: errors.array(),
        formData: req.body
      });
    }

    console.log('Checking for existing SKU...');
    const existingProduct = await Product.findOne({ sku: req.body.sku });
    if (existingProduct) {
      console.log('SKU already exists:', req.body.sku);
      const categories = await Category.find({ isActive: true }).sort('name');
      return res.render('admin/products/add', {
        pageTitle: 'Add Product',
        categories,
        errors: [{ msg: 'SKU already exists' }],
        formData: req.body
      });
    }

    console.log('Creating product data...');
    const productData = {
      name: req.body.name,
      description: req.body.description,
      shortDescription: req.body.shortDescription,
      price: parseFloat(req.body.price),
      comparePrice: req.body.comparePrice ? parseFloat(req.body.comparePrice) : undefined,
      costPrice: req.body.costPrice ? parseFloat(req.body.costPrice) : undefined,
      sku: req.body.sku,
      category: req.body.category,
      inventory: {
        quantity: parseInt(req.body.quantity) || 0,
        trackQuantity: req.body.trackQuantity === 'on',
        allowBackorder: req.body.allowBackorder === 'on',
        lowStockThreshold: parseInt(req.body.lowStockThreshold) || 5
      },
      tags: req.body.tags ? req.body.tags.split(',').map(tag => tag.trim()).filter(tag => tag) : [],
      isFeatured: req.body.isFeatured === 'on',
      isActive: req.body.isActive !== 'off',
      metaTitle: req.body.metaTitle,
      metaDescription: req.body.metaDescription
    };

    console.log('Saving product...');
    const product = new Product(productData);
    await product.save();
    console.log('Product saved successfully with ID:', product._id);

    // Handle image upload with proper processing
    if (req.validFiles && req.validFiles.length > 0) {
      console.log('Processing images...');
      try {
        const { processProductImages } = require('../../middleware/upload');
        const processedImages = await processProductImages(req.validFiles, product._id.toString());
        
        console.log('Mapping processed images...');
        const images = processedImages.map((img, index) => ({
          original: img.original,
          thumb: img.thumb,
          small: img.small,
          medium: img.medium,
          large: img.large,
          alt: req.body.name,
          isPrimary: index === 0
        }));
        
        console.log('Updating product with images...');
        product.images = images;
        await product.save();
        console.log('Product updated with images successfully.');
      } catch (imageError) {
        console.error('--- Image Processing Error ---', imageError);
        req.flash('warning', 'Product created but image processing failed');
      }
    } else if (req.files && req.files.length > 0) {
      console.log('Processing fallback images...');
      // Fallback for basic image processing
      const images = req.files.map((file, index) => ({
        original: `/uploads/products/${file.filename}`,
        thumb: `/uploads/products/${file.filename}`,
        small: `/uploads/products/${file.filename}`,
        medium: `/uploads/products/${file.filename}`,
        large: `/uploads/products/${file.filename}`,
        alt: req.body.name,
        isPrimary: index === 0
      }));
      product.images = images;
      await product.save();
      console.log('Product updated with fallback images successfully.');
    }

    console.log('--- Create Product End ---');
    req.flash('success', 'Product created successfully');
    res.redirect('/admin/products');
  } catch (error) {
    console.error('--- Create Product Error ---', error);
    req.flash('error', 'Error creating product');
    res.redirect('/admin/products/add');
  }
});

// Edit product page
router.get('/products/:id/edit', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('category');
    if (!product) {
      req.flash('error', 'Product not found');
      return res.redirect('/admin/products');
    }

    const categories = await Category.find({ isActive: true }).sort('name');

    res.render('admin/products/edit', {
      pageTitle: 'Edit Product',
      product,
      categories
    });
  } catch (error) {
    console.error('Edit product page error:', error);
    req.flash('error', 'Error loading product');
    res.redirect('/admin/products');
  }
});

// Update product
router.post('/products/:id', uploadProductImages, updateProductValidation, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      req.flash('error', 'Product not found');
      return res.redirect('/admin/products');
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const categories = await Category.find({ isActive: true }).sort('name');
      return res.render('admin/products/edit', {
        pageTitle: 'Edit Product',
        product,
        categories,
        errors: errors.array(),
        formData: req.body
      });
    }

    // Check if SKU already exists (excluding current product)
    if (req.body.sku !== product.sku) {
      const existingProduct = await Product.findOne({ 
        sku: req.body.sku,
        _id: { $ne: req.params.id }
      });
      if (existingProduct) {
        const categories = await Category.find({ isActive: true }).sort('name');
        return res.render('admin/products/edit', {
          pageTitle: 'Edit Product',
          product,
          categories,
          errors: [{ msg: 'SKU already exists' }],
          formData: req.body
        });
      }
    }

    // Update product fields
    product.name = req.body.name;
    product.description = req.body.description;
    product.shortDescription = req.body.shortDescription;
    product.price = parseFloat(req.body.price);
    product.comparePrice = req.body.comparePrice ? parseFloat(req.body.comparePrice) : undefined;
    product.costPrice = req.body.costPrice ? parseFloat(req.body.costPrice) : undefined;
    product.sku = req.body.sku;
    product.category = req.body.category;
    product.inventory.quantity = parseInt(req.body.quantity) || 0;
    product.inventory.trackQuantity = req.body.trackQuantity === 'on';
    product.inventory.allowBackorder = req.body.allowBackorder === 'on';
    product.inventory.lowStockThreshold = parseInt(req.body.lowStockThreshold) || 5;
    product.tags = req.body.tags ? req.body.tags.split(',').map(tag => tag.trim()).filter(tag => tag) : [];
    product.isFeatured = req.body.isFeatured === 'on';
    product.isActive = req.body.isActive !== 'off';
    product.metaTitle = req.body.metaTitle;
    product.metaDescription = req.body.metaDescription;

    console.log('Before image update:', product.images);

    // Handle new image uploads with proper processing
    if (req.validFiles && req.validFiles.length > 0) {
      try {
        const { processProductImages } = require('../../middleware/upload');
        const processedImages = await processProductImages(req.validFiles, product._id.toString());
        
        const newImages = processedImages.map((img, index) => ({
          original: img.original,
          thumb: img.thumb,
          small: img.small,
          medium: img.medium,
          large: img.large,
          alt: req.body.name,
          isPrimary: false
        }));
        
        if (req.body.replaceImages === 'on') {
          product.images = newImages;
          if (newImages.length > 0) newImages[0].isPrimary = true;
        } else {
          product.images.push(...newImages);
        }
      } catch (imageError) {
        console.error('Error processing images:', imageError);
        req.flash('warning', 'Product updated but image processing failed');
      }
    } else if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file, index) => ({
        original: `/uploads/products/${file.filename}`,
        thumb: `/uploads/products/${file.filename}`,
        small: `/uploads/products/${file.filename}`,
        medium: `/uploads/products/${file.filename}`,
        large: `/uploads/products/${file.filename}`,
        alt: req.body.name,
        isPrimary: false
      }));
      
      if (req.body.replaceImages === 'on') {
        product.images = newImages;
        if (newImages.length > 0) newImages[0].isPrimary = true;
      } else {
        product.images.push(...newImages);
      }
    }

    console.log('After image update:', product.images);

    await product.save();

    req.flash('success', 'Product updated successfully');
    res.redirect('/admin/products');
  } catch (error) {
    console.error('Update product error:', error);
    req.flash('error', 'Error updating product');
    res.redirect(`/admin/products/${req.params.id}/edit`);
  }
});

// Delete product
router.post('/products/:id/delete', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      req.flash('error', 'Product not found');
      return res.redirect('/admin/products');
    }

    await Product.findByIdAndDelete(req.params.id);
    req.flash('success', 'Product deleted successfully');
    res.redirect('/admin/products');
  } catch (error) {
    console.error('Delete product error:', error);
    req.flash('error', 'Error deleting product');
    res.redirect('/admin/products');
  }
});

// ENHANCED ADMIN API ENDPOINTS FOR INTERACTIVE FEATURES

// Delete product (API endpoint)
router.delete('/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product API error:', error);
    res.status(500).json({ success: false, message: 'Error deleting product' });
  }
});

// Quick edit product
router.post('/products/:id/quick-edit', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const { name, price, stock, isActive } = req.body;
    
    // Update the fields
    if (name) product.name = name;
    if (price !== undefined) product.price = parseFloat(price);
    if (stock !== undefined && product.inventory.trackQuantity) {
      product.inventory.quantity = parseInt(stock);
    }
    if (isActive !== undefined) product.isActive = isActive;

    await product.save();
    res.json({ success: true, message: 'Product updated successfully' });
  } catch (error) {
    console.error('Quick edit product error:', error);
    res.status(500).json({ success: false, message: 'Error updating product' });
  }
});

// Toggle product status
router.post('/products/:id/toggle-status', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    product.isActive = req.body.isActive;
    await product.save();
    
    res.json({ 
      success: true, 
      message: `Product ${product.isActive ? 'activated' : 'deactivated'} successfully`,
      isActive: product.isActive
    });
  } catch (error) {
    console.error('Toggle product status error:', error);
    res.status(500).json({ success: false, message: 'Error updating product status' });
  }
});

// Update stock
router.post('/products/:id/update-stock', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const { quantity, reason } = req.body;
    const oldQuantity = product.inventory.quantity;
    
    product.inventory.quantity = parseInt(quantity);
    
    // You could log stock changes here if needed
    console.log(`Stock update for ${product.name}: ${oldQuantity} -> ${quantity} (Reason: ${reason})`);
    
    await product.save();
    
    res.json({ 
      success: true, 
      message: 'Stock updated successfully',
      oldQuantity,
      newQuantity: quantity
    });
  } catch (error) {
    console.error('Update stock error:', error);
    res.status(500).json({ success: false, message: 'Error updating stock' });
  }
});

// Bulk actions
router.post('/products/bulk/:action', async (req, res) => {
  try {
    const { action } = req.params;
    const { productIds } = req.body;
    
    if (!productIds || !Array.isArray(productIds) || productIds.length === 0) {
      return res.status(400).json({ success: false, message: 'No products selected' });
    }

    let updateData = {};
    let message = '';

    switch (action) {
      case 'activate':
        updateData = { isActive: true };
        message = `${productIds.length} products activated successfully`;
        break;
      case 'deactivate':
        updateData = { isActive: false };
        message = `${productIds.length} products deactivated successfully`;
        break;
      case 'delete':
        await Product.deleteMany({ _id: { $in: productIds } });
        return res.json({ 
          success: true, 
          message: `${productIds.length} products deleted successfully` 
        });
      default:
        return res.status(400).json({ success: false, message: 'Invalid bulk action' });
    }

    if (Object.keys(updateData).length > 0) {
      const result = await Product.updateMany(
        { _id: { $in: productIds } },
        { $set: updateData }
      );
      
      res.json({ 
        success: true, 
        message,
        modifiedCount: result.modifiedCount
      });
    }
  } catch (error) {
    console.error('Bulk action error:', error);
    res.status(500).json({ success: false, message: 'Error performing bulk action' });
  }
});

// CATEGORIES MANAGEMENT

// Categories list page
router.get('/categories', async (req, res) => {
  try {
    const categories = await Category.find()
      .populate('parent', 'name')
      .sort('sortOrder name');

    // Get product counts for each category
    const categoriesWithCounts = await Promise.all(
      categories.map(async (category) => {
        const productCount = await Product.countDocuments({ 
          category: category._id,
          isActive: true 
        });
        
        // Check if category has children
        const hasChildren = await Category.countDocuments({ parent: category._id }) > 0;
        
        return {
          ...category.toObject(),
          productCount,
          hasChildren
        };
      })
    );

    // Calculate statistics
    const parentCategoriesCount = categories.filter(cat => !cat.parent).length;
    const totalProductsInCategories = await Product.countDocuments({ 
      category: { $exists: true, $ne: null },
      isActive: true 
    });

    res.render('admin/categories/list', {
      pageTitle: 'Category Management',
      categories: categoriesWithCounts,
      parentCategoriesCount,
      totalProductsInCategories
    });
  } catch (error) {
    console.error('Categories list error:', error);
    req.flash('error', 'Error loading categories');
    res.redirect('/admin');
  }
});

// Add category page
router.get('/categories/add', async (req, res) => {
  try {
    const parentCategories = await Category.find({ parent: null, isActive: true }).sort('name');
    res.render('admin/categories/add', {
      pageTitle: 'Add Category',
      parentCategories
    });
  } catch (error) {
    console.error('Add category page error:', error);
    req.flash('error', 'Error loading add category page');
    res.redirect('/admin/categories');
  }
});

// Category validation rules
const categoryValidation = [
  body('name').trim().notEmpty().withMessage('Category name is required'),
  body('description').optional().trim()
];

// Create category
router.post('/categories', uploadCategoryImage, categoryValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const parentCategories = await Category.find({ parent: null, isActive: true }).sort('name');
      return res.render('admin/categories/add', {
        pageTitle: 'Add Category',
        parentCategories,
        errors: errors.array(),
        formData: req.body
      });
    }

    const categoryData = {
      name: req.body.name,
      description: req.body.description,
      parent: req.body.parent || null,
      sortOrder: parseInt(req.body.sortOrder) || 0,
      isActive: req.body.isActive !== 'off',
      isFeatured: req.body.isFeatured === 'on',
      metaTitle: req.body.metaTitle,
      metaDescription: req.body.metaDescription
    };

    const category = new Category(categoryData);
    await category.save();

    // Handle image upload with proper processing
    if (req.validFile) {
      try {
        const { processCategoryImage } = require('../../middleware/upload');
const processedImage = await processCategoryImage(req.validFile, category._id.toString());
        category.image = processedImage;
      } catch (imageError) {
        console.error('Error processing image:', imageError);
        req.flash('warning', 'Category created but image upload failed');
      }
    } else if (req.file) {
      // Fallback for basic image upload
      category.image = { original: `/uploads/categories/${req.file.filename}` };
    }

    req.flash('success', 'Category created successfully');
    res.redirect('/admin/categories');
  } catch (error) {
    console.error('Create category error:', error);
    req.flash('error', 'Error creating category');
    res.redirect('/admin/categories/add');
  }
});

// Edit category page
router.get('/categories/:id/edit', async (req, res) => {
  try {
    const category = await Category.findById(req.params.id).populate('parent');
    if (!category) {
      req.flash('error', 'Category not found');
      return res.redirect('/admin/categories');
    }

    const parentCategories = await Category.find({ 
      parent: null, 
      isActive: true,
      _id: { $ne: req.params.id } // Exclude current category
    }).sort('name');

    res.render('admin/categories/edit', {
      pageTitle: 'Edit Category',
      category,
      parentCategories
    });
  } catch (error) {
    console.error('Edit category page error:', error);
    req.flash('error', 'Error loading category');
    res.redirect('/admin/categories');
  }
});

// Update category
router.post('/categories/:id', uploadCategoryImage, categoryValidation, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      req.flash('error', 'Category not found');
      return res.redirect('/admin/categories');
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const parentCategories = await Category.find({ 
        parent: null, 
        isActive: true,
        _id: { $ne: req.params.id }
      }).sort('name');
      return res.render('admin/categories/edit', {
        pageTitle: 'Edit Category',
        category,
        parentCategories,
        errors: errors.array(),
        formData: req.body
      });
    }

    // Update category fields
    category.name = req.body.name;
    category.description = req.body.description;
    category.parent = req.body.parent || null;
    category.sortOrder = parseInt(req.body.sortOrder) || 0;
    category.isActive = req.body.isActive !== 'off';
    category.isFeatured = req.body.isFeatured === 'on';
    category.metaTitle = req.body.metaTitle;
    category.metaDescription = req.body.metaDescription;

    // Handle image upload with proper processing
    if (req.validFile) {
      try {
        const { processCategoryImage } = require('../../middleware/upload');
        const path = require('path');
        const fs = require('fs');
        
        // Delete old image files if exists (since image is stored as string, check if it's a file path)
        if (category.image && category.image.startsWith('/uploads/')) {
          const filePath = path.join(__dirname, '..', '..', 'public', category.image);
          fs.unlink(filePath, (err) => {
            if (err && err.code !== 'ENOENT') console.error('Error deleting old image:', err);
          });
        }
        
        const processedImage = await processCategoryImage(req.validFile, category._id.toString());
        // Save the primary image URL as string (Category model expects string)
        category.image = processedImage.medium || processedImage.original || processedImage.url;
      } catch (imageError) {
        console.error('Error processing image:', imageError);
        req.flash('warning', 'Category updated but image upload failed');
      }
    } else if (req.file) {
      // Fallback for basic image upload
      category.image = `/uploads/categories/${req.file.filename}`;
    }

    await category.save();

    req.flash('success', 'Category updated successfully');
    res.redirect('/admin/categories');
  } catch (error) {
    console.error('Update category error:', error);
    req.flash('error', 'Error updating category');
    res.redirect(`/admin/categories/${req.params.id}/edit`);
  }
});

// Delete category
router.post('/categories/:id/delete', async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      req.flash('error', 'Category not found');
      return res.redirect('/admin/categories');
    }

    // Check if category has products
    const productCount = await Product.countDocuments({ category: req.params.id });
    if (productCount > 0) {
      req.flash('error', `Cannot delete category. It has ${productCount} products.`);
      return res.redirect('/admin/categories');
    }

    await Category.findByIdAndDelete(req.params.id);
    req.flash('success', 'Category deleted successfully');
    res.redirect('/admin/categories');
  } catch (error) {
    console.error('Delete category error:', error);
    req.flash('error', 'Error deleting category');
    res.redirect('/admin/categories');
  }
});

// ORDERS MANAGEMENT

// Orders list page
router.get('/orders', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 20;
    const skip = (page - 1) * limit;

    const status = req.query.status || '';
    const search = req.query.search || '';

    // Build query
    const query = {};
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { orderNumber: { $regex: search, $options: 'i' } },
        { 'shippingAddress.firstName': { $regex: search, $options: 'i' } },
        { 'shippingAddress.lastName': { $regex: search, $options: 'i' } }
      ];
    }

    const orders = await Order.find(query)
      .populate('userId', 'firstName lastName email')
      .populate('items.productId', 'name images')
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip);

    const total = await Order.countDocuments(query);
    const totalPages = Math.ceil(total / limit);

    res.render('admin/orders/list', {
      pageTitle: 'Manage Orders',
      orders,
      pagination: {
        current: page,
        total: totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
        next: page + 1,
        prev: page - 1
      },
      status,
      search
    });
  } catch (error) {
    console.error('Orders list error:', error);
    req.flash('error', 'Error loading orders');
    res.redirect('/admin');
  }
});

// Order detail page
router.get('/orders/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('userId', 'firstName lastName email')
      .populate('items.productId', 'name images price');

    if (!order) {
      req.flash('error', 'Order not found');
      return res.redirect('/admin/orders');
    }

    res.render('admin/orders/detail', {
      pageTitle: `Order #${order.orderNumber}`,
      order
    });
  } catch (error) {
    console.error('Order detail error:', error);
    req.flash('error', 'Error loading order');
    res.redirect('/admin/orders');
  }
});

// Update order status
router.post('/orders/:id/status', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      req.flash('error', 'Order not found');
      return res.redirect('/admin/orders');
    }

    order.status = req.body.status;
    if (req.body.notes) {
      order.notes = req.body.notes;
    }

    await order.save();

    req.flash('success', 'Order status updated successfully');
    res.redirect(`/admin/orders/${req.params.id}`);
  } catch (error) {
    console.error('Update order status error:', error);
    req.flash('error', 'Error updating order status');
    res.redirect(`/admin/orders/${req.params.id}`);
  }
});

module.exports = router;
