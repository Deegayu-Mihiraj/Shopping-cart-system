const express = require('express');
const path = require('path');
const fs = require('fs');
const { body, validationResult, query } = require('express-validator');
const { requireAuth, requireAdmin, isLoggedIn } = require('../middleware/auth');
const { 
  uploadProductImages, 
  processProductImages,
  uploadErrorHandler,
  validateImageDimensions
} = require('../middleware/upload');
const Product = require('../models/Product');
const Category = require('../models/Category');

const router = express.Router();

const { createProductValidation, updateProductValidation, searchValidation } = require('../middleware/validation');

// Get all products (with search, filter, pagination)
router.get('/', searchValidation, async (req, res) => {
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
      q,
      category,
      minPrice,
      maxPrice,
      inStock,
      featured,
      onSale,
      sort = 'name',
      page = 1,
      limit = 20
    } = req.query;

    const options = {
      category,
      minPrice: minPrice ? parseFloat(minPrice) : undefined,
      maxPrice: maxPrice ? parseFloat(maxPrice) : undefined,
      inStock: inStock === 'true',
      featured: featured ? featured === 'true' : undefined,
      onSale: onSale ? onSale === 'true' : undefined,
      sort,
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const products = await Product.searchProducts(q, options);
    
    // Get total count for pagination
    const totalProducts = await Product.countDocuments({
      isActive: true,
      ...(category && { category }),
      ...(q && { $text: { $search: q } })
    });

    const totalPages = Math.ceil(totalProducts / limit);

    res.json({
      status: 'success',
      data: {
        products,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalProducts,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch products'
    });
  }
});

// Get featured products
router.get('/featured', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const products = await Product.getFeaturedProducts(limit);

    res.json({
      status: 'success',
      data: {
        products
      }
    });

  } catch (error) {
    console.error('Get featured products error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch featured products'
    });
  }
});

// Get products on sale
router.get('/sale', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const products = await Product.getOnSaleProducts(limit);

    res.json({
      status: 'success',
      data: {
        products
      }
    });

  } catch (error) {
    console.error('Get sale products error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch products on sale'
    });
  }
});

// Get single product by ID or slug
router.get('/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;
    
    // Try to find by ID first, then by slug
    let product;
    if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(identifier).populate('category', 'name slug');
    } else {
      product = await Product.findOne({ slug: identifier, isActive: true }).populate('category', 'name slug');
    }

    if (!product) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }

    // Check if product is active (for non-admin users)
    if (!product.isActive && (!req.user || req.user.role !== 'admin')) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        product
      }
    });

  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch product'
    });
  }
});

// Create new product (Admin only)
router.post('/', requireAuth, requireAdmin, uploadProductImages, createProductValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    // Verify category exists
    const category = await Category.findById(req.body.category);
    if (!category) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid category'
      });
    }

    // Create product first to get ID
    const productData = {
      name: req.body.name,
      description: req.body.description,
      shortDescription: req.body.shortDescription,
      price: parseFloat(req.body.price),
      comparePrice: req.body.comparePrice ? parseFloat(req.body.comparePrice) : undefined,
      costPrice: req.body.costPrice ? parseFloat(req.body.costPrice) : undefined,
      category: req.body.category,
      images: [], // Will be populated after processing
      inventory: {
        trackQuantity: req.body['inventory.trackQuantity'] !== 'false',
        quantity: parseInt(req.body['inventory.quantity']) || 0,
        lowStockThreshold: parseInt(req.body['inventory.lowStockThreshold']) || 5,
        allowBackorder: req.body['inventory.allowBackorder'] === 'true'
      },
      isFeatured: req.body.isFeatured === 'true',
      isOnSale: req.body.isOnSale === 'true',
      tags: req.body.tags ? (Array.isArray(req.body.tags) ? req.body.tags : [req.body.tags]) : [],
      createdBy: req.user._id
    };

    // Add specifications if provided
    if (req.body.specifications) {
      const specs = JSON.parse(req.body.specifications);
      productData.specifications = specs;
    }

    const product = new Product(productData);
    await product.save();

    // Process uploaded images with the product ID
    if (req.validFiles && req.validFiles.length > 0) {
      try {
        const processedImages = await processProductImages(req.validFiles, product._id.toString());
        
        // Add alt text from form data
        processedImages.forEach((image, index) => {
          image.alt = req.body[`imageAlt${index}`] || product.name;
          image.isPrimary = index === 0; // First image is primary
        });
        
        product.images = processedImages;
        await product.save();
      } catch (imageError) {
        console.error('Error processing images:', imageError);
        // Don't fail the product creation, just log the error
      }
    }

    // Populate category for response
    await product.populate('category', 'name slug');

    res.status(201).json({
      status: 'success',
      data: {
        product
      }
    });

  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create product'
    });
  }
});

// Update product (Admin only)
router.patch('/:id', requireAuth, requireAdmin, uploadProductImages, updateProductValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }

    // Verify category if provided
    if (req.body.category) {
      const category = await Category.findById(req.body.category);
      if (!category) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid category'
        });
      }
    }

    // Handle image updates
    if (req.validFiles && req.validFiles.length > 0) {
      try {
        const processedImages = await processProductImages(req.validFiles, product._id.toString());
        
        // Add alt text from form data
        processedImages.forEach((image, index) => {
          image.alt = req.body[`imageAlt${index}`] || product.name;
          image.isPrimary = false;
        });

        // If replacing all images, delete old ones
        if (req.body.replaceImages === 'true') {
          // Delete old image files (all sizes)
          product.images.forEach(image => {
            // Delete all size variations
            const imageSizes = ['original', 'thumb', 'small', 'medium', 'large'];
            imageSizes.forEach(size => {
              if (image[size]) {
                const filePath = path.join(__dirname, '..', image[size]);
                fs.unlink(filePath, (err) => {
                  if (err && err.code !== 'ENOENT') console.error('Error deleting old image:', err);
                });
              }
            });
          });
          
          product.images = processedImages;
          // Set first new image as primary
          if (processedImages.length > 0) {
            product.images[0].isPrimary = true;
          }
        } else {
          // Add new images to existing ones
          product.images.push(...processedImages);
        }
      } catch (imageError) {
        console.error('Error processing images:', imageError);
        // Don't fail the update, just log the error
      }
    }

    // Update other fields
    const allowedFields = [
      'name', 'description', 'shortDescription', 'price', 'comparePrice', 'costPrice',
      'category', 'isFeatured', 'isOnSale', 'isActive', 'tags', 'metaTitle', 'metaDescription'
    ];

    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'tags') {
          product[field] = Array.isArray(req.body[field]) ? req.body[field] : [req.body[field]];
        } else if (['price', 'comparePrice', 'costPrice'].includes(field)) {
          product[field] = parseFloat(req.body[field]);
        } else if (['isFeatured', 'isOnSale', 'isActive'].includes(field)) {
          product[field] = req.body[field] === 'true';
        } else {
          product[field] = req.body[field];
        }
      }
    });

    // Update inventory fields
    if (req.body['inventory.trackQuantity'] !== undefined) {
      product.inventory.trackQuantity = req.body['inventory.trackQuantity'] !== 'false';
    }
    if (req.body['inventory.quantity'] !== undefined) {
      product.inventory.quantity = parseInt(req.body['inventory.quantity']);
    }
    if (req.body['inventory.lowStockThreshold'] !== undefined) {
      product.inventory.lowStockThreshold = parseInt(req.body['inventory.lowStockThreshold']);
    }
    if (req.body['inventory.allowBackorder'] !== undefined) {
      product.inventory.allowBackorder = req.body['inventory.allowBackorder'] === 'true';
    }

    // Update specifications if provided
    if (req.body.specifications) {
      try {
        const specs = JSON.parse(req.body.specifications);
        product.specifications = { ...product.specifications, ...specs };
      } catch (error) {
        console.error('Error parsing specifications:', error);
      }
    }

    product.updatedBy = req.user._id;
    await product.save();

    // Populate category for response
    await product.populate('category', 'name slug');

    res.json({
      status: 'success',
      data: {
        product
      }
    });

  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update product'
    });
  }
});

// Delete product (Admin only)
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }

    // Delete product images (all sizes)
    product.images.forEach(image => {
      const imageSizes = ['original', 'thumb', 'small', 'medium', 'large'];
      imageSizes.forEach(size => {
        if (image[size]) {
          const filePath = path.join(__dirname, '..', image[size]);
          fs.unlink(filePath, (err) => {
            if (err && err.code !== 'ENOENT') console.error('Error deleting image:', err);
          });
        }
      });
    });

    await product.remove();

    res.json({
      status: 'success',
      message: 'Product deleted successfully'
    });

  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete product'
    });
  }
});

// Delete product image (Admin only)
router.delete('/:id/images/:imageIndex', requireAuth, requireAdmin, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }

    const imageIndex = parseInt(req.params.imageIndex);
    if (imageIndex < 0 || imageIndex >= product.images.length) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid image index'
      });
    }

    // Delete the image files (all sizes)
    const image = product.images[imageIndex];
    const imageSizes = ['original', 'thumb', 'small', 'medium', 'large'];
    imageSizes.forEach(size => {
      if (image[size]) {
        const filePath = path.join(__dirname, '..', 'public', image[size]);
        fs.unlink(filePath, (err) => {
          if (err && err.code !== 'ENOENT') console.error('Error deleting image:', err);
        });
      }
    });

    // Remove from array
    product.images.splice(imageIndex, 1);

    // If deleted image was primary, make first image primary
    if (image.isPrimary && product.images.length > 0) {
      product.images[0].isPrimary = true;
    }

    await product.save();

    res.json({
      status: 'success',
      message: 'Image deleted successfully',
      data: {
        product
      }
    });

  } catch (error) {
    console.error('Delete image error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete image'
    });
  }
});

// Update stock (Admin only)
router.patch('/:id/stock', requireAuth, requireAdmin, [
  body('quantity')
    .isInt({ min: 0 })
    .withMessage('Quantity must be a non-negative integer'),
  
  body('operation')
    .optional()
    .isIn(['add', 'subtract', 'set'])
    .withMessage('Operation must be add, subtract, or set')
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

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }

    const { quantity, operation = 'set' } = req.body;

    if (operation === 'set') {
      product.inventory.quantity = quantity;
    } else {
      await product.updateStock(quantity, operation);
    }

    if (operation === 'set') {
      await product.save();
    }

    res.json({
      status: 'success',
      data: {
        product: {
          _id: product._id,
          name: product.name,
          inventory: product.inventory,
          stockStatus: product.stockStatus
        }
      }
    });

  } catch (error) {
    console.error('Update stock error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update stock'
    });
  }
});

module.exports = router;
