// Database Seeder Script
const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');

// Connect to database
const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/shopcart');
        console.log('✅ MongoDB connected for seeding');
    } catch (error) {
        console.error('❌ MongoDB connection error:', error);
        process.exit(1);
    }
};

// Sample data
const categoriesData = [
    {
        name: 'Electronics',
        description: 'Latest electronic devices and gadgets',
        slug: 'electronics',
        image: '/images/categories/electronics.jpg',
        icon: 'fas fa-mobile-alt',
        metaTitle: 'Electronics - Latest Gadgets and Devices',
        metaDescription: 'Shop the latest electronics including smartphones, laptops, tablets and more',
        sortOrder: 1,
        isActive: true,
        isFeatured: true
    },
    {
        name: 'Clothing',
        description: 'Fashion and apparel for all occasions',
        slug: 'clothing',
        image: '/images/categories/clothing.jpg',
        icon: 'fas fa-tshirt',
        metaTitle: 'Clothing & Fashion - Style for Everyone',
        metaDescription: 'Discover the latest fashion trends in clothing and accessories',
        sortOrder: 2,
        isActive: true,
        isFeatured: true
    },
    {
        name: 'Home & Garden',
        description: 'Everything for your home and garden',
        slug: 'home-garden',
        image: '/images/categories/home-garden.jpg',
        icon: 'fas fa-home',
        metaTitle: 'Home & Garden - Transform Your Living Space',
        metaDescription: 'Find furniture, decor, tools and everything for your home and garden',
        sortOrder: 3,
        isActive: true,
        isFeatured: true
    },
    {
        name: 'Sports & Outdoors',
        description: 'Sports equipment and outdoor gear',
        slug: 'sports-outdoors',
        image: '/images/categories/sports.jpg',
        icon: 'fas fa-football-ball',
        metaTitle: 'Sports & Outdoors - Gear for Active Lifestyle',
        metaDescription: 'Shop sports equipment, outdoor gear and fitness accessories',
        sortOrder: 4,
        isActive: true,
        isFeatured: true
    },
    {
        name: 'Books',
        description: 'Books for learning and entertainment',
        slug: 'books',
        image: '/images/categories/books.jpg',
        icon: 'fas fa-book',
        metaTitle: 'Books - Knowledge and Entertainment',
        metaDescription: 'Browse our collection of books across all genres',
        sortOrder: 5,
        isActive: true,
        isFeatured: false
    },
    {
        name: 'Health & Beauty',
        description: 'Health and beauty products',
        slug: 'health-beauty',
        image: '/images/categories/health-beauty.jpg',
        icon: 'fas fa-heart',
        metaTitle: 'Health & Beauty - Wellness Products',
        metaDescription: 'Discover health supplements, skincare and beauty products',
        sortOrder: 6,
        isActive: true,
        isFeatured: false
    }
];

const productsData = [
    {
        name: 'iPhone 15 Pro',
        slug: 'iphone-15-pro',
        description: 'Latest Apple iPhone with A17 Pro chip, titanium design, and advanced camera system.',
        shortDescription: 'The most advanced iPhone ever with titanium design',
        sku: 'IPHONE-15-PRO-128',
        price: 999.00,
        salePrice: 899.00,
        costPrice: 700.00,
        inventory: { quantity: 50, trackQuantity: true },
        images: [{
            url: '/images/products/iphone-15-pro-1.svg',
            alt: 'iPhone 15 Pro',
            isPrimary: true
        }, {
            url: '/images/products/iphone-15-pro-2.svg',
            alt: 'iPhone 15 Pro Side View',
            isPrimary: false
        }],
        specifications: {
            'Display': '6.1-inch Super Retina XDR',
            'Chip': 'A17 Pro chip',
            'Camera': '48MP Main, 12MP Ultra Wide, 12MP Telephoto',
            'Storage': '128GB',
            'Color': 'Natural Titanium'
        },
        tags: ['smartphone', 'apple', 'iphone', 'premium'],
        weight: 0.187,
        dimensions: '5.77 x 2.78 x 0.32 inches',
        metaTitle: 'iPhone 15 Pro - Latest Apple Smartphone',
        metaDescription: 'Buy the new iPhone 15 Pro with titanium design, A17 Pro chip and advanced cameras',
        isActive: true,
        isFeatured: true,
        rating: { average: 4.8, count: 245 }
    },
    {
        name: 'MacBook Air M2',
        slug: 'macbook-air-m2',
        description: 'Supercharged by the M2 chip, the redesigned MacBook Air combines incredible performance and up to 18 hours of battery life.',
        shortDescription: 'Powerful and portable MacBook with M2 chip',
        sku: 'MACBOOK-AIR-M2-256',
        price: 1199.00,
        costPrice: 800.00,
        inventory: { quantity: 30, trackQuantity: true },
        images: [{
            url: '/images/products/macbook-air-m2-1.svg',
            alt: 'MacBook Air M2',
            isPrimary: true
        }],
        specifications: {
            'Display': '13.6-inch Liquid Retina',
            'Chip': 'Apple M2',
            'Memory': '8GB unified memory',
            'Storage': '256GB SSD',
            'Color': 'Midnight'
        },
        tags: ['laptop', 'apple', 'macbook', 'portable'],
        weight: 2.7,
        dimensions: '11.97 x 8.46 x 0.44 inches',
        metaTitle: 'MacBook Air M2 - Powerful and Portable',
        metaDescription: 'Experience the power of M2 chip in the redesigned MacBook Air',
        isActive: true,
        isFeatured: true,
        rating: { average: 4.7, count: 189 }
    },
    {
        name: 'Nike Air Max 270',
        slug: 'nike-air-max-270',
        description: 'The Nike Air Max 270 delivers visible heel Air cushioning and contemporary style.',
        shortDescription: 'Comfortable running shoes with Air Max technology',
        sku: 'NIKE-AIRMAX-270-BLK-10',
        price: 150.00,
        salePrice: 120.00,
        costPrice: 75.00,
        inventory: { quantity: 75, trackQuantity: true },
        images: [{
            url: '/images/products/nike-air-max-270-1.svg',
            alt: 'Nike Air Max 270',
            isPrimary: true
        }],
        specifications: {
            'Size': 'US 10',
            'Color': 'Black/White',
            'Material': 'Mesh and synthetic leather',
            'Technology': 'Air Max cushioning'
        },
        tags: ['shoes', 'nike', 'running', 'sports'],
        weight: 1.2,
        dimensions: '12 x 4.5 x 5 inches',
        metaTitle: 'Nike Air Max 270 - Comfortable Running Shoes',
        metaDescription: 'Step into comfort with Nike Air Max 270 featuring visible Air cushioning',
        isActive: true,
        isFeatured: false,
        rating: { average: 4.5, count: 156 }
    },
    {
        name: 'Samsung 55" 4K QLED TV',
        slug: 'samsung-55-4k-qled-tv',
        description: 'Immerse yourself in a billion shades of color and detail with Quantum Dot technology.',
        shortDescription: '55-inch 4K QLED Smart TV with HDR',
        sku: 'SAMSUNG-55-QLED-Q70C',
        price: 899.00,
        salePrice: 749.00,
        costPrice: 500.00,
        inventory: { quantity: 25, trackQuantity: true },
        images: [{
            url: '/images/products/samsung-qled-tv-1.svg',
            alt: 'Samsung 55" QLED TV',
            isPrimary: true
        }],
        specifications: {
            'Screen Size': '55 inches',
            'Resolution': '4K UHD (3840 x 2160)',
            'Display Technology': 'QLED',
            'Smart Platform': 'Tizen OS',
            'HDR': 'HDR10+'
        },
        tags: ['tv', 'samsung', '4k', 'smart', 'entertainment'],
        weight: 35.8,
        dimensions: '48.4 x 27.8 x 2.3 inches',
        metaTitle: 'Samsung 55" QLED 4K TV - Premium Entertainment',
        metaDescription: 'Experience stunning 4K visuals with Samsung QLED technology',
        isActive: true,
        isFeatured: true,
        rating: { average: 4.6, count: 298 }
    },
    {
        name: 'The Great Gatsby',
        slug: 'the-great-gatsby',
        description: 'F. Scott Fitzgerald\'s classic novel about the Jazz Age and the American Dream.',
        shortDescription: 'Classic American novel by F. Scott Fitzgerald',
        sku: 'BOOK-GREAT-GATSBY-PB',
        price: 12.99,
        costPrice: 6.00,
        inventory: { quantity: 100, trackQuantity: true },
        images: [{
            url: '/images/products/great-gatsby-1.svg',
            alt: 'The Great Gatsby Book Cover',
            isPrimary: true
        }],
        specifications: {
            'Author': 'F. Scott Fitzgerald',
            'Publisher': 'Scribner',
            'Pages': '180',
            'Language': 'English',
            'Format': 'Paperback'
        },
        tags: ['book', 'classic', 'literature', 'american'],
        weight: 0.4,
        dimensions: '5.31 x 0.47 x 8 inches',
        metaTitle: 'The Great Gatsby - Classic Literature',
        metaDescription: 'Read the timeless classic The Great Gatsby by F. Scott Fitzgerald',
        isActive: true,
        isFeatured: false,
        rating: { average: 4.2, count: 1247 }
    },
    {
        name: 'Organic Cotton T-Shirt',
        slug: 'organic-cotton-t-shirt',
        description: 'Comfortable and sustainable organic cotton t-shirt in classic fit.',
        shortDescription: 'Eco-friendly organic cotton tee',
        sku: 'TSHIRT-ORGANIC-WHT-M',
        price: 29.99,
        salePrice: 24.99,
        costPrice: 12.00,
        inventory: { quantity: 200, trackQuantity: true },
        images: [{
            url: '/images/products/organic-tshirt-1.svg',
            alt: 'Organic Cotton T-Shirt',
            isPrimary: true
        }],
        specifications: {
            'Material': '100% Organic Cotton',
            'Size': 'Medium',
            'Color': 'White',
            'Fit': 'Classic',
            'Care': 'Machine wash cold'
        },
        tags: ['clothing', 'tshirt', 'organic', 'sustainable'],
        weight: 0.3,
        dimensions: '12 x 8 x 2 inches',
        metaTitle: 'Organic Cotton T-Shirt - Sustainable Fashion',
        metaDescription: 'Comfortable organic cotton t-shirt for eco-conscious consumers',
        isActive: true,
        isFeatured: false,
        rating: { average: 4.4, count: 78 }
    }
];

const usersData = [
    {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdeOIp.TtTMFt/y', // password: 'password123'
        role: 'user',
        isEmailVerified: true,
        profile: {
            phone: '+1-555-0123',
            dateOfBirth: new Date('1990-05-15'),
            gender: 'male'
        },
        addresses: [
            {
                type: 'shipping',
                firstName: 'John',
                lastName: 'Doe',
                street: '123 Main St',
                city: 'New York',
                state: 'NY',
                zipCode: '10001',
                country: 'United States',
                isDefault: true
            }
        ],
        preferences: {
            currency: 'USD',
            language: 'en',
            emailNotifications: true,
            smsNotifications: false
        }
    },
    {
        firstName: 'Admin',
        lastName: 'User',
        email: 'admin@shopcart.com',
        password: '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdeOIp.TtTMFt/y', // password: 'password123'
        role: 'admin',
        isEmailVerified: true,
        profile: {
            phone: '+1-555-0100',
            dateOfBirth: new Date('1985-01-01'),
            gender: 'other'
        },
        preferences: {
            currency: 'USD',
            language: 'en',
            emailNotifications: true,
            smsNotifications: true
        }
    }
];

// Seeder functions
const seedCategories = async () => {
    try {
        await Category.deleteMany({}); // Clear existing categories
        const categories = await Category.insertMany(categoriesData);
        console.log(`✅ Seeded ${categories.length} categories`);
        return categories;
    } catch (error) {
        console.error('❌ Error seeding categories:', error);
        throw error;
    }
};

const seedProducts = async (categories) => {
    try {
        await Product.deleteMany({}); // Clear existing products
        
        // Map categories to products
        const categoryMap = categories.reduce((map, category) => {
            map[category.name] = category._id;
            return map;
        }, {});
        
        // Assign categories to products
        const productsWithCategories = productsData.map(product => ({
            ...product,
            category: categoryMap[getProductCategory(product.name)]
        }));
        
        const products = await Product.insertMany(productsWithCategories);
        console.log(`✅ Seeded ${products.length} products`);
        return products;
    } catch (error) {
        console.error('❌ Error seeding products:', error);
        throw error;
    }
};

const seedUsers = async () => {
    try {
        await User.deleteMany({}); // Clear existing users
        const users = await User.insertMany(usersData);
        console.log(`✅ Seeded ${users.length} users`);
        return users;
    } catch (error) {
        console.error('❌ Error seeding users:', error);
        throw error;
    }
};

// Helper function to determine product category
const getProductCategory = (productName) => {
    if (productName.includes('iPhone') || productName.includes('MacBook') || productName.includes('Samsung')) {
        return 'Electronics';
    } else if (productName.includes('Nike') || productName.includes('Air Max')) {
        return 'Sports & Outdoors';
    } else if (productName.includes('T-Shirt')) {
        return 'Clothing';
    } else if (productName.includes('Gatsby') || productName.includes('Book')) {
        return 'Books';
    }
    return 'Electronics'; // Default category
};

// Main seeder function
const runSeed = async () => {
    try {
        console.log('🌱 Starting database seeding...\n');
        
        await connectDB();
        
        // Seed in order (categories first, then products with category references)
        console.log('1. Seeding categories...');
        const categories = await seedCategories();
        
        console.log('2. Seeding products...');
        const products = await seedProducts(categories);
        
        console.log('3. Seeding users...');
        const users = await seedUsers();
        
        console.log('\n🎉 Database seeding completed successfully!');
        console.log(`
📊 Summary:
• Categories: ${categories.length}
• Products: ${products.length}  
• Users: ${users.length}

🔑 Test Accounts:
• User: john@example.com (password: password123)
• Admin: admin@shopcart.com (password: password123)
        `);
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Seeding failed:', error);
        process.exit(1);
    }
};

// Handle command line arguments
const args = process.argv.slice(2);

if (args.includes('--drop-only')) {
    // Only drop collections
    const dropCollections = async () => {
        try {
            await connectDB();
            await Category.deleteMany({});
            await Product.deleteMany({});
            await User.deleteMany({});
            console.log('✅ All collections dropped');
            process.exit(0);
        } catch (error) {
            console.error('❌ Error dropping collections:', error);
            process.exit(1);
        }
    };
    dropCollections();
} else {
    // Run full seed
    runSeed();
}

module.exports = {
    seedCategories,
    seedProducts,
    seedUsers,
    runSeed
};
