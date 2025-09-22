const express = require('express');
const path = require('path');
const fs = require('fs');
const { body, validationResult } = require('express-validator');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { 
  uploadCategoryImage, 
  processCategoryImage,
  uploadErrorHandler,
  validateImageDimensions
} = require('../middleware/upload');
const Category = require('../models/Category');

const router = express.Router();

// Validation rules
const createCategoryValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Category name must be between 2 and 50 characters'),
  
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  
  body('sortOrder')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Sort order must be a non-negative integer'),
  
  body('metaTitle')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Meta title cannot exceed 60 characters'),
  
  body('metaDescription')
    .optional()
    .trim()
    .isLength({ max: 160 })
    .withMessage('Meta description cannot exceed 160 characters'),
  
  body('parent')
    .optional()
    .isMongoId()
    .withMessage('Invalid parent category ID')
];

const updateCategoryValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Category name must be between 2 and 50 characters'),
  
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  
  body('sortOrder')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Sort order must be a non-negative integer'),
  
  body('metaTitle')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Meta title cannot exceed 60 characters'),
  
  body('metaDescription')
    .optional()
    .trim()
    .isLength({ max: 160 })
    .withMessage('Meta description cannot exceed 160 characters'),
  
  body('parent')
    .optional()
    .isMongoId()
    .withMessage('Invalid parent category ID')
];

// Get all categories
router.get('/', async (req, res) => {
  try {
    const { includeInactive = 'false', withProductCount = 'false' } = req.query;
    
    let categories;
    
    if (withProductCount === 'true') {
      categories = await Category.getCategoriesWithProductCount();
    } else {
      const query = includeInactive === 'true' ? {} : { isActive: true };
      categories = await Category.find(query)
        .populate('parent', 'name slug')
        .sort({ sortOrder: 1, name: 1 });
    }

    res.json({
      status: 'success',
      data: {
        categories
      }
    });

  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch categories'
    });
  }
});

// Get active categories (public endpoint)
router.get('/active', async (req, res) => {
  try {
    const categories = await Category.getActiveCategories();

    res.json({
      status: 'success',
      data: {
        categories
      }
    });

  } catch (error) {
    console.error('Get active categories error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch categories'
    });
  }
});

// Get single category by ID or slug
router.get('/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;
    
    // Try to find by ID first, then by slug
    let category;
    if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
      category = await Category.findById(identifier)
        .populate('parent', 'name slug')
        .populate({
          path: 'products',
          match: { isActive: true },
          select: 'name slug price images rating'
        });
    } else {
      category = await Category.findOne({ slug: identifier, isActive: true })
        .populate('parent', 'name slug')
        .populate({
          path: 'products',
          match: { isActive: true },
          select: 'name slug price images rating'
        });
    }

    if (!category) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found'
      });
    }

    // Check if category is active (for non-admin users)
    if (!category.isActive && (!req.user || req.user.role !== 'admin')) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        category
      }
    });

  } catch (error) {
    console.error('Get category error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch category'
    });
  }
});

// Create new category (Admin only)
router.post('/', requireAuth, requireAdmin, uploadCategoryImage, createCategoryValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    // Check if category name already exists
    const existingCategory = await Category.findOne({ 
      name: { $regex: new RegExp(`^${req.body.name}$`, 'i') }
    });
    
    if (existingCategory) {
      return res.status(400).json({
        status: 'error',
        message: 'Category with this name already exists'
      });
    }

    // Verify parent category if provided
    if (req.body.parent) {
      const parentCategory = await Category.findById(req.body.parent);
      if (!parentCategory) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid parent category'
        });
      }
    }

    // Create category data
    const categoryData = {
      name: req.body.name,
      description: req.body.description,
      sortOrder: req.body.sortOrder ? parseInt(req.body.sortOrder) : 0,
      metaTitle: req.body.metaTitle,
      metaDescription: req.body.metaDescription,
      parent: req.body.parent || null,
      isActive: req.body.isActive !== 'false'
    };

    const category = new Category(categoryData);
    await category.save();

    // Process uploaded image with the category ID
    if (req.validFile) {
      try {
        const processedImage = await processCategoryImage(req.validFile, category._id.toString());
        category.image = processedImage;
        await category.save();
      } catch (imageError) {
        console.error('Error processing image:', imageError);
        // Don't fail the category creation, just log the error
      }
    }

    // Populate parent for response
    await category.populate('parent', 'name slug');

    res.status(201).json({
      status: 'success',
      data: {
        category
      }
    });

  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create category'
    });
  }
});

// Update category (Admin only)
router.patch('/:id', requireAuth, requireAdmin, uploadCategoryImage, updateCategoryValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found'
      });
    }

    // Check if category name already exists (excluding current category)
    if (req.body.name) {
      const existingCategory = await Category.findOne({ 
        name: { $regex: new RegExp(`^${req.body.name}$`, 'i') },
        _id: { $ne: req.params.id }
      });
      
      if (existingCategory) {
        return res.status(400).json({
          status: 'error',
          message: 'Category with this name already exists'
        });
      }
    }

    // Verify parent category if provided (and prevent self-parenting)
    if (req.body.parent) {
      if (req.body.parent === req.params.id) {
        return res.status(400).json({
          status: 'error',
          message: 'Category cannot be its own parent'
        });
      }

      const parentCategory = await Category.findById(req.body.parent);
      if (!parentCategory) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid parent category'
        });
      }
    }

    // Handle image update
    if (req.validFile) {
      try {
        // Delete old image files (all sizes) if exists
        if (category.image) {
          const imageSizes = ['original', 'thumb', 'small', 'medium', 'large'];
          imageSizes.forEach(size => {
            if (category.image[size]) {
              const filePath = path.join(__dirname, '..', 'public', category.image[size]);
              fs.unlink(filePath, (err) => {
                if (err && err.code !== 'ENOENT') console.error('Error deleting old image:', err);
              });
            }
          });
        }
        
        const processedImage = await processCategoryImage(req.validFile, category._id.toString());
        category.image = processedImage;
      } catch (imageError) {
        console.error('Error processing image:', imageError);
        // Don't fail the update, just log the error
      }
    }

    // Update other fields
    const allowedFields = [
      'name', 'description', 'sortOrder', 'metaTitle', 'metaDescription', 
      'parent', 'isActive'
    ];

    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'sortOrder') {
          category[field] = parseInt(req.body[field]);
        } else if (field === 'isActive') {
          category[field] = req.body[field] !== 'false';
        } else if (field === 'parent') {
          category[field] = req.body[field] || null;
        } else {
          category[field] = req.body[field];
        }
      }
    });

    await category.save();

    // Populate parent for response
    await category.populate('parent', 'name slug');

    res.json({
      status: 'success',
      data: {
        category
      }
    });

  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update category'
    });
  }
});

// Delete category (Admin only)
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found'
      });
    }

    // Check if category has products
    const Product = require('../models/Product');
    const productCount = await Product.countDocuments({ 
      category: req.params.id, 
      isActive: true 
    });
    
    if (productCount > 0) {
      return res.status(400).json({
        status: 'error',
        message: `Cannot delete category with ${productCount} active products. Please move or delete the products first.`
      });
    }

    // Check if category has child categories
    const childCount = await Category.countDocuments({ 
      parent: req.params.id,
      isActive: true 
    });
    
    if (childCount > 0) {
      return res.status(400).json({
        status: 'error',
        message: `Cannot delete category with ${childCount} child categories. Please move or delete the child categories first.`
      });
    }

    // Delete category image files (all sizes) if exists
    if (category.image) {
      const imageSizes = ['original', 'thumb', 'small', 'medium', 'large'];
      imageSizes.forEach(size => {
        if (category.image[size]) {
          const filePath = path.join(__dirname, '..', 'public', category.image[size]);
          fs.unlink(filePath, (err) => {
            if (err && err.code !== 'ENOENT') console.error('Error deleting image:', err);
          });
        }
      });
    }

    await category.remove();

    res.json({
      status: 'success',
      message: 'Category deleted successfully'
    });

  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete category'
    });
  }
});

// Delete category image (Admin only)
router.delete('/:id/image', requireAuth, requireAdmin, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found'
      });
    }

    if (!category.image) {
      return res.status(400).json({
        status: 'error',
        message: 'Category has no image to delete'
      });
    }

    // Delete the image files (all sizes)
    const imageSizes = ['original', 'thumb', 'small', 'medium', 'large'];
    imageSizes.forEach(size => {
      if (category.image[size]) {
        const filePath = path.join(__dirname, '..', 'public', category.image[size]);
        fs.unlink(filePath, (err) => {
          if (err && err.code !== 'ENOENT') console.error('Error deleting image:', err);
        });
      }
    });

    // Remove image from category
    category.image = null;
    await category.save();

    res.json({
      status: 'success',
      message: 'Category image deleted successfully',
      data: {
        category
      }
    });

  } catch (error) {
    console.error('Delete category image error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete category image'
    });
  }
});

// Update category product count (Admin only)
router.patch('/:id/update-product-count', requireAuth, requireAdmin, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        status: 'error',
        message: 'Category not found'
      });
    }

    const productCount = await category.updateProductCount();

    res.json({
      status: 'success',
      message: 'Product count updated successfully',
      data: {
        category: {
          _id: category._id,
          name: category.name,
          productCount
        }
      }
    });

  } catch (error) {
    console.error('Update product count error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update product count'
    });
  }
});

// Bulk update category sort orders (Admin only)
router.patch('/bulk/sort-order', requireAuth, requireAdmin, [
  body('categories')
    .isArray({ min: 1 })
    .withMessage('Categories array is required'),
  
  body('categories.*.id')
    .isMongoId()
    .withMessage('Invalid category ID'),
  
  body('categories.*.sortOrder')
    .isInt({ min: 0 })
    .withMessage('Sort order must be a non-negative integer')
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

    const { categories } = req.body;
    const updatePromises = categories.map(({ id, sortOrder }) =>
      Category.findByIdAndUpdate(id, { sortOrder }, { new: true })
    );

    const updatedCategories = await Promise.all(updatePromises);

    res.json({
      status: 'success',
      message: 'Sort orders updated successfully',
      data: {
        categories: updatedCategories.filter(Boolean) // Remove null values
      }
    });

  } catch (error) {
    console.error('Bulk sort order update error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update sort orders'
    });
  }
});

module.exports = router;
