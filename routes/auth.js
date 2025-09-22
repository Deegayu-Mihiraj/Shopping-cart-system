const express = require('express');
const passport = require('passport');
const { body, validationResult } = require('express-validator');
const { 
  createSendToken, 
  hashToken, 
  generateRandomToken,
  verifyResetToken,
  verifyEmailToken,
  createAuthRateLimit,
  requireAuth
} = require('../middleware/auth');
const User = require('../models/User');
const Cart = require('../models/Cart');

const router = express.Router();

// Rate limiting for auth routes
const authLimiter = createAuthRateLimit(15 * 60 * 1000, 5); // 5 attempts per 15 minutes
const resetLimiter = createAuthRateLimit(60 * 60 * 1000, 3); // 3 attempts per hour

// Validation rules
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
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  
  body('passwordConfirm')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    })
];

const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Register route
router.post('/register', authLimiter, registerValidation, async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { firstName, lastName, email, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'User with this email already exists'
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
    const emailToken = user.generateEmailVerificationToken();
    await user.save({ validateBeforeSave: false });

    // TODO: Send verification email
    console.log('Email verification token:', emailToken);

    // Convert guest cart to user cart if session exists
    if (req.session.id) {
      try {
        const guestCart = await Cart.findActiveCart(null, req.session.id);
        if (guestCart && !guestCart.isEmpty) {
          await guestCart.convertToUserCart(user._id);
        }
      } catch (error) {
        console.error('Error converting guest cart:', error);
        // Don't fail registration if cart conversion fails
      }
    }

    // Send token
    createSendToken(user, 201, req, res);

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong during registration'
    });
  }
});

// Login route
router.post('/login', authLimiter, loginValidation, (req, res, next) => {
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 'error',
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  passport.authenticate('local', async (err, user, info) => {
    try {
      if (err) {
        return res.status(500).json({
          status: 'error',
          message: 'Authentication error'
        });
      }

      if (!user) {
        return res.status(401).json({
          status: 'error',
          message: info.message || 'Invalid credentials'
        });
      }

      // Log the user in
      req.logIn(user, async (err) => {
        if (err) {
          return res.status(500).json({
            status: 'error',
            message: 'Login error'
          });
        }

        // Convert guest cart to user cart if session exists
        if (req.session.id) {
          try {
            const guestCart = await Cart.findActiveCart(null, req.session.id);
            if (guestCart && !guestCart.isEmpty) {
              await guestCart.convertToUserCart(user._id);
            }
          } catch (error) {
            console.error('Error converting guest cart:', error);
            // Don't fail login if cart conversion fails
          }
        }

        // Send token
        createSendToken(user, 200, req, res);
      });

    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        status: 'error',
        message: 'Something went wrong during login'
      });
    }
  })(req, res, next);
});

// Google OAuth routes
router.get('/google', 
  passport.authenticate('google', { 
    scope: ['profile', 'email'] 
  })
);

router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: '/login' }),
  async (req, res) => {
    try {
      // Convert guest cart if applicable
      if (req.session.id) {
        try {
          const guestCart = await Cart.findActiveCart(null, req.session.id);
          if (guestCart && !guestCart.isEmpty) {
            await guestCart.convertToUserCart(req.user._id);
          }
        } catch (error) {
          console.error('Error converting guest cart:', error);
        }
      }

      // Redirect to dashboard or returnTo URL
      const returnTo = req.session.returnTo || '/dashboard';
      delete req.session.returnTo;
      res.redirect(returnTo);
    } catch (error) {
      console.error('Google callback error:', error);
      res.redirect('/login?error=oauth');
    }
  }
);

// Facebook OAuth routes
router.get('/facebook',
  passport.authenticate('facebook', { 
    scope: ['email'] 
  })
);

router.get('/facebook/callback',
  passport.authenticate('facebook', { failureRedirect: '/login' }),
  async (req, res) => {
    try {
      // Convert guest cart if applicable
      if (req.session.id) {
        try {
          const guestCart = await Cart.findActiveCart(null, req.session.id);
          if (guestCart && !guestCart.isEmpty) {
            await guestCart.convertToUserCart(req.user._id);
          }
        } catch (error) {
          console.error('Error converting guest cart:', error);
        }
      }

      // Redirect to dashboard or returnTo URL
      const returnTo = req.session.returnTo || '/dashboard';
      delete req.session.returnTo;
      res.redirect(returnTo);
    } catch (error) {
      console.error('Facebook callback error:', error);
      res.redirect('/login?error=oauth');
    }
  }
);

// Passkey registration initiation
router.post('/passkey/register/start', requireAuth, async (req, res) => {
  try {
    const {
      generateRegistrationOptions,
      verifyRegistrationResponse,
    } = require('@simplewebauthn/server');

    const user = req.user;
    const userPasskeys = user.authProviders.passkey?.credentials || [];

    const options = await generateRegistrationOptions({
      rpName: process.env.WEBAUTHN_RP_NAME,
      rpID: process.env.WEBAUTHN_RP_ID,
      userID: user._id.toString(),
      userName: user.email,
      userDisplayName: user.fullName,
      attestationType: 'none',
      excludeCredentials: userPasskeys.map(passkey => ({
        id: passkey.credentialID,
        type: 'public-key',
        transports: passkey.transports,
      })),
      authenticatorSelection: {
        residentKey: 'discouraged',
      },
    });

    // Store challenge in user document
    user.authProviders.passkey = user.authProviders.passkey || {};
    user.authProviders.passkey.currentChallenge = options.challenge;
    await user.save();

    res.json({ options });

  } catch (error) {
    console.error('Passkey registration start error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to initiate passkey registration'
    });
  }
});

// Passkey registration completion
router.post('/passkey/register/complete', requireAuth, async (req, res) => {
  try {
    const { verifyRegistrationResponse } = require('@simplewebauthn/server');
    
    const user = req.user;
    const { body } = req;

    const expectedChallenge = user.authProviders.passkey?.currentChallenge;
    if (!expectedChallenge) {
      return res.status(400).json({
        status: 'error',
        message: 'No active registration challenge found'
      });
    }

    const verification = await verifyRegistrationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin: process.env.WEBAUTHN_ORIGIN,
      expectedRPID: process.env.WEBAUTHN_RP_ID,
    });

    const { verified, registrationInfo } = verification;

    if (verified && registrationInfo) {
      const { credentialPublicKey, credentialID, counter } = registrationInfo;

      const existingDevice = user.authProviders.passkey?.credentials?.find(
        device => device.credentialID.equals(credentialID)
      );

      if (!existingDevice) {
        user.authProviders.passkey = user.authProviders.passkey || { credentials: [] };
        user.authProviders.passkey.credentials.push({
          credentialID,
          credentialPublicKey,
          counter,
          credentialDeviceType: body.response.authenticatorAttachment || 'unknown',
          credentialBackedUp: body.response.authenticatorData?.backupEligible || false,
          transports: body.response.transports || [],
        });

        // Clear the challenge
        user.authProviders.passkey.currentChallenge = undefined;
        await user.save();
      }
    }

    res.json({ verified });

  } catch (error) {
    console.error('Passkey registration complete error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to complete passkey registration'
    });
  }
});

// Logout route
router.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      return res.status(500).json({
        status: 'error',
        message: 'Error during logout'
      });
    }
    
    res.clearCookie('jwt');
    res.json({
      status: 'success',
      message: 'Logged out successfully'
    });
  });
});

// Forgot password
router.post('/forgot-password', resetLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email address')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide a valid email address'
      });
    }

    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      // Don't reveal if user exists
      return res.json({
        status: 'success',
        message: 'If an account with that email exists, a reset link has been sent.'
      });
    }

    const resetToken = user.generatePasswordResetToken();
    await user.save({ validateBeforeSave: false });

    // TODO: Send reset email
    console.log('Password reset token:', resetToken);

    res.json({
      status: 'success',
      message: 'If an account with that email exists, a reset link has been sent.'
    });

  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong'
    });
  }
});

// Reset password
router.post('/reset-password/:token', resetLimiter, [
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  
  body('passwordConfirm')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    })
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

    const user = await verifyResetToken(req.params.token);
    if (!user) {
      return res.status(400).json({
        status: 'error',
        message: 'Token is invalid or has expired'
      });
    }

    // Update password and clear reset token
    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Send token (log user in)
    createSendToken(user, 200, req, res);

  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong'
    });
  }
});

// Email verification
router.get('/verify-email/:token', async (req, res) => {
  try {
    const user = await verifyEmailToken(req.params.token);
    if (!user) {
      if (req.xhr || req.headers.accept.indexOf('json') > -1) {
        return res.status(400).json({
          status: 'error',
          message: 'Token is invalid or has expired'
        });
      }
      return res.redirect('/login?error=invalid_token');
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    if (req.xhr || req.headers.accept.indexOf('json') > -1) {
      return res.json({
        status: 'success',
        message: 'Email verified successfully'
      });
    }

    res.redirect('/login?verified=1');

  } catch (error) {
    console.error('Email verification error:', error);
    if (req.xhr || req.headers.accept.indexOf('json') > -1) {
      return res.status(500).json({
        status: 'error',
        message: 'Something went wrong'
      });
    }
    res.redirect('/login?error=server_error');
  }
});

// Get current user
router.get('/me', requireAuth, (req, res) => {
  res.json({
    status: 'success',
    data: {
      user: req.user
    }
  });
});

// Update current user
router.patch('/me', requireAuth, [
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
    .withMessage('Please provide a valid email address')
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

    const allowedFields = ['firstName', 'lastName', 'email'];
    const updates = {};

    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // If email is being updated, check if it's already taken
    if (updates.email && updates.email !== req.user.email) {
      const existingUser = await User.findOne({ 
        email: updates.email,
        _id: { $ne: req.user._id }
      });
      
      if (existingUser) {
        return res.status(400).json({
          status: 'error',
          message: 'Email is already taken'
        });
      }
      
      // Mark email as unverified if changed
      updates.isEmailVerified = false;
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true, runValidators: true }
    );

    res.json({
      status: 'success',
      data: {
        user
      }
    });

  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong'
    });
  }
});

// Change password
router.patch('/change-password', requireAuth, [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('New password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  
  body('newPasswordConfirm')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) {
        throw new Error('Password confirmation does not match new password');
      }
      return true;
    })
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

    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    // Check current password
    if (!user.password || !(await user.comparePassword(req.body.currentPassword))) {
      return res.status(400).json({
        status: 'error',
        message: 'Current password is incorrect'
      });
    }

    // Update password
    user.password = req.body.newPassword;
    await user.save();

    // Send new token
    createSendToken(user, 200, req, res);

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong'
    });
  }
});

module.exports = router;
