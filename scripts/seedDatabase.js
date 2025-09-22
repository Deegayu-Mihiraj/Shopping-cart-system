const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const connectDB = require('../config/database');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');

// Sample data
const categories = [
  {
    name: 'Vegetables',
    description: 'Fresh organic vegetables for healthy living',
    sortOrder: 1,
    metaTitle: 'Fresh Vegetables - Organic & Healthy',
    metaDescription: 'Shop fresh organic vegetables, locally sourced and delivered to your doorstep.'
  },
  {
    name: 'Fruits',
    description: 'Sweet and juicy fruits picked at peak ripeness',
    sortOrder: 2,
    metaTitle: 'Fresh Fruits - Sweet & Nutritious',
    metaDescription: 'Enjoy our selection of fresh, seasonal fruits bursting with natural flavor.'
  },
  {
    name: 'Cakes',
    description: 'Delicious homemade cakes for every occasion',
    sortOrder: 3,
    metaTitle: 'Homemade Cakes - Fresh & Delicious',
    metaDescription: 'Celebrate with our freshly baked cakes made from premium ingredients.'
  },
  {
    name: 'Biscuits',
    description: 'Crispy and tasty biscuits perfect for snacking',
    sortOrder: 4,
    metaTitle: 'Crispy Biscuits - Perfect Snacks',
    metaDescription: 'Discover our range of crispy biscuits, ideal for tea time or quick snacks.'
  }
];

// This will be populated after categories are created
let sampleProducts = [];

const createSampleProducts = (categoryIds) => [
  // Vegetables
  {
    name: 'Organic Tomatoes',
    description: 'Fresh, juicy organic tomatoes perfect for salads, cooking, and sauces. Grown without pesticides using sustainable farming practices.',
    shortDescription: 'Fresh organic tomatoes, pesticide-free',
    price: 2.99,
    comparePrice: 3.49,
    category: categoryIds.vegetables,
    inventory: {
      trackQuantity: true,
      quantity: 100,
      lowStockThreshold: 20,
      allowBackorder: false
    },
    specifications: {
      weight: 1.0,
      nutritionalInfo: {
        calories: 18,
        protein: 0.9,
        carbs: 3.9,
        fat: 0.2,
        fiber: 1.2,
        sugar: 2.6
      },
      expiryInfo: {
        shelfLife: 7,
        storageConditions: 'Store in cool, dry place'
      }
    },
    isFeatured: true,
    tags: ['organic', 'fresh', 'healthy', 'vegetables'],
    metaTitle: 'Organic Fresh Tomatoes - Pesticide Free',
    metaDescription: 'Buy fresh organic tomatoes online. Perfect for salads and cooking.'
  },
  {
    name: 'Fresh Carrots',
    description: 'Crisp and sweet carrots, rich in beta-carotene and perfect for snacking, juicing, or cooking. Locally sourced from trusted farmers.',
    shortDescription: 'Sweet, crunchy carrots rich in vitamins',
    price: 1.99,
    category: categoryIds.vegetables,
    inventory: {
      trackQuantity: true,
      quantity: 150,
      lowStockThreshold: 30
    },
    specifications: {
      weight: 2.0,
      nutritionalInfo: {
        calories: 41,
        protein: 0.9,
        carbs: 9.6,
        fat: 0.2,
        fiber: 2.8,
        sugar: 4.7
      },
      expiryInfo: {
        shelfLife: 14,
        storageConditions: 'Refrigerate in vegetable crisper'
      }
    },
    tags: ['fresh', 'healthy', 'vegetables', 'vitamin-a'],
    metaTitle: 'Fresh Carrots - Sweet & Nutritious',
    metaDescription: 'Crisp, sweet carrots perfect for snacking and cooking. Rich in vitamin A.'
  },
  {
    name: 'Organic Spinach',
    description: 'Nutrient-packed organic spinach leaves, perfect for salads, smoothies, and cooking. High in iron, vitamins, and minerals.',
    shortDescription: 'Organic spinach leaves, nutrient-rich',
    price: 3.49,
    category: categoryIds.vegetables,
    inventory: {
      trackQuantity: true,
      quantity: 80,
      lowStockThreshold: 15
    },
    specifications: {
      weight: 0.3,
      nutritionalInfo: {
        calories: 23,
        protein: 2.9,
        carbs: 3.6,
        fat: 0.4,
        fiber: 2.2,
        sugar: 0.4
      },
      expiryInfo: {
        shelfLife: 5,
        storageConditions: 'Refrigerate immediately'
      }
    },
    isFeatured: true,
    tags: ['organic', 'leafy-greens', 'healthy', 'iron-rich'],
    metaTitle: 'Organic Spinach - Iron Rich Leafy Greens',
    metaDescription: 'Fresh organic spinach packed with iron and vitamins. Perfect for healthy meals.'
  },

  // Fruits
  {
    name: 'Red Apples',
    description: 'Crisp, sweet red apples with a perfect balance of tartness. Great for snacking, baking, or adding to salads. Rich in fiber and antioxidants.',
    shortDescription: 'Sweet, crisp red apples',
    price: 4.99,
    comparePrice: 5.99,
    category: categoryIds.fruits,
    inventory: {
      trackQuantity: true,
      quantity: 200,
      lowStockThreshold: 40
    },
    specifications: {
      weight: 3.0,
      nutritionalInfo: {
        calories: 52,
        protein: 0.3,
        carbs: 14,
        fat: 0.2,
        fiber: 2.4,
        sugar: 10
      },
      expiryInfo: {
        shelfLife: 21,
        storageConditions: 'Store in cool, ventilated area'
      }
    },
    isFeatured: true,
    isOnSale: true,
    tags: ['fresh', 'sweet', 'healthy', 'fiber-rich'],
    metaTitle: 'Fresh Red Apples - Sweet & Crispy',
    metaDescription: 'Enjoy our sweet, crispy red apples. Perfect for snacking and rich in fiber.'
  },
  {
    name: 'Ripe Bananas',
    description: 'Perfectly ripe bananas with natural sweetness. Excellent source of potassium and energy. Great for smoothies, baking, or eating fresh.',
    shortDescription: 'Sweet, ripe bananas rich in potassium',
    price: 2.49,
    category: categoryIds.fruits,
    inventory: {
      trackQuantity: true,
      quantity: 180,
      lowStockThreshold: 35
    },
    specifications: {
      weight: 2.5,
      nutritionalInfo: {
        calories: 89,
        protein: 1.1,
        carbs: 23,
        fat: 0.3,
        fiber: 2.6,
        sugar: 12
      },
      expiryInfo: {
        shelfLife: 7,
        storageConditions: 'Room temperature, away from direct sunlight'
      }
    },
    tags: ['tropical', 'potassium', 'energy', 'sweet'],
    metaTitle: 'Ripe Bananas - Natural Energy Boost',
    metaDescription: 'Fresh, ripe bananas packed with potassium and natural energy.'
  },
  {
    name: 'Fresh Oranges',
    description: 'Juicy, vitamin C-rich oranges with a perfect sweet-tart balance. Ideal for fresh juice, snacking, or adding citrus flavor to dishes.',
    shortDescription: 'Juicy oranges, vitamin C packed',
    price: 3.99,
    category: categoryIds.fruits,
    inventory: {
      trackQuantity: true,
      quantity: 120,
      lowStockThreshold: 25
    },
    specifications: {
      weight: 4.0,
      nutritionalInfo: {
        calories: 47,
        protein: 0.9,
        carbs: 12,
        fat: 0.1,
        fiber: 2.4,
        sugar: 9
      },
      expiryInfo: {
        shelfLife: 14,
        storageConditions: 'Cool, dry place or refrigerate'
      }
    },
    isFeatured: true,
    tags: ['citrus', 'vitamin-c', 'juicy', 'fresh'],
    metaTitle: 'Fresh Oranges - Vitamin C Rich Citrus',
    metaDescription: 'Juicy fresh oranges bursting with vitamin C and natural flavor.'
  },

  // Cakes
  {
    name: 'Chocolate Birthday Cake',
    description: 'Rich, moist chocolate cake with smooth chocolate frosting. Perfect for birthdays and special celebrations. Made with premium cocoa and fresh ingredients.',
    shortDescription: 'Rich chocolate cake with frosting',
    price: 24.99,
    comparePrice: 29.99,
    category: categoryIds.cakes,
    inventory: {
      trackQuantity: true,
      quantity: 20,
      lowStockThreshold: 5,
      allowBackorder: true
    },
    specifications: {
      weight: 2.0,
      dimensions: {
        length: 25,
        width: 25,
        height: 8,
        unit: 'cm'
      },
      expiryInfo: {
        shelfLife: 3,
        storageConditions: 'Refrigerate after opening'
      }
    },
    isFeatured: true,
    isOnSale: true,
    tags: ['chocolate', 'birthday', 'celebration', 'dessert'],
    metaTitle: 'Chocolate Birthday Cake - Perfect for Celebrations',
    metaDescription: 'Rich chocolate birthday cake with smooth frosting. Order now for your celebration.'
  },
  {
    name: 'Vanilla Sponge Cake',
    description: 'Light and fluffy vanilla sponge cake with creamy buttercream frosting. A classic favorite that\'s perfect for any occasion.',
    shortDescription: 'Light vanilla sponge with buttercream',
    price: 19.99,
    category: categoryIds.cakes,
    inventory: {
      trackQuantity: true,
      quantity: 15,
      lowStockThreshold: 5
    },
    specifications: {
      weight: 1.5,
      dimensions: {
        length: 20,
        width: 20,
        height: 6,
        unit: 'cm'
      },
      expiryInfo: {
        shelfLife: 3,
        storageConditions: 'Store in cool, dry place'
      }
    },
    tags: ['vanilla', 'sponge', 'classic', 'dessert'],
    metaTitle: 'Vanilla Sponge Cake - Light & Fluffy Classic',
    metaDescription: 'Classic vanilla sponge cake with creamy frosting. Perfect for any occasion.'
  },

  // Biscuits
  {
    name: 'Chocolate Chip Cookies',
    description: 'Crispy chocolate chip cookies made with real chocolate chips and premium ingredients. Perfect for snacking or sharing with loved ones.',
    shortDescription: 'Crispy cookies with real chocolate chips',
    price: 8.99,
    category: categoryIds.biscuits,
    inventory: {
      trackQuantity: true,
      quantity: 50,
      lowStockThreshold: 10
    },
    specifications: {
      weight: 0.5,
      expiryInfo: {
        shelfLife: 30,
        storageConditions: 'Store in airtight container'
      }
    },
    isFeatured: true,
    tags: ['chocolate', 'cookies', 'crispy', 'snack'],
    metaTitle: 'Chocolate Chip Cookies - Crispy & Delicious',
    metaDescription: 'Homemade chocolate chip cookies with real chocolate chips. Perfect for snacking.'
  },
  {
    name: 'Digestive Biscuits',
    description: 'Classic digestive biscuits with a wholesome wheat flavor. Perfect with tea or coffee, or as a healthy snack option.',
    shortDescription: 'Wholesome wheat digestive biscuits',
    price: 4.99,
    category: categoryIds.biscuits,
    inventory: {
      trackQuantity: true,
      quantity: 75,
      lowStockThreshold: 15
    },
    specifications: {
      weight: 0.4,
      expiryInfo: {
        shelfLife: 60,
        storageConditions: 'Store in cool, dry place'
      }
    },
    tags: ['digestive', 'wheat', 'healthy', 'tea-time'],
    metaTitle: 'Digestive Biscuits - Wholesome & Healthy',
    metaDescription: 'Classic digestive biscuits perfect with tea. Made with wholesome wheat.'
  },
  {
    name: 'Shortbread Cookies',
    description: 'Buttery, melt-in-your-mouth shortbread cookies made with real butter and a touch of sweetness. A traditional favorite.',
    shortDescription: 'Buttery shortbread cookies, traditional recipe',
    price: 9.99,
    category: categoryIds.biscuits,
    inventory: {
      trackQuantity: true,
      quantity: 40,
      lowStockThreshold: 8
    },
    specifications: {
      weight: 0.6,
      expiryInfo: {
        shelfLife: 45,
        storageConditions: 'Store in airtight container'
      }
    },
    tags: ['shortbread', 'buttery', 'traditional', 'premium'],
    metaTitle: 'Shortbread Cookies - Buttery Traditional Recipe',
    metaDescription: 'Traditional buttery shortbread cookies that melt in your mouth.'
  }
];

const seedDatabase = async () => {
  try {
    console.log('🌱 Starting database seeding...\n');

    // Connect to database
    await connectDB();

    // Clear existing data
    console.log('🧹 Clearing existing data...');
    await User.deleteMany({});
    await Category.deleteMany({});
    await Product.deleteMany({});
    console.log('✅ Existing data cleared\n');

    // Create admin user
    console.log('👤 Creating admin user...');
    const adminPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 12);
    const adminUser = new User({
      firstName: 'System',
      lastName: 'Administrator',
      email: process.env.ADMIN_EMAIL || 'admin@shoppingcart.com',
      password: adminPassword,
      role: 'admin',
      isActive: true,
      isEmailVerified: true
    });
    await adminUser.save();
    console.log(`✅ Admin user created: ${adminUser.email}\n`);

    // Create sample regular user
    console.log('👤 Creating sample user...');
    const userPassword = await bcrypt.hash('user123', 12);
    const sampleUser = new User({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      password: userPassword,
      role: 'user',
      isActive: true,
      isEmailVerified: true,
      shippingAddresses: [{
        name: 'John Doe',
        street: '123 Main Street',
        city: 'Anytown',
        state: 'CA',
        zipCode: '12345',
        country: 'USA',
        phone: '+1234567890',
        isDefault: true
      }]
    });
    await sampleUser.save();
    console.log(`✅ Sample user created: ${sampleUser.email}\n`);

    // Create categories
    console.log('📂 Creating categories...');
    const categoryIds = {};
    
    for (const categoryData of categories) {
      const category = new Category(categoryData);
      await category.save();
      categoryIds[category.name.toLowerCase()] = category._id;
      console.log(`  ✅ Created category: ${category.name}`);
    }
    console.log('✅ All categories created\n');

    // Create products
    console.log('🛍️ Creating products...');
    sampleProducts = createSampleProducts(categoryIds);
    
    for (const productData of sampleProducts) {
      // Add admin user as creator
      productData.createdBy = adminUser._id;
      
      const product = new Product(productData);
      await product.save();
      console.log(`  ✅ Created product: ${product.name} - $${product.price}`);
    }
    console.log('✅ All products created\n');

    // Update category product counts
    console.log('🔄 Updating category product counts...');
    for (const categoryName in categoryIds) {
      const category = await Category.findById(categoryIds[categoryName]);
      await category.updateProductCount();
      console.log(`  ✅ Updated ${categoryName}: ${category.productCount} products`);
    }
    console.log('✅ Category counts updated\n');

    // Summary
    const totalCategories = await Category.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalUsers = await User.countDocuments();

    console.log('🎉 Database seeding completed successfully!\n');
    console.log('📊 Summary:');
    console.log(`   👥 Users: ${totalUsers}`);
    console.log(`   📂 Categories: ${totalCategories}`);
    console.log(`   🛍️ Products: ${totalProducts}\n`);
    
    console.log('🔑 Login Credentials:');
    console.log(`   Admin: ${process.env.ADMIN_EMAIL || 'admin@shoppingcart.com'} / ${process.env.ADMIN_PASSWORD || 'admin123'}`);
    console.log(`   User:  john@example.com / user123\n`);

    console.log('🚀 You can now start the server with: npm run dev');

  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  } finally {
    mongoose.connection.close();
  }
};

// Run seeding
if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;
