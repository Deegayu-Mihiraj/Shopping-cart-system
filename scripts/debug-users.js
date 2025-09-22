// Debug Users Script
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

const debugUsers = async () => {
    try {
        await connectDB();
        
        // Get all users
        const users = await User.find({}).select('+password');
        
        console.log('📋 Users in database:');
        users.forEach((user, index) => {
            console.log(`${index + 1}. Email: ${user.email}`);
            console.log(`   Name: ${user.firstName} ${user.lastName}`);
            console.log(`   Role: ${user.role}`);
            console.log(`   Active: ${user.isActive}`);
            console.log(`   Email Verified: ${user.isEmailVerified}`);
            console.log(`   Password exists: ${!!user.password}`);
            console.log(`   Password length: ${user.password ? user.password.length : 0}`);
            console.log('');
        });
        
        // Test password for admin users
        for (const user of users) {
            if (user.role === 'admin') {
                console.log(`🔍 Testing passwords for ${user.email}:`);
                
                if (user.email === 'admin@shopcart.com') {
                    const result1 = await user.comparePassword('password123');
                    console.log(`   'password123': ${result1}`);
                    
                    const result2 = await user.comparePassword('admin123');
                    console.log(`   'admin123': ${result2}`);
                } else if (user.email === 'admin@shoppingcart.com') {
                    const result1 = await user.comparePassword('admin123');
                    console.log(`   'admin123': ${result1}`);
                    
                    const result2 = await user.comparePassword('password123');
                    console.log(`   'password123': ${result2}`);
                }
                console.log('');
            }
        }
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Error debugging users:', error);
        process.exit(1);
    }
};

debugUsers();
