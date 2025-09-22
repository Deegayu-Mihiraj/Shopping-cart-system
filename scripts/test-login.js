// Test Login Script
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('../models/User');

// Connect to database
const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/shopping-cart-db');
        console.log('✅ MongoDB connected');
    } catch (error) {
        console.error('❌ MongoDB connection error:', error);
        process.exit(1);
    }
};

const testLogin = async (email, password) => {
    try {
        await connectDB();
        
        console.log(`🔍 Testing login for: ${email}`);
        
        // Find user by email (same as passport does)
        const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
        
        if (!user) {
            console.log('❌ No user found with that email');
            return;
        }
        
        console.log(`✅ User found: ${user.firstName} ${user.lastName}`);
        console.log(`   Role: ${user.role}`);
        console.log(`   Active: ${user.isActive}`);
        console.log(`   Email Verified: ${user.isEmailVerified}`);
        console.log(`   Password length: ${user.password ? user.password.length : 0}`);
        
        // Test password comparison
        if (!user.password) {
            console.log('❌ User has no password set');
            return;
        }
        
        const isMatch = await user.comparePassword(password);
        console.log(`🔒 Password match: ${isMatch}`);
        
        if (isMatch) {
            console.log('✅ Login would succeed');
        } else {
            console.log('❌ Login would fail - incorrect password');
            
            // Test with bcrypt directly
            const directMatch = await bcrypt.compare(password, user.password);
            console.log(`🔒 Direct bcrypt compare: ${directMatch}`);
        }
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Error testing login:', error);
        process.exit(1);
    }
};

// Test both admin accounts
const runTests = async () => {
    console.log('=== Testing admin@shopcart.com with password123 ===');
    await testLogin('admin@shopcart.com', 'password123');
};

runTests();
