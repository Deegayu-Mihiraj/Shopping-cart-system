const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const LocalStrategy = require('passport-local').Strategy;
const User = require('../models/User');

// Serialize user for session
passport.serializeUser((user, done) => {
  done(null, user._id);
});

// Deserialize user from session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Local Strategy (Email/Password)
passport.use(new LocalStrategy({
  usernameField: 'email',
  passwordField: 'password'
}, async (email, password, done) => {
  try {
    // Find user with password field included
    const user = await User.findOne({ email }).select('+password');
    
    if (!user) {
      return done(null, false, { message: 'Invalid email or password' });
    }
    
    // Check if user is active
    if (!user.isActive) {
      return done(null, false, { message: 'Account has been deactivated' });
    }
    
    // Verify password
    const isValidPassword = await user.comparePassword(password);
    if (!isValidPassword) {
      return done(null, false, { message: 'Invalid email or password' });
    }
    
    // Update login statistics
    user.lastLogin = new Date();
    user.loginCount += 1;
    await user.save();
    
    return done(null, user);
  } catch (error) {
    return done(error);
  }
}));

// Google OAuth Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: '/auth/google/callback'
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      // Check if user already exists with this Google ID
      let user = await User.findByAuth('google', profile.id);
      
      if (user) {
        // Update login statistics
        user.lastLogin = new Date();
        user.loginCount += 1;
        await user.save();
        return done(null, user);
      }
      
      // Check if user exists with same email
      const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
      if (email) {
        user = await User.findOne({ email });
        if (user) {
          // Link Google account to existing user
          user.authProviders.google = {
            id: profile.id,
            email: email
          };
          user.lastLogin = new Date();
          user.loginCount += 1;
          await user.save();
          return done(null, user);
        }
      }
      
      // Create new user
      user = new User({
        email: email,
        firstName: profile.name.givenName || profile.displayName.split(' ')[0] || 'User',
        lastName: profile.name.familyName || profile.displayName.split(' ').slice(1).join(' ') || '',
        profileImage: profile.photos && profile.photos[0] ? profile.photos[0].value : null,
        authProviders: {
          google: {
            id: profile.id,
            email: email
          }
        },
        isEmailVerified: true, // Google emails are pre-verified
        lastLogin: new Date(),
        loginCount: 1
      });
      
      await user.save();
      return done(null, user);
    } catch (error) {
      return done(error);
    }
  }));
}

// Facebook OAuth Strategy
if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
  passport.use(new FacebookStrategy({
    clientID: process.env.FACEBOOK_APP_ID,
    clientSecret: process.env.FACEBOOK_APP_SECRET,
    callbackURL: '/auth/facebook/callback',
    profileFields: ['id', 'emails', 'name', 'picture']
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      // Check if user already exists with this Facebook ID
      let user = await User.findByAuth('facebook', profile.id);
      
      if (user) {
        // Update login statistics
        user.lastLogin = new Date();
        user.loginCount += 1;
        await user.save();
        return done(null, user);
      }
      
      // Check if user exists with same email
      const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
      if (email) {
        user = await User.findOne({ email });
        if (user) {
          // Link Facebook account to existing user
          user.authProviders.facebook = {
            id: profile.id,
            email: email
          };
          user.lastLogin = new Date();
          user.loginCount += 1;
          await user.save();
          return done(null, user);
        }
      }
      
      // Create new user
      user = new User({
        email: email,
        firstName: profile.name.givenName || profile.displayName.split(' ')[0] || 'User',
        lastName: profile.name.familyName || profile.displayName.split(' ').slice(1).join(' ') || '',
        profileImage: profile.photos && profile.photos[0] ? profile.photos[0].value : null,
        authProviders: {
          facebook: {
            id: profile.id,
            email: email
          }
        },
        isEmailVerified: true, // Facebook emails are pre-verified
        lastLogin: new Date(),
        loginCount: 1
      });
      
      await user.save();
      return done(null, user);
    } catch (error) {
      return done(error);
    }
  }));
}

module.exports = passport;
