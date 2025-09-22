// Create Admin User Script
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

const createAdminUser = async () => {
    try {
        await connectDB();
        
        // Check if admin already exists
        const existingAdmin = await User.findOne({ email: 'admin@shopcart.com' });
        
        if (existingAdmin) {
            console.log('🔄 Admin user already exists, updating password...');
            existingAdmin.password = 'password123'; // This will be hashed by the pre-save middleware
            await existingAdmin.save();
            console.log('✅ Admin password updated successfully');
        } else {
            console.log('👤 Creating new admin user...');
            const adminUser = new User({
                firstName: 'Admin',
                lastName: 'User',
                email: 'admin@shopcart.com',
                password: 'password123', // This will be hashed by the pre-save middleware
                role: 'admin',
                isEmailVerified: true,
                isActive: true
            });
            
            await adminUser.save();
            console.log('✅ Admin user created successfully');
        }
        
        // Also create the .env admin if it doesn't exist
        const envAdmin = await User.findOne({ email: 'admin@shoppingcart.com' });
        if (!envAdmin) {
            console.log('👤 Creating .env admin user...');
            const envAdminUser = new User({
                firstName: 'Admin',
                lastName: 'System',
                email: 'admin@shoppingcart.com',
                password: 'admin123', // This will be hashed by the pre-save middleware
                role: 'admin',
                isEmailVerified: true,
                isActive: true
            });
            
            await envAdminUser.save();
            console.log('✅ .env admin user created successfully');
        }
        
        console.log(`
🔑 Admin Login Credentials:
• Email: admin@shopcart.com
• Password: password123

• Email: admin@shoppingcart.com  
• Password: admin123
        `);
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Error creating admin user:', error);
        process.exit(1);
    }
};

createAdminUser();
