const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const Product = require('../models/Product');
const Category = require('../models/Category');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log('Connected to MongoDB');
        return seedProducts();
    })
    .then(() => {
        console.log('Products seeded successfully!');
        process.exit(0);
    })
    .catch(error => {
        console.error('Error:', error);
        process.exit(1);
    });

async function seedProducts() {
    try {
        // First, let's create some categories if they don't exist
        const categoryData = [
            { name: 'Electronics', slug: 'electronics', description: 'Electronic devices and accessories' },
            { name: 'Clothing', slug: 'clothing', description: 'Fashion and apparel' },
            { name: 'Home & Garden', slug: 'home-garden', description: 'Home improvement and garden supplies' },
            { name: 'Sports & Outdoors', slug: 'sports-outdoors', description: 'Sports equipment and outdoor gear' },
            { name: 'Books', slug: 'books', description: 'Books and publications' }
        ];

        const categories = [];
        for (const catData of categoryData) {
            let category = await Category.findOne({ slug: catData.slug });
            if (!category) {
                category = new Category(catData);
                await category.save();
                console.log(`Created category: ${category.name}`);
            }
            categories.push(category);
        }

        // Now let's create products with proper inventory
        const productsData = [
            {
                name: 'Wireless Bluetooth Headphones',
                description: 'Premium wireless headphones with noise cancellation and long battery life.',
                shortDescription: 'Premium wireless headphones with noise cancellation.',
                price: 129.99,
                comparePrice: 179.99,
                category: categories[0]._id, // Electronics
                inventory: {
                    trackQuantity: true,
                    quantity: 50,
                    lowStockThreshold: 10
                },
                images: [
                    { url: '/images/products/headphones-1.jpg', alt: 'Wireless Bluetooth Headphones', isPrimary: true }
                ],
                isFeatured: true,
                isActive: true,
                tags: ['wireless', 'bluetooth', 'audio', 'headphones'],
                rating: { average: 4.5, count: 128 }
            },
            {
                name: 'Smartphone Case',
                description: 'Durable protective case for smartphones with impact resistance.',
                shortDescription: 'Durable protective case for smartphones.',
                price: 24.99,
                category: categories[0]._id, // Electronics
                inventory: {
                    trackQuantity: true,
                    quantity: 200,
                    lowStockThreshold: 20
                },
                images: [
                    { url: '/images/products/phone-case-1.jpg', alt: 'Smartphone Case', isPrimary: true }
                ],
                isActive: true,
                tags: ['phone', 'case', 'protection', 'smartphone'],
                rating: { average: 4.2, count: 95 }
            },
            {
                name: 'Classic Denim Jacket',
                description: 'Timeless denim jacket made from premium cotton denim with classic styling.',
                shortDescription: 'Timeless denim jacket made from premium cotton.',
                price: 89.99,
                comparePrice: 120.00,
                category: categories[1]._id, // Clothing
                inventory: {
                    trackQuantity: true,
                    quantity: 75,
                    lowStockThreshold: 15
                },
                images: [
                    { url: '/images/products/denim-jacket-1.jpg', alt: 'Classic Denim Jacket', isPrimary: true }
                ],
                isFeatured: true,
                isActive: true,
                tags: ['denim', 'jacket', 'clothing', 'fashion', 'classic'],
                rating: { average: 4.7, count: 203 }
            },
            {
                name: 'Cotton T-Shirt',
                description: 'Comfortable 100% cotton t-shirt in various colors and sizes.',
                shortDescription: 'Comfortable 100% cotton t-shirt.',
                price: 19.99,
                category: categories[1]._id, // Clothing
                inventory: {
                    trackQuantity: true,
                    quantity: 300,
                    lowStockThreshold: 50
                },
                images: [
                    { url: '/images/products/t-shirt-1.jpg', alt: 'Cotton T-Shirt', isPrimary: true }
                ],
                isActive: true,
                tags: ['cotton', 't-shirt', 'clothing', 'casual', 'comfort'],
                rating: { average: 4.3, count: 456 }
            },
            {
                name: 'Garden Tool Set',
                description: 'Complete 10-piece garden tool set with ergonomic handles and durable construction.',
                shortDescription: 'Complete 10-piece garden tool set.',
                price: 79.99,
                comparePrice: 99.99,
                category: categories[2]._id, // Home & Garden
                inventory: {
                    trackQuantity: true,
                    quantity: 25,
                    lowStockThreshold: 5
                },
                images: [
                    { url: '/images/products/garden-tools-1.jpg', alt: 'Garden Tool Set', isPrimary: true }
                ],
                isActive: true,
                tags: ['garden', 'tools', 'gardening', 'outdoor', 'set'],
                rating: { average: 4.4, count: 67 }
            },
            {
                name: 'Yoga Mat',
                description: 'Non-slip yoga mat with excellent grip and cushioning for all types of yoga practice.',
                shortDescription: 'Non-slip yoga mat with excellent grip.',
                price: 39.99,
                category: categories[3]._id, // Sports & Outdoors
                inventory: {
                    trackQuantity: true,
                    quantity: 150,
                    lowStockThreshold: 25
                },
                images: [
                    { url: '/images/products/yoga-mat-1.jpg', alt: 'Yoga Mat', isPrimary: true }
                ],
                isFeatured: true,
                isActive: true,
                tags: ['yoga', 'mat', 'fitness', 'exercise', 'sports'],
                rating: { average: 4.6, count: 89 }
            },
            {
                name: 'Programming Book - JavaScript',
                description: 'Comprehensive guide to modern JavaScript programming with practical examples.',
                shortDescription: 'Comprehensive guide to modern JavaScript programming.',
                price: 45.99,
                category: categories[4]._id, // Books
                inventory: {
                    trackQuantity: true,
                    quantity: 100,
                    lowStockThreshold: 10
                },
                images: [
                    { url: '/images/products/js-book-1.jpg', alt: 'JavaScript Programming Book', isPrimary: true }
                ],
                isActive: true,
                tags: ['book', 'programming', 'javascript', 'coding', 'education'],
                rating: { average: 4.8, count: 234 }
            },
            {
                name: 'Out of Stock Item',
                description: 'This item is currently out of stock for testing purposes.',
                shortDescription: 'This item is currently out of stock.',
                price: 29.99,
                category: categories[0]._id, // Electronics
                inventory: {
                    trackQuantity: true,
                    quantity: 0, // Out of stock
                    lowStockThreshold: 5
                },
                images: [
                    { url: '/images/products/out-of-stock-1.jpg', alt: 'Out of Stock Item', isPrimary: true }
                ],
                isActive: true,
                tags: ['test', 'out-of-stock'],
                rating: { average: 3.5, count: 12 }
            }
        ];

        // Delete existing products to avoid duplicates
        await Product.deleteMany({});
        console.log('Cleared existing products');

        // Create products
        for (const productData of productsData) {
            const product = new Product(productData);
            await product.save();
            console.log(`Created product: ${product.name} (Stock: ${product.inventory.quantity})`);
        }

        console.log('All products created successfully!');
        
        // Update category product counts
        for (const category of categories) {
            await category.updateProductCount();
        }
        
        console.log('Category product counts updated!');

    } catch (error) {
        console.error('Error seeding products:', error);
        throw error;
    }
}
