// Create Test Admin User
const mongoose = require('mongoose');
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

const createTestAdmin = async () => {
    try {
        await connectDB();
        
        // Delete existing test admin if exists
        await User.deleteOne({ email: 'testadmin@shopcart.com' });
        
        // Create new test admin with simple credentials
        const testAdmin = new User({
            firstName: 'Test',
            lastName: 'Admin',
            email: 'testadmin@shopcart.com',
            password: '123456', // Simple password for testing
            role: 'admin',
            isEmailVerified: true,
            isActive: true
        });
        
        await testAdmin.save();
        console.log('✅ Test admin user created successfully');
        
        // Verify the password works
        const savedUser = await User.findOne({ email: 'testadmin@shopcart.com' }).select('+password');
        const passwordWorks = await savedUser.comparePassword('123456');
        
        console.log(`🔒 Password verification: ${passwordWorks}`);
        
        console.log(`
🔑 Test Admin Login Credentials:
• Email: testadmin@shopcart.com
• Password: 123456
        `);
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Error creating test admin:', error);
        process.exit(1);
    }
};

createTestAdmin();
