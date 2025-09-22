const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const handlebars = require('express-handlebars');
const flash = require('connect-flash');
require('dotenv').config();

// Import database connection
const connectDB = require('./config/database');

// Import authentication configuration
require('./config/passport');
const passport = require('passport');

// Import performance optimization configurations
const {
  configureServerPerformance,
  monitorMemoryUsage,
  monitorConnections,
  optimizeGarbageCollection,
  monitorProcessHealth
} = require('./config/performance');

// Import middleware
const { setUserLocals, isLoggedIn } = require('./middleware/auth');

// Import API routes
const apiAuthRoutes = require('./routes/auth');
const apiProductRoutes = require('./routes/products');
const apiCategoryRoutes = require('./routes/categories');
const apiCartRoutes = require('./routes/cart');
const apiOrderRoutes = require('./routes/orders');

// Import web routes
const webProductRoutes = require('./routes/web/products');
const webCategoriesRoutes = require('./routes/web/categories');
const webAuthRoutes = require('./routes/web/auth');
const webAdminRoutes = require('./routes/web/admin');
const webCartRoutes = require('./routes/web/cart');
const webCheckoutRoutes = require('./routes/web/checkout');
const webOrdersRoutes = require('./routes/web/orders');

// Create Express app
const app = express();

// Trust proxy (for proper IP detection behind reverse proxies)
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdn.jsdelivr.net"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://unpkg.com"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
}

// CORS configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://yourdomain.com'] // Add your production domain(s)
    : ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
}));

// Enhanced Rate limiting for 100+ concurrent users
const { 
  developmentLimiter, 
  apiLimiter, 
  authLimiter, 
  cartLimiter,
  searchLimiter 
} = require('./config/rateLimiting');

// Apply development-friendly global rate limiting
app.use(developmentLimiter);

// Apply specific rate limiters to different routes
app.use('/api', apiLimiter);
app.use('/auth', authLimiter);
app.use('/cart', cartLimiter);
app.use('/products', searchLimiter); // For product search
app.use('/categories', searchLimiter); // For category browsing

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    touchAfter: 24 * 3600, // lazy session update
    ttl: 14 * 24 * 60 * 60 // 14 days
  }),
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 14 * 24 * 60 * 60 * 1000, // 14 days
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax'
  },
  name: 'shopping-cart-session'
}));

// Passport middleware
app.use(passport.initialize());
app.use(passport.session());

// Flash messages
app.use(flash());

// User locals middleware (makes user data available in templates)
app.use(setUserLocals);

// Handlebars configuration
const hbs = handlebars.create({
    defaultLayout: 'main',
    layoutsDir: path.join(__dirname, 'public', 'layouts'),
    partialsDir: path.join(__dirname, 'views', 'partials'),
    extname: '.hbs',
    runtimeOptions: {
        allowProtoPropertiesByDefault: true,
        allowProtoMethodsByDefault: true
    },
    helpers: {
        // Date formatting helper
        formatDate: function(date, format) {
            if (!date) return '';
            return new Date(date).toLocaleDateString('en-US', {
                year: 'numeric',
                month: format === 'short' ? 'short' : 'long',
                day: 'numeric'
            });
        },
        
        // Currency formatting helper
        formatCurrency: function(amount) {
            if (!amount) return '$0.00';
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD'
            }).format(amount);
        },
        
        // Conditional helpers
        eq: function(a, b) { return a === b; },
        ne: function(a, b) { return a !== b; },
        gt: function(a, b) { return a > b; },
        lt: function(a, b) { return a < b; },
        and: function(a, b) { return a && b; },
        or: function(a, b) { return a || b; },
        not: function(a) { return !a; },
        
        // String helpers
        substring: function(str, start, end) {
            if (!str) return '';
            return str.substring(start, end);
        },
        
        truncate: function(str, length) {
            if (!str) return '';
            if (str.length <= length) return str;
            return str.substring(0, length) + '...';
        },
        
        // Array helpers
        range: function(n) {
            const result = [];
            for (let i = 0; i < Math.floor(n); i++) {
                result.push(i);
            }
            return result;
        },
        
        subtract: function(a, b) {
            return a - b;
        },
        
        multiply: function(a, b) {
            return a * b;
        },
        
        // JSON helper
        json: function(context) {
            return JSON.stringify(context);
        },
        
        // URL building helper for pagination
        buildUrl: function(currentQuery, page) {
            const params = new URLSearchParams(currentQuery);
            if (page) {
                params.set('page', page);
            }
            return '/products?' + params.toString();
        },
        
        // Math helpers for pagination
        add: function(a, b) { return a + b; },
        multiply: function(a, b) { return a * b; },
        
        // Array helper to take first n items
        take: function(array, count) {
            if (!Array.isArray(array)) return [];
            return array.slice(0, count);
        },
        
        // Helper to build category URLs with query params
        buildCategoryUrl: function(currentQuery, page) {
            const params = new URLSearchParams(currentQuery);
            if (page) {
                params.set('page', page);
            }
            return params.toString();
        },
        
        // Section helper for layouts
        section: function(name, options) {
            if (!this._sections) {
                this._sections = {};
            }
            this._sections[name] = options.fn(this);
            return null;
        },
        
        // Join array helper
        join: function(array, separator) {
            if (!Array.isArray(array)) return '';
            return array.join(separator || ', ');
        },
        
        // Unless helper (opposite of if)
        unless: function(conditional, options) {
            if (!conditional) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            }
        }
    }
});

// Set view engine
app.engine('.hbs', hbs.engine);
app.set('view engine', '.hbs');
app.set('views', path.join(__dirname, 'views'));

// Global middleware to pass common data to all templates
app.use(async (req, res, next) => {
    // User data
    res.locals.user = req.user || null;
    res.locals.isAuthenticated = req.isAuthenticated();
    
    // Flash messages
    res.locals.messages = {
        success: req.flash('success'),
        error: req.flash('error'),
        info: req.flash('info'),
        warning: req.flash('warning')
    };
    
    // Current path for navigation
    res.locals.currentPath = req.path;
    res.locals.currentUrl = req.originalUrl;
    
    // App info
    res.locals.appName = 'ShopCart';
    res.locals.appVersion = process.env.APP_VERSION || '1.0.0';
    
    
    // Cart count (if user is logged in)
    if (req.user) {
        try {
            const Cart = require('./models/Cart');
            const cart = await Cart.findOne({ userId: req.user._id });
            res.locals.cartItemCount = cart ? cart.getTotalQuantity() : 0;
        } catch (error) {
            console.error('Error fetching cart count:', error);
            res.locals.cartItemCount = 0;
        }
    } else {
        res.locals.cartItemCount = 0;
    }
    
    next();
});

// API Routes
app.use('/api/auth', apiAuthRoutes);
app.use('/api/products', apiProductRoutes);
app.use('/api/categories', apiCategoryRoutes);
app.use('/api/cart', apiCartRoutes);
app.use('/api/orders', apiOrderRoutes);

// Web Routes
app.use('/products', webProductRoutes);
app.use('/categories', webCategoriesRoutes);
app.use('/auth', webAuthRoutes);
app.use('/admin', webAdminRoutes);
app.use('/cart', webCartRoutes);
app.use('/checkout', webCheckoutRoutes);
app.use('/orders', webOrdersRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Home page route
app.get('/', async (req, res) => {
    try {
        const Product = require('./models/Product');
        const Category = require('./models/Category');
        const HomepageImages = require('./models/HomepageImages');
        
        // Get featured products
        const featuredProducts = await Product.find({ 
            isActive: true, 
            isFeatured: true 
        })
        .populate('category', 'name slug')
        .limit(8)
        .sort({ createdAt: -1 });
        
        // Get sale products (products with comparePrice indicating original price)
        const saleProducts = await Product.find({ 
            isActive: true, 
            comparePrice: { $exists: true, $gt: 0 } 
        })
        .populate('category', 'name slug')
        .limit(8)
        .sort({ createdAt: -1 });
        
        // Get categories with product counts
        const categories = await Category.aggregate([
            { $match: { isActive: true } },
            { 
                $lookup: {
                    from: 'products',
                    localField: '_id',
                    foreignField: 'category',
                    as: 'products'
                }
            },
            {
                $addFields: {
                    productCount: { $size: '$products' }
                }
            },
            { $limit: 6 },
            { $sort: { sortOrder: 1, name: 1 } }
        ]);
        
        // Get homepage images
        const homepageImages = await HomepageImages.getImages();
        
        // Get stats
        const stats = {
            totalProducts: await Product.countDocuments({ isActive: true }),
            totalCategories: await Category.countDocuments({ isActive: true }),
            totalOrders: 1250 // Placeholder - would be actual order count
        };
        
        // Add calculated fields to products
        featuredProducts.forEach(product => {
            if (product.comparePrice && product.price && product.comparePrice > product.price) {
                product.discountPercent = Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100);
                product.onSale = true;
            }
        });
        
        saleProducts.forEach(product => {
            if (product.comparePrice && product.price && product.comparePrice > product.price) {
                product.discountPercent = Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100);
                product.onSale = true;
                // Add sale end date (example: 7 days from now)
                product.saleEndDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
            }
        });
        
        res.render('index', {
            title: 'Home',
            isHome: true,
            featuredProducts,
            saleProducts,
            categories,
            stats,
            homepageImages
        });
    } catch (error) {
        console.error('Home page error:', error);
        res.status(500).render('error', {
            title: 'Server Error',
            message: 'Sorry, something went wrong. Please try again later.'
        });
    }
});

// API documentation endpoint
app.get('/api', (req, res) => {
  res.json({
    message: 'Shopping Cart System API v1.0.0',
    documentation: {
      auth: {
        'POST /api/auth/register': 'Register new user',
        'POST /api/auth/login': 'Login user',
        'POST /api/auth/logout': 'Logout user',
        'GET /api/auth/google': 'Google OAuth login',
        'GET /api/auth/facebook': 'Facebook OAuth login',
        'GET /api/auth/me': 'Get current user profile',
        'PATCH /api/auth/me': 'Update user profile',
        'PATCH /api/auth/change-password': 'Change password'
      },
      products: {
        'GET /api/products': 'Get all products (with filters)',
        'GET /api/products/featured': 'Get featured products',
        'GET /api/products/sale': 'Get products on sale',
        'GET /api/products/:id': 'Get single product',
        'POST /api/products': 'Create product (admin only)',
        'PATCH /api/products/:id': 'Update product (admin only)',
        'DELETE /api/products/:id': 'Delete product (admin only)'
      },
      categories: {
        'GET /api/categories': 'Get all categories',
        'GET /api/categories/active': 'Get active categories',
        'GET /api/categories/:id': 'Get single category',
        'POST /api/categories': 'Create category (admin only)',
        'PATCH /api/categories/:id': 'Update category (admin only)',
        'DELETE /api/categories/:id': 'Delete category (admin only)'
      },
      cart: {
        'GET /api/cart': 'Get current cart',
        'POST /api/cart/items': 'Add item to cart',
        'PATCH /api/cart/items/:productId': 'Update cart item quantity',
        'DELETE /api/cart/items/:productId': 'Remove item from cart',
        'DELETE /api/cart': 'Clear cart',
        'POST /api/cart/coupons': 'Apply coupon',
        'DELETE /api/cart/coupons/:code': 'Remove coupon'
      },
      orders: {
        'GET /api/orders': 'Get user orders',
        'GET /api/orders/:id': 'Get single order',
        'POST /api/orders': 'Create order (checkout)',
        'PATCH /api/orders/:id/cancel': 'Cancel order',
        'GET /api/orders/admin/all': 'Get all orders (admin only)',
        'PATCH /api/orders/:id': 'Update order (admin only)'
      }
    }
  });
});

// 404 handler
app.use('*', (req, res) => {
    if (req.originalUrl.startsWith('/api/')) {
        res.status(404).json({
            success: false,
            message: 'API endpoint not found'
        });
    } else {
        res.status(404).render('error', {
            title: 'Page Not Found',
            message: 'The page you are looking for does not exist.'
        });
    }
});

// Upload error handler
const { uploadErrorHandler } = require('./middleware/upload');
app.use(uploadErrorHandler);

// Global error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    
    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(e => e.message);
        
        if (req.originalUrl.startsWith('/api/')) {
            return res.status(400).json({
                success: false,
                message: 'Validation Error',
                errors
            });
        } else {
            req.flash('error', errors.join('. '));
            return res.redirect('back');
        }
    }
    
    // Mongoose cast error (invalid ObjectId)
    if (err.name === 'CastError') {
        if (req.originalUrl.startsWith('/api/')) {
            return res.status(400).json({
                success: false,
                message: 'Invalid ID format'
            });
        } else {
            req.flash('error', 'Invalid ID format');
            return res.redirect('/');
        }
    }
    
    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        if (req.originalUrl.startsWith('/api/')) {
            return res.status(401).json({
                success: false,
                message: 'Invalid token'
            });
        } else {
            req.flash('error', 'Please log in again');
            return res.redirect('/auth/login');
        }
    }
    
    // MongoDB duplicate key error
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        const message = `${field} already exists`;
        
        if (req.originalUrl.startsWith('/api/')) {
            return res.status(400).json({
                success: false,
                message
            });
        } else {
            req.flash('error', message);
            return res.redirect('back');
        }
    }
    
    // Default error
    const status = err.statusCode || 500;
    const message = process.env.NODE_ENV === 'production' 
        ? 'Something went wrong' 
        : err.message;
    
    if (req.originalUrl.startsWith('/api/')) {
        res.status(status).json({
            success: false,
            message,
            ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
        });
    } else {
        res.status(status).render('error', {
            title: 'Error',
            message
        });
    }
});


// Graceful shutdown handlers
const gracefulShutdown = (signal) => {
  console.log(`\nReceived ${signal}. Graceful shutdown initiated...`);
  
  server.close(() => {
    console.log('HTTP server closed.');
    
    mongoose.connection.close(false, () => {
      console.log('MongoDB connection closed.');
      process.exit(0);
    });
  });

  // Force close server after 30secs
  setTimeout(() => {
    console.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 30000);
};

// Listen for termination signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Promise Rejection:', err);
  gracefulShutdown('UNHANDLED_REJECTION');
});

// Connect to database and start server
const PORT = process.env.PORT || 3000;
let server;

const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    
    // Start server
    server = app.listen(PORT, () => {
      // Configure server for high concurrency
      configureServerPerformance(app, server);
      
      // Start monitoring in development
      if (process.env.NODE_ENV === 'development') {
        monitorMemoryUsage();
        monitorConnections(server);
        optimizeGarbageCollection();
      }
      
      // Always monitor process health
      monitorProcessHealth();
      
      console.log(`
🚀 Shopping Cart System is running!

📍 Server: http://localhost:${PORT}
📋 API Documentation: http://localhost:${PORT}/api
🏥 Health Check: http://localhost:${PORT}/health
🌍 Environment: ${process.env.NODE_ENV || 'development'}
📊 Database: ${mongoose.connection.name}

Available API Endpoints:
• Authentication: /api/auth
• Products: /api/products
• Categories: /api/categories
• Cart: /api/cart
• Orders: /api/orders

Press Ctrl+C to stop the server
      `);
    });

    // Server error handler
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use. Please choose a different port.`);
      } else {
        console.error('❌ Server error:', err);
      }
      process.exit(1);
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server
startServer();
