const express = require('express');
const router = express.Router();
const Product = require('../../models/Product');
const Category = require('../../models/Category');

// Products listing page
router.get('/', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 12;
        const skip = (page - 1) * limit;

        // Build query filters
        const filters = { isActive: true };
        
        // Search filter
        if (req.query.search) {
            filters.$text = { $search: req.query.search };
        }
        
        // Category filter
        if (req.query.category) {
            const category = await Category.findOne({ slug: req.query.category, isActive: true });
            if (category) {
                filters.category = category._id;
            }
        }
        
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
        
        // Featured filter
        if (req.query.featured === 'true') {
            filters.isFeatured = true;
        }
        
        // Sale filter
        if (req.query.sale === 'true') {
            filters.comparePrice = { $exists: true, $gt: 0 };
        }
        
        // In stock filter
        if (req.query.inStock === 'true') {
            filters['inventory.quantity'] = { $gt: 0 };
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
            case 'rating':
                sortBy = { averageRating: -1 };
                break;
            case 'newest':
                sortBy = { createdAt: -1 };
                break;
            default:
                sortBy = { createdAt: -1 };
        }
        
        // Execute queries
        const [products, totalCount, categories] = await Promise.all([
            Product.find(filters)
                .populate('category', 'name slug')
                .sort(sortBy)
                .skip(skip)
                .limit(limit),
            Product.countDocuments(filters),
            Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 })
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
            
            // Set effective price
            product.effectivePrice = product.price;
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
        const breadcrumbs = [{ name: 'Home', url: '/' }];
        
        if (req.query.category) {
            const category = await Category.findOne({ slug: req.query.category });
            if (category) {
                breadcrumbs.push({ name: category.name, url: `/products?category=${category.slug}` });
            }
        } else {
            breadcrumbs.push({ name: 'Products' });
        }
        
        // Current filters for display
        const activeFilters = {
            search: req.query.search || '',
            category: req.query.category || '',
            minPrice: req.query.minPrice || '',
            maxPrice: req.query.maxPrice || '',
            sort: req.query.sort || '',
            featured: req.query.featured === 'true',
            sale: req.query.sale === 'true',
            inStock: req.query.inStock === 'true'
        };
        
        res.render('products/index', {
            title: req.query.search ? `Search: ${req.query.search}` : 'Products',
            isProducts: true,
            products,
            categories,
            pagination,
            breadcrumbs,
            activeFilters,
            totalCount,
            currentQuery: req.query,
            additionalCSS: ['products']
        });
        
    } catch (error) {
        console.error('Products page error:', error);
        req.flash('error', 'Unable to load products. Please try again.');
        res.status(500).render('error', {
            title: 'Error',
            message: 'Unable to load products. Please try again later.'
        });
    }
});

// Product detail page
router.get('/:id', async (req, res) => {
    try {
        const product = await Product.findById(req.params.id)
            .populate('category', 'name slug');
        
        if (!product || !product.isActive) {
            req.flash('error', 'Product not found.');
            return res.status(404).render('error', {
                title: 'Product Not Found',
                message: 'The product you are looking for does not exist or is no longer available.'
            });
        }
        
        // Add calculated fields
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
        product.stockStatus = product.stock > 10 ? 'In Stock' : 
                             product.stock > 0 ? `Only ${product.stock} left` : 'Out of Stock';
        
        // Get related products
        const relatedProducts = await Product.find({
            category: product.category._id,
            _id: { $ne: product._id },
            isActive: true
        })
        .populate('category', 'name slug')
        .limit(4)
        .sort({ createdAt: -1 });
        
        // Add calculated fields to related products
        relatedProducts.forEach(relatedProduct => {
            if (relatedProduct.comparePrice && relatedProduct.comparePrice > relatedProduct.price) {
                relatedProduct.discountPercent = Math.round(((relatedProduct.comparePrice - relatedProduct.price) / relatedProduct.comparePrice) * 100);
                relatedProduct.isOnSale = true;
            } else {
                relatedProduct.discountPercent = 0;
                relatedProduct.isOnSale = false;
            }
            relatedProduct.stock = relatedProduct.inventory ? relatedProduct.inventory.quantity : 0;
            relatedProduct.effectivePrice = relatedProduct.price;
        });
        
        // Breadcrumbs
        const breadcrumbs = [
            { name: 'Home', url: '/' },
            { name: 'Products', url: '/products' }
        ];
        
        if (product.category) {
            breadcrumbs.push({ 
                name: product.category.name, 
                url: `/products?category=${product.category.slug}` 
            });
        }
        
        breadcrumbs.push({ name: product.name });
        
        // Recent views (stored in session)
        if (!req.session.recentViews) {
            req.session.recentViews = [];
        }
        
        // Add current product to recent views (avoid duplicates)
        req.session.recentViews = req.session.recentViews.filter(id => id !== product._id.toString());
        req.session.recentViews.unshift(product._id.toString());
        
        // Keep only last 5 views
        req.session.recentViews = req.session.recentViews.slice(0, 5);
        
        res.render('products/detail', {
            title: product.name,
            product,
            relatedProducts,
            breadcrumbs,
            additionalCSS: ['product-detail'],
            additionalJS: ['product-detail']
        });
        
    } catch (error) {
        console.error('Product detail error:', error);
        
        if (error.name === 'CastError') {
            req.flash('error', 'Invalid product ID.');
            return res.status(400).render('error', {
                title: 'Invalid Product',
                message: 'The product ID provided is not valid.'
            });
        }
        
        req.flash('error', 'Unable to load product details.');
        res.status(500).render('error', {
            title: 'Error',
            message: 'Unable to load product details. Please try again later.'
        });
    }
});

// Categories page
router.get('/category/:slug', async (req, res) => {
    try {
        const category = await Category.findOne({ 
            slug: req.params.slug, 
            isActive: true 
        });
        
        if (!category) {
            req.flash('error', 'Category not found.');
            return res.status(404).render('error', {
                title: 'Category Not Found',
                message: 'The category you are looking for does not exist.'
            });
        }
        
        // Redirect to products page with category filter
        res.redirect(`/products?category=${category.slug}`);
        
    } catch (error) {
        console.error('Category redirect error:', error);
        req.flash('error', 'Unable to load category.');
        res.redirect('/products');
    }
});

module.exports = router;
