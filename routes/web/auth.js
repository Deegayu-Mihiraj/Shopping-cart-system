const express = require('express');
const passport = require('passport');
const { body, validationResult } = require('express-validator');
const crypto = require('crypto');
const { 
  uploadUserAvatar, 
  processUserAvatar,
  uploadErrorHandler 
} = require('../../middleware/upload');
const { requireSession, requireGuest } = require('../../middleware/auth');
const User = require('../../models/User');
const sendEmail = require('../../utils/emailService');

const router = express.Router();

// Debug route to test authentication state
router.get('/debug', (req, res) => {
  res.json({
    isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : 'undefined',
    session: req.session,
    user: req.user || null,
    passport: req._passport || null
  });
});

// Register validation rules
const registerValidation = [
  body('firstName')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  
  body('lastName')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character'),
  
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match');
      }
      return true;
    }),
  
  body('terms')
    .optional()
    .equals('on')
    .withMessage('You must agree to the terms and conditions')
];

// Login validation rules
const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Profile update validation rules
const profileUpdateValidation = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  
  body('phone')
    .optional()
    .matches(/^[\+]?[1-9][\d]{0,15}$/)
    .withMessage('Please provide a valid phone number')
];

// Password change validation rules
const passwordChangeValidation = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('New password must contain at least one lowercase letter, one uppercase letter, one number, and one special character'),
  
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) {
        throw new Error('Password confirmation does not match');
      }
      return true;
    })
];

// Password reset validation rules
const passwordResetValidation = [
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character'),
  
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match');
      }
      return true;
    })
];

// GET /auth/login - Show login page
router.get('/login', (req, res) => {
  res.render('auth/login', {
    pageTitle: 'Login',
    bodyClass: 'auth-page'
  });
});

// POST /auth/login - Process login
router.post('/login', requireGuest, loginValidation, (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.render('auth/login', {
      pageTitle: 'Login',
      bodyClass: 'auth-page',
      errors: errors.array(),
      formData: req.body
    });
  }

  passport.authenticate('local', (err, user, info) => {
    if (err) {
      console.error('Login error:', err);
      req.flash('error', 'An error occurred during login. Please try again.');
      return res.redirect('/auth/login');
    }

    if (!user) {
      return res.render('auth/login', {
        pageTitle: 'Login',
        bodyClass: 'auth-page',
        errors: [{ msg: info.message }],
        formData: req.body
      });
    }

    req.logIn(user, (err) => {
      if (err) {
        console.error('Login session error:', err);
        req.flash('error', 'An error occurred during login. Please try again.');
        return res.redirect('/auth/login');
      }

      // Update last login time
      user.lastLoginAt = new Date();
      user.save().catch(err => console.error('Error updating last login:', err));

      // Redirect to intended page or appropriate dashboard based on role
      let redirectUrl = req.session.returnTo;
      if (!redirectUrl) {
        // Default redirect based on user role
        redirectUrl = user.role === 'admin' ? '/admin' : '/';
      }
      delete req.session.returnTo;
      
      req.flash('success', `Welcome back, ${user.firstName}!`);
      res.redirect(redirectUrl);
    });
  })(req, res, next);
});

// GET /auth/register - Show registration page
router.get('/register', (req, res) => {
  res.render('auth/register', {
    pageTitle: 'Create Account',
    bodyClass: 'auth-page'
  });
});

// POST /auth/register - Process registration
router.post('/register', requireGuest, registerValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.render('auth/register', {
        pageTitle: 'Create Account',
        bodyClass: 'auth-page',
        errors: errors.array(),
        formData: req.body
      });
    }

    const { firstName, lastName, email, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.render('auth/register', {
        pageTitle: 'Create Account',
        bodyClass: 'auth-page',
        errors: [{ msg: 'An account with this email already exists' }],
        formData: req.body
      });
    }

    // Create new user
    const user = new User({
      firstName,
      lastName,
      email,
      password
    });

    await user.save();

    // Generate email verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = verificationToken;
    user.emailVerificationExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
    await user.save();

    // Send verification email (if email service is configured)
    try {
      const verificationUrl = `${req.protocol}://${req.get('host')}/auth/verify-email?token=${verificationToken}`;
      await sendEmail(user.email, 'Please verify your email address', 'email-verification', {
        firstName: user.firstName,
        verificationUrl
      });
      
      req.flash('info', 'Account created successfully! Please check your email to verify your account.');
    } catch (emailError) {
      console.error('Email sending error:', emailError);
      req.flash('success', 'Account created successfully! You can now log in.');
    }

    res.redirect('/auth/login');

  } catch (error) {
    console.error('Registration error:', error);
    req.flash('error', 'An error occurred during registration. Please try again.');
    res.redirect('/auth/register');
  }
});

// GET /auth/logout - Logout user
router.get('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      console.error('Logout error:', err);
      req.flash('error', 'An error occurred during logout.');
      return res.redirect('/');
    }
    
    req.flash('success', 'You have been logged out successfully.');
    res.redirect('/');
  });
});

// GET /auth/profile - Show user profile
router.get('/profile', requireSession, async (req, res) => {
  try {
    // Redirect admins to admin dashboard instead of profile
    if (req.user && req.user.role === 'admin') {
      return res.redirect('/admin');
    }
    
    const Order = require('../../models/Order');
    
    // Get user's order history
    const orders = await Order.find({ userId: req.user._id })
      .populate('items.productId', 'name images price')
      .sort({ createdAt: -1 })
      .limit(20);
    
    res.render('auth/profile', {
      pageTitle: 'My Profile',
      user: req.user,
      orders
    });
  } catch (error) {
    console.error('Profile error:', error);
    req.flash('error', 'Error loading profile data.');
    res.render('auth/profile', {
      pageTitle: 'My Profile',
      user: req.user,
      orders: []
    });
  }
});

// POST /auth/profile - Update user profile
router.post('/profile', requireSession, uploadUserAvatar, profileUpdateValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.render('auth/profile', {
        pageTitle: 'My Profile',
        user: req.user,
        errors: errors.array(),
        formData: req.body
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/auth/login');
    }

    // Check if email is changing and if it's already in use
    if (req.body.email && req.body.email !== user.email) {
      const existingUser = await User.findOne({ email: req.body.email });
      if (existingUser) {
        return res.render('auth/profile', {
          pageTitle: 'My Profile',
          user: req.user,
          errors: [{ msg: 'This email is already in use by another account' }],
          formData: req.body
        });
      }
    }

    // Process uploaded avatar
    if (req.validFile) {
      try {
        const processedAvatar = await processUserAvatar(req.validFile, user._id.toString());
        user.avatar = processedAvatar;
      } catch (imageError) {
        console.error('Error processing avatar:', imageError);
        req.flash('warning', 'Profile updated but avatar upload failed. Please try again.');
      }
    }

    // Update user fields
    const allowedFields = ['firstName', 'lastName', 'email', 'phone'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        user[field] = req.body[field];
      }
    });

    // Update address if provided
    if (req.body.address) {
      user.address = {
        street: req.body['address.street'] || user.address?.street,
        city: req.body['address.city'] || user.address?.city,
        state: req.body['address.state'] || user.address?.state,
        zipCode: req.body['address.zipCode'] || user.address?.zipCode,
        country: req.body['address.country'] || user.address?.country
      };
    }

    await user.save();

    req.flash('success', 'Profile updated successfully!');
    res.redirect('/auth/profile');

  } catch (error) {
    console.error('Profile update error:', error);
    req.flash('error', 'An error occurred while updating your profile. Please try again.');
    res.redirect('/auth/profile');
  }
});

// GET /auth/change-password - Show change password form
router.get('/change-password', requireSession, (req, res) => {
  res.render('auth/change-password', {
    pageTitle: 'Change Password'
  });
});

// POST /auth/change-password - Process password change
router.post('/change-password', requireSession, passwordChangeValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.render('auth/change-password', {
        pageTitle: 'Change Password',
        errors: errors.array()
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/auth/login');
    }

    // Check current password
    const isMatch = await user.comparePassword(req.body.currentPassword);
    if (!isMatch) {
      return res.render('auth/change-password', {
        pageTitle: 'Change Password',
        errors: [{ msg: 'Current password is incorrect' }]
      });
    }

    // Update password
    user.password = req.body.newPassword;
    await user.save();

    req.flash('success', 'Password changed successfully!');
    res.redirect('/auth/profile');

  } catch (error) {
    console.error('Password change error:', error);
    req.flash('error', 'An error occurred while changing your password. Please try again.');
    res.redirect('/auth/change-password');
  }
});

// GET /auth/forgot-password - Show forgot password form
router.get('/forgot-password', requireGuest, (req, res) => {
  res.render('auth/forgot-password', {
    pageTitle: 'Forgot Password',
    bodyClass: 'auth-page'
  });
});

// POST /auth/forgot-password - Process forgot password request
router.post('/forgot-password', requireGuest, [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email address')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.render('auth/forgot-password', {
        pageTitle: 'Forgot Password',
        bodyClass: 'auth-page',
        errors: errors.array(),
        formData: req.body
      });
    }

    const { email } = req.body;
    const user = await User.findOne({ email });

    // Always show success message to prevent email enumeration
    const successMessage = 'If an account with this email exists, you will receive password reset instructions.';

    if (user) {
      // Generate password reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      user.passwordResetToken = resetToken;
      user.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
      await user.save();

      // Send password reset email
      try {
        const resetUrl = `${req.protocol}://${req.get('host')}/auth/reset-password?token=${resetToken}`;
        await sendEmail(user.email, 'Password Reset Request', 'password-reset', {
          firstName: user.firstName,
          resetUrl,
          expiryTime: '1 hour'
        });
      } catch (emailError) {
        console.error('Password reset email error:', emailError);
        // Don't reveal email sending failures
      }
    }

    req.flash('info', successMessage);
    res.redirect('/auth/login');

  } catch (error) {
    console.error('Forgot password error:', error);
    req.flash('error', 'An error occurred. Please try again.');
    res.redirect('/auth/forgot-password');
  }
});

// GET /auth/reset-password - Show password reset form
router.get('/reset-password', requireGuest, async (req, res) => {
  try {
    const { token } = req.query;
    
    if (!token) {
      req.flash('error', 'Password reset token is required.');
      return res.redirect('/auth/forgot-password');
    }

    const user = await User.findOne({
      passwordResetToken: token,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      req.flash('error', 'Password reset token is invalid or has expired. Please request a new one.');
      return res.redirect('/auth/forgot-password');
    }

    res.render('auth/reset-password', {
      pageTitle: 'Reset Password',
      bodyClass: 'auth-page',
      token
    });

  } catch (error) {
    console.error('Reset password page error:', error);
    req.flash('error', 'An error occurred. Please try again.');
    res.redirect('/auth/forgot-password');
  }
});

// POST /auth/reset-password - Process password reset
router.post('/reset-password', requireGuest, passwordResetValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    const { token } = req.body;

    if (!token) {
      req.flash('error', 'Password reset token is required.');
      return res.redirect('/auth/forgot-password');
    }

    if (!errors.isEmpty()) {
      return res.render('auth/reset-password', {
        pageTitle: 'Reset Password',
        bodyClass: 'auth-page',
        token,
        errors: errors.array()
      });
    }

    const user = await User.findOne({
      passwordResetToken: token,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      req.flash('error', 'Password reset token is invalid or has expired. Please request a new one.');
      return res.redirect('/auth/forgot-password');
    }

    // Update password and clear reset token
    user.password = req.body.password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    req.flash('success', 'Password reset successfully! You can now log in with your new password.');
    res.redirect('/auth/login');

  } catch (error) {
    console.error('Password reset error:', error);
    req.flash('error', 'An error occurred while resetting your password. Please try again.');
    res.redirect('/auth/forgot-password');
  }
});

// GET /auth/verify-email - Verify email address
router.get('/verify-email', async (req, res) => {
  try {
    const { token } = req.query;
    
    if (!token) {
      req.flash('error', 'Email verification token is required.');
      return res.redirect('/auth/login');
    }

    const user = await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: Date.now() }
    });

    if (!user) {
      req.flash('error', 'Email verification token is invalid or has expired.');
      return res.redirect('/auth/login');
    }

    // Mark email as verified
    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    req.flash('success', 'Email verified successfully! You can now log in.');
    res.redirect('/auth/login');

  } catch (error) {
    console.error('Email verification error:', error);
    req.flash('error', 'An error occurred during email verification. Please try again.');
    res.redirect('/auth/login');
  }
});

// Google OAuth routes
router.get('/google', (req, res, next) => {
  // Store return URL in session
  if (req.query.returnTo) {
    req.session.returnTo = req.query.returnTo;
  }
  
  passport.authenticate('google', { 
    scope: ['profile', 'email'],
    prompt: 'select_account' // Force account selection
  })(req, res, next);
});

router.get('/google/callback',
  passport.authenticate('google', { 
    failureRedirect: '/auth/login?error=google_auth_failed',
    failureFlash: true 
  }),
  (req, res) => {
    try {
      // Successful authentication
      let redirectUrl = req.session.returnTo;
      if (!redirectUrl) {
        // Default redirect based on user role
        redirectUrl = req.user.role === 'admin' ? '/admin' : '/';
      }
      delete req.session.returnTo;
      
      req.flash('success', `Welcome, ${req.user.firstName}!`);
      res.redirect(redirectUrl);
    } catch (error) {
      console.error('Google OAuth callback error:', error);
      req.flash('error', 'Authentication failed. Please try again.');
      res.redirect('/auth/login');
    }
  }
);

// Facebook OAuth routes
router.get('/facebook', (req, res, next) => {
  // Store return URL in session
  if (req.query.returnTo) {
    req.session.returnTo = req.query.returnTo;
  }
  
  passport.authenticate('facebook', { 
    scope: ['email']
  })(req, res, next);
});

router.get('/facebook/callback',
  passport.authenticate('facebook', { 
    failureRedirect: '/auth/login?error=facebook_auth_failed',
    failureFlash: true 
  }),
  (req, res) => {
    try {
      // Successful authentication
      let redirectUrl = req.session.returnTo;
      if (!redirectUrl) {
        // Default redirect based on user role
        redirectUrl = req.user.role === 'admin' ? '/admin' : '/';
      }
      delete req.session.returnTo;
      
      req.flash('success', `Welcome, ${req.user.firstName}!`);
      res.redirect(redirectUrl);
    } catch (error) {
      console.error('Facebook OAuth callback error:', error);
      req.flash('error', 'Authentication failed. Please try again.');
      res.redirect('/auth/login');
    }
  }
);

// GET /auth/dashboard - User dashboard
router.get('/dashboard', requireSession, async (req, res) => {
  try {
    // Redirect admins to admin dashboard instead of user dashboard
    if (req.user && req.user.role === 'admin') {
      return res.redirect('/admin');
    }
    
    const Order = require('../../models/Order');
    const Cart = require('../../models/Cart');

    // Get user's recent orders
    const recentOrders = await Order.find({ userId: req.user._id })
      .populate('items.productId', 'name images price')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get user's cart
    const cart = await Cart.findOne({ userId: req.user._id })
      .populate('items.productId', 'name images price');

    // Get user statistics
    const userStats = {
      totalOrders: await Order.countDocuments({ userId: req.user._id }),
      totalSpent: await Order.aggregate([
        { $match: { userId: req.user._id, status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } }
      ]).then(result => result[0]?.total || 0),
      cartItems: cart ? cart.items.length : 0
    };

    res.render('auth/dashboard', {
      pageTitle: 'Dashboard',
      user: req.user,
      recentOrders,
      cart,
      userStats
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    req.flash('error', 'An error occurred while loading your dashboard.');
    res.redirect('/');
  }
});

module.exports = router;
