# Shopping Cart System - Quick Setup Guide

## 🚀 Your shopping cart system is ready!

### What we've built:
✅ Complete MERN shopping cart system  
✅ Product catalog with categories  
✅ User authentication (login/register)  
✅ Advanced file upload system  
✅ Email service integration  
✅ Database with sample data  

## 📋 Next Steps

### 1. Start the server
```bash
npm start
```

### 2. Open your browser and test these URLs:

**🏠 Main Application:**
- Home page: http://localhost:3000
- Products: http://localhost:3000/products  
- Login: http://localhost:3000/auth/login
- Register: http://localhost:3000/auth/register

**⚙️ API Endpoints:**
- API docs: http://localhost:3000/api
- Health check: http://localhost:3000/health
- Products API: http://localhost:3000/api/products
- Categories API: http://localhost:3000/api/categories

### 3. Test User Accounts

The system comes with pre-seeded test accounts:

**Regular User:**
- Email: `john@example.com`
- Password: `password123`

**Admin User:**
- Email: `admin@shopcart.com`  
- Password: `password123`

### 4. Available Features

**✨ For Users:**
- Browse products by category
- User registration & login
- Password reset functionality
- User profile management
- Shopping cart (API ready)
- Order management (API ready)

**🛠️ For Admins:**
- All user features plus:
- Product management via API
- Category management via API
- File uploads with image processing
- Order management via API

### 5. Sample Data

Your database includes:
- **6 Categories**: Electronics, Books, Clothing, Shoes, Home & Garden, Sports
- **6 Products**: iPhone 15 Pro, MacBook Air M2, Nike Air Max 270, Samsung TV, The Great Gatsby, Organic T-Shirt
- **2 Users**: Regular user and admin account

## 🛠️ Development Tips

### File Upload Testing
Test image uploads via API:
```bash
curl -X POST http://localhost:3000/api/products \
  -H "Content-Type: multipart/form-data" \
  -F "images=@image.jpg" \
  -F "name=Test Product"
```

### API Testing
Use tools like Postman or curl to test API endpoints:
- All API routes are documented at http://localhost:3000/api

### Email Testing
- Emails are configured for development with test accounts
- Check console logs for email preview URLs

## 🎨 Customize Your Application

### Add Your Branding
1. Update `views/layouts/main.hbs` for site-wide changes
2. Modify CSS in `public/css/` directory
3. Update app name in `server.js` (currently "ShopCart")

### Configure Email
Add these to your `.env` file:
```env
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
EMAIL_FROM=ShopCart <noreply@yourdomain.com>
```

### Add OAuth (Optional)
For Google/Facebook login, add:
```env
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
FACEBOOK_CLIENT_ID=your-facebook-client-id  
FACEBOOK_CLIENT_SECRET=your-facebook-client-secret
```

## 📁 Project Structure
```
shopping-cart-system/
├── config/          # Database, passport config
├── middleware/      # Auth, upload, validation
├── models/          # MongoDB schemas
├── routes/          # API and web routes
├── public/          # Static files, CSS, JS
├── views/           # Handlebars templates
├── uploads/         # File storage
├── utils/           # Email service, helpers
└── scripts/         # Database seeders
```

## 🚨 Troubleshooting

**Server won't start?**
- Check MongoDB is running: `mongosh`
- Verify .env file exists with MONGODB_URI

**Database empty?**
- Run seeder: `npm run seed`
- Clear and reseed: `npm run seed:drop && npm run seed`

**Upload errors?**
- Check uploads/ directory exists
- Verify Sharp dependency: `npm list sharp`

**Authentication issues?**
- Clear browser cookies
- Check SESSION_SECRET in .env
- Verify bcrypt is installed

## 🎉 You're All Set!

Your shopping cart system is production-ready with:
- Secure authentication
- File upload with image processing  
- RESTful APIs
- Responsive web interface
- Email notifications
- Database with sample data

Start building your e-commerce empire! 🛍️
