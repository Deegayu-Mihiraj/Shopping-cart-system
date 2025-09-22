const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const User = require('../models/User');

// Serialize user for session
passport.serializeUser((user, done) => {
  done(null, user.id);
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

// Local Strategy for email/password authentication
passport.use(new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password'
  },
  async (email, password, done) => {
    try {
      // Find user by email (include password field)
      const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
      
      if (!user) {
        return done(null, false, { message: 'No account found with that email address.' });
      }
      
      // Check if user account is active
      if (!user.isActive) {
        return done(null, false, { message: 'Your account has been deactivated. Please contact support.' });
      }
      
      // Check password
      const isMatch = await user.comparePassword(password);
      
      if (!isMatch) {
        return done(null, false, { message: 'Incorrect password.' });
      }
      
      // Check if email is verified (optional - can be disabled for development)
      if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true' && !user.isEmailVerified) {
        return done(null, false, { 
          message: 'Please verify your email address before logging in. Check your inbox for a verification link.' 
        });
      }
      
      return done(null, user);
      
    } catch (error) {
      return done(error);
    }
  }
));

// Google OAuth Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: "/auth/google/callback"
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user already exists with this Google ID
        let user = await User.findOne({ 'authProviders.google.id': profile.id });
        
        if (user) {
          return done(null, user);
        }
        
        // Check if user exists with same email
        if (profile.emails && profile.emails[0]) {
          user = await User.findOne({ email: profile.emails[0].value });
          
          if (user) {
            // Link Google account to existing user
            user.authProviders.google = {
              id: profile.id,
              email: profile.emails[0].value
            };
            user.profileImage = user.profileImage || profile.photos[0]?.value;
            user.isEmailVerified = true;
            await user.save();
            return done(null, user);
          }
        }
        
        // Create new user
        user = new User({
          firstName: profile.name.givenName,
          lastName: profile.name.familyName,
          email: profile.emails[0].value,
          profileImage: profile.photos[0]?.value,
          isEmailVerified: true, // Google accounts are considered verified
          authProviders: {
            google: {
              id: profile.id,
              email: profile.emails[0].value
            }
          }
        });
        
        await user.save();
        return done(null, user);
        
      } catch (error) {
        return done(error);
      }
    }
  ));
}

// Facebook OAuth Strategy
if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
  passport.use(new FacebookStrategy({
      clientID: process.env.FACEBOOK_APP_ID,
      clientSecret: process.env.FACEBOOK_APP_SECRET,
      callbackURL: "/auth/facebook/callback",
      profileFields: ['id', 'displayName', 'name', 'email', 'picture.type(large)']
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user already exists with this Facebook ID
        let user = await User.findOne({ 'authProviders.facebook.id': profile.id });
        
        if (user) {
          return done(null, user);
        }
        
        // Check if user exists with same email
        if (profile.emails && profile.emails[0]) {
          user = await User.findOne({ email: profile.emails[0].value });
          
          if (user) {
            // Link Facebook account to existing user
            user.authProviders.facebook = {
              id: profile.id,
              email: profile.emails[0].value
            };
            user.profileImage = user.profileImage || profile.photos[0]?.value;
            user.isEmailVerified = true;
            await user.save();
            return done(null, user);
          }
        }
        
        // Create new user
        user = new User({
          firstName: profile.name.givenName || profile.displayName.split(' ')[0],
          lastName: profile.name.familyName || profile.displayName.split(' ')[1] || '',
          email: profile.emails ? profile.emails[0].value : null,
          profileImage: profile.photos[0]?.value,
          isEmailVerified: profile.emails ? true : false,
          authProviders: {
            facebook: {
              id: profile.id,
              email: profile.emails ? profile.emails[0].value : null
            }
          }
        });
        
        await user.save();
        return done(null, user);
        
      } catch (error) {
        return done(error);
      }
    }
  ));
}

module.exports = passport;
