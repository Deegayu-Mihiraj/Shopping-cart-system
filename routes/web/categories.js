const express = require('express');
const router = express.Router();
const Category = require('../../models/Category');
const Product = require('../../models/Product');

// Categories listing page for normal users
router.get('/', async (req, res) => {
    try {
        // Get all active categories with product counts
        const categories = await Category.find({ isActive: true })
            .populate('parent', 'name slug')
            .sort({ sortOrder: 1, name: 1 });

        // Get product counts for each category
        const categoriesWithCounts = await Promise.all(
            categories.map(async (category) => {
                const productCount = await Product.countDocuments({ 
                    category: category._id,
                    isActive: true 
                });
                
                return {
                    ...category.toObject(),
                    productCount
                };
            })
        );

        // Separate parent and child categories
        const parentCategories = categoriesWithCounts.filter(cat => !cat.parent);
        const childCategories = categoriesWithCounts.filter(cat => cat.parent);

        // Group child categories by parent
        const categoryTree = parentCategories.map(parent => ({
            ...parent,
            children: childCategories.filter(child => 
                child.parent._id.toString() === parent._id.toString()
            )
        }));

        // Get some stats
        const stats = {
            totalCategories: categories.length,
            parentCategoriesCount: parentCategories.length,
            totalProducts: await Product.countDocuments({ isActive: true })
        };

        // Breadcrumbs
        const breadcrumbs = [
            { name: 'Home', url: '/' },
            { name: 'Categories' }
        ];

        res.render('categories/index', {
            title: 'Shop by Categories',
            isCategories: true,
            categories: categoriesWithCounts,
            categoryTree,
            parentCategories,
            stats,
            breadcrumbs,
            additionalCSS: ['categories']
        });
        
    } catch (error) {
        console.error('Categories page error:', error);
        req.flash('error', 'Unable to load categories. Please try again.');
        res.status(500).render('error', {
            title: 'Error',
            message: 'Unable to load categories. Please try again later.'
        });
    }
});

// Individual category page - shows products in that category
router.get('/:slug', async (req, res) => {
    try {
        const { slug } = req.params;
        
        // Find the category by slug
        const category = await Category.findOne({ 
            slug: slug, 
            isActive: true 
        }).populate('parent', 'name slug');

        if (!category) {
            req.flash('error', 'Category not found.');
            return res.status(404).render('error', {
                title: 'Category Not Found',
                message: 'The category you are looking for does not exist.'
            });
        }

        // Get pagination parameters
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 12;
        const skip = (page - 1) * limit;

        // Build query filters
        const filters = { 
            category: category._id,
            isActive: true 
        };

        // Price range filter
        if (req.query.minPrice || req.query.maxPrice) {
            filters.price = {};
            if (req.query.minPrice) {
                filters.price.$gte = parseFloat(req.query.minPrice);
            }
            if (req.query.maxPrice) {
                filters.price.$lte = parseFloat(req.query.maxPrice);
            }
        }

        // Sort options
        let sortBy = {};
        switch (req.query.sort) {
            case 'price-low':
                sortBy = { price: 1 };
                break;
            case 'price-high':
                sortBy = { price: -1 };
                break;
            case 'name':
                sortBy = { name: 1 };
                break;
            case 'newest':
                sortBy = { createdAt: -1 };
                break;
            default:
                sortBy = { createdAt: -1 };
        }

        // Execute queries
        const [products, totalCount] = await Promise.all([
            Product.find(filters)
                .populate('category', 'name slug')
                .sort(sortBy)
                .skip(skip)
                .limit(limit),
            Product.countDocuments(filters)
        ]);

        // Add calculated fields to products
        products.forEach(product => {
            // Calculate discount percentage
            if (product.comparePrice && product.comparePrice > product.price) {
                product.discountPercent = Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100);
                product.isOnSale = true;
            } else {
                product.discountPercent = 0;
                product.isOnSale = false;
            }
            
            // Set stock from inventory
            product.stock = product.inventory ? product.inventory.quantity : 0;
            product.effectivePrice = product.price;
            product.isInStock = product.stock > 0;
        });

        // Pagination info
        const totalPages = Math.ceil(totalCount / limit);
        const pagination = {
            current: page,
            total: totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1,
            next: page < totalPages ? page + 1 : null,
            prev: page > 1 ? page - 1 : null,
            pages: Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const start = Math.max(1, page - 2);
                return start + i;
            }).filter(p => p <= totalPages)
        };

        // Breadcrumbs
        const breadcrumbs = [
            { name: 'Home', url: '/' },
            { name: 'Categories', url: '/categories' }
        ];

        // Add parent category to breadcrumbs if exists
        if (category.parent) {
            breadcrumbs.push({ 
                name: category.parent.name, 
                url: `/categories/${category.parent.slug}` 
            });
        }

        breadcrumbs.push({ name: category.name });

        // Get child categories if this is a parent category
        const childCategories = await Category.find({ 
            parent: category._id,
            isActive: true 
        }).sort({ sortOrder: 1, name: 1 });

        // Current filters for display
        const activeFilters = {
            minPrice: req.query.minPrice || '',
            maxPrice: req.query.maxPrice || '',
            sort: req.query.sort || ''
        };

        res.render('categories/detail', {
            title: category.name,
            isCategories: true,
            category,
            products,
            childCategories,
            pagination,
            breadcrumbs,
            activeFilters,
            totalCount,
            currentQuery: req.query,
            additionalCSS: ['categories', 'products']
        });
        
    } catch (error) {
        console.error('Category detail page error:', error);
        req.flash('error', 'Unable to load category. Please try again.');
        res.status(500).render('error', {
            title: 'Error',
            message: 'Unable to load category. Please try again later.'
        });
    }
});

module.exports = router;
