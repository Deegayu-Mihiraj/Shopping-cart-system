const jwt = require('jsonwebtoken');
const { promisify } = require('util');
const User = require('../models/User');

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

// Create and send JWT token
const createSendToken = (user, statusCode, req, res) => {
  const token = generateToken(user._id);
  
  const cookieOptions = {
    expires: new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 days
    ),
    httpOnly: true,
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    sameSite: 'strict'
  };

  res.cookie('jwt', token, cookieOptions);

  // Remove password from output
  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user
    }
  });
};

// Middleware to check if user is authenticated (required)
const requireAuth = async (req, res, next) => {
  try {
    // 1) Check if token exists
    let token;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies.jwt) {
      token = req.cookies.jwt;
    }

    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'You are not logged in! Please log in to get access.'
      });
    }

    // 2) Verify token
    const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

    // 3) Check if user still exists
    const currentUser = await User.findById(decoded.userId);
    if (!currentUser) {
      return res.status(401).json({
        status: 'error',
        message: 'The user belonging to this token does no longer exist.'
      });
    }

    // 4) Check if user is active
    if (!currentUser.isActive) {
      return res.status(401).json({
        status: 'error',
        message: 'Your account has been deactivated. Please contact support.'
      });
    }

    // Grant access to protected route
    req.user = currentUser;
    res.locals.user = currentUser;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid token. Please log in again!'
      });
    } else if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'error',
        message: 'Your token has expired! Please log in again.'
      });
    }
    
    return res.status(500).json({
      status: 'error',
      message: 'Something went wrong during authentication'
    });
  }
};

// Middleware to check if user is authenticated (optional)
const isLoggedIn = async (req, res, next) => {
  try {
    if (req.cookies.jwt) {
      // 1) Verify token
      const decoded = await promisify(jwt.verify)(
        req.cookies.jwt,
        process.env.JWT_SECRET
      );

      // 2) Check if user still exists
      const currentUser = await User.findById(decoded.userId);
      if (!currentUser) {
        return next();
      }

      // 3) Check if user is active
      if (!currentUser.isActive) {
        return next();
      }

      // There is a logged-in user
      req.user = currentUser;
      res.locals.user = currentUser;
      return next();
    }
  } catch (error) {
    return next();
  }
  next();
};

// Middleware to restrict access to certain roles
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to perform this action'
      });
    }
    next();
  };
};

// Middleware to ensure user is admin
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      status: 'error',
      message: 'Access denied. Admin privileges required.'
    });
  }
  next();
};

// Middleware for session-based authentication (used with views)
const requireSession = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  
  // Store the URL they were trying to access
  req.session.returnTo = req.originalUrl;
  
  if (req.xhr || req.headers.accept.indexOf('json') > -1) {
    return res.status(401).json({
      status: 'error',
      message: 'Authentication required'
    });
  }
  
  res.redirect('/auth/login');
};

// Middleware to check if user is admin (session-based)
const requireAdminSession = (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.session.returnTo = req.originalUrl;
    return res.redirect('/auth/login');
  }
  
  if (req.user.role !== 'admin') {
    if (req.xhr || req.headers.accept.indexOf('json') > -1) {
      return res.status(403).json({
        status: 'error',
        message: 'Admin access required'
      });
    }
    return res.status(403).render('error', {
      title: 'Access Denied',
      message: 'Admin privileges required'
    });
  }
  
  next();
};

// Middleware to ensure user is NOT authenticated (for login/register pages)
const requireGuest = (req, res, next) => {
  if (req.isAuthenticated()) {
    return res.redirect('/auth/dashboard');
  }
  next();
};

// Middleware to set user data for templates
const setUserLocals = (req, res, next) => {
  res.locals.user = req.user || null;
  res.locals.isAuthenticated = req.isAuthenticated();
  res.locals.isAdmin = req.user && req.user.role === 'admin';
  next();
};

// Utility function to hash password reset tokens
const hashToken = (token) => {
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(token).digest('hex');
};

// Generate random token
const generateRandomToken = () => {
  const crypto = require('crypto');
  return crypto.randomBytes(32).toString('hex');
};

// Password reset token verification
const verifyResetToken = async (token) => {
  const hashedToken = hashToken(token);
  
  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: Date.now() }
  });
  
  return user;
};

// Email verification token verification
const verifyEmailToken = async (token) => {
  const hashedToken = hashToken(token);
  
  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: Date.now() }
  });
  
  return user;
};

// Rate limiting for authentication endpoints
const createAuthRateLimit = (windowMs = 15 * 60 * 1000, max = 5) => {
  const rateLimit = require('express-rate-limit');
  
  return rateLimit({
    windowMs, // 15 minutes by default
    max, // limit each IP to 5 requests per windowMs
    message: {
      status: 'error',
      message: 'Too many authentication attempts, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
};

// CSRF protection for forms
const csrfProtection = (req, res, next) => {
  // Skip CSRF for API routes or if disabled in development
  if (req.path.startsWith('/api/') || process.env.NODE_ENV === 'development') {
    return next();
  }
  
  const csrf = require('csurf');
  const csrfMiddleware = csrf({
    cookie: {
      httpOnly: true,
      secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
      sameSite: 'strict'
    }
  });
  
  return csrfMiddleware(req, res, next);
};

module.exports = {
  generateToken,
  createSendToken,
  requireAuth,
  isLoggedIn,
  restrictTo,
  requireAdmin,
  requireSession,
  requireAdminSession,
  requireGuest,
  setUserLocals,
  hashToken,
  generateRandomToken,
  verifyResetToken,
  verifyEmailToken,
  createAuthRateLimit,
  csrfProtection
};
