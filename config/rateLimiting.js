const rateLimit = require('express-rate-limit');

// Create different rate limiters for different types of endpoints
const createRateLimiter = (options) => {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes default
    max = 1000, // Default higher limit
    message = 'Too many requests from this IP, please try again later.',
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
    standardHeaders = true,
    legacyHeaders = false,
    skip = () => false
  } = options;

  return rateLimit({
    windowMs,
    max: typeof max === 'function' ? max : () => max,
    message: {
      error: message,
      retryAfter: Math.ceil(windowMs / 1000)
    },
    standardHeaders,
    legacyHeaders,
    skipSuccessfulRequests,
    skipFailedRequests,
    skip: (req) => {
      // Always skip static files
      if (req.url.startsWith('/uploads/') || 
          req.url.startsWith('/css/') || 
          req.url.startsWith('/js/') || 
          req.url.startsWith('/images/') ||
          req.url.startsWith('/favicon')) {
        return true;
      }
      
      // Custom skip function
      return skip(req);
    },
    keyGenerator: (req) => {
      // Use combination of IP and user agent for better distribution
      return `${req.ip}-${req.get('User-Agent') || 'unknown'}`;
    }
  });
};

// Global rate limiter - very high limit for general requests
const globalLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: (req) => {
    // Higher limits for authenticated users
    if (req.user) return 2000;
    return 1000;
  },
  message: 'Too many requests from this IP. Please try again later.',
  skipSuccessfulRequests: true, // Don't count successful requests
});

// API rate limiter - for API endpoints
const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: (req) => {
    // Higher limits for authenticated users
    if (req.user) return 1000;
    return 500;
  },
  message: 'API rate limit exceeded. Please try again later.',
});

// Auth rate limiter - for authentication endpoints (stricter)
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Lower limit for auth attempts
  message: 'Too many authentication attempts. Please try again later.',
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
});

// Strict rate limiter for sensitive operations
const strictLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: 'Too many sensitive requests. Please try again later.',
});

// Very permissive limiter for development
const developmentLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10000, // Very high limit for development
  message: 'Rate limit exceeded (development mode)',
  skip: (req) => {
    // Skip rate limiting for localhost in development
    const isDevelopment = process.env.NODE_ENV === 'development';
    const isLocalhost = req.ip === '127.0.0.1' || req.ip === '::1' || req.ip.startsWith('192.168.') || req.ip.startsWith('10.') || req.ip.startsWith('172.');
    return isDevelopment && isLocalhost;
  }
});

// Cart operations limiter - higher limit for shopping actions
const cartLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 200, // Allow many cart operations
  message: 'Too many cart operations. Please slow down.',
  skipSuccessfulRequests: true,
});

// Search limiter - for search endpoints
const searchLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 300, // Allow many searches
  message: 'Too many search requests. Please slow down.',
  skipSuccessfulRequests: true,
});

module.exports = {
  globalLimiter,
  apiLimiter,
  authLimiter,
  strictLimiter,
  developmentLimiter,
  cartLimiter,
  searchLimiter,
  createRateLimiter
};
