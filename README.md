# 🛒 Shopping Cart System

A comprehensive shopping cart system built with Node.js, Express, and MongoDB featuring multi-provider authentication, product management, and order processing.

## ✅ What Was Done (Maintenance and Fixes)

- Fixed MongoDB connection error: removed unsupported `bufferMaxEntries` driver option from the database connection configuration.
- Resolved Mongoose duplicate index warnings by removing overlapping index definitions in schemas:
  - User: removed `index: true` on `email` field (schema already defines `userSchema.index({ email: 1 })`).
  - Product: removed `index: true` on `name` field (text/other indexes already defined).
  - Order: removed redundant `index: true` on `orderNumber` (unique + explicit index present).
- Kept modern Mongoose connection options (pooling, timeouts) and retained `bufferCommands: false` behavior while removing deprecated options.


## 🌟 Features

### Authentication & User Management
- **Multi-Provider Authentication**: Google OAuth, Facebook OAuth, and WebAuthn (Passkey)
- **Traditional Authentication**: Email/password with secure password hashing
- **User Roles**: Regular users and admin accounts
- **Session Management**: Persistent sessions with MongoDB store
- **Password Reset**: Secure token-based password reset functionality

### Product & Category Management
- **Categories**: Vegetables, Fruits, Cakes, Biscuits (easily extensible)
- **Product Features**: Images, pricing, inventory tracking, specifications
- **Advanced Search**: Text search with filters (price, category, availability)
- **Admin Controls**: Full CRUD operations for products and categories

### Shopping Cart
- **Persistent Cart**: User-specific cart storage in MongoDB
- **Guest Carts**: Session-based carts for non-logged-in users
- **Cart Operations**: Add, edit, delete items with quantity validation
- **Dynamic Pricing**: Real-time price calculation with tax and shipping
- **Coupon System**: Apply and remove discount coupons
- **Stock Validation**: Real-time inventory checking

### Order Management
- **Checkout Process**: Comprehensive order creation with validation
- **Order Tracking**: Status updates from pending to delivered
- **Payment Integration Ready**: Supports multiple payment methods
- **Order History**: Complete order management for users and admins
- **Inventory Management**: Automatic stock updates on orders

### Security & Performance
- **Rate Limiting**: Protection against abuse and DDoS
- **Data Validation**: Comprehensive input validation and sanitization
- **Error Handling**: Robust error handling and logging
- **Security Headers**: Helmet.js for security best practices
- **CORS Configuration**: Proper cross-origin resource sharing setup

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repository-url>
   cd shopping-cart-system
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Update the `.env` file with your configuration:
   ```env
   # Database
   MONGODB_URI=mongodb://localhost:27017/shopping-cart-db
   
   # Security
   SESSION_SECRET=your-super-secret-session-key
   JWT_SECRET=your-jwt-secret-key
   
   # OAuth (optional - for social login)
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   FACEBOOK_APP_ID=your-facebook-app-id
   FACEBOOK_APP_SECRET=your-facebook-app-secret
   
   # Admin Account
   ADMIN_EMAIL=admin@shoppingcart.com
   ADMIN_PASSWORD=admin123
   ```

4. **Start MongoDB**
   Make sure MongoDB is running on your system.

5. **Seed the database** (optional but recommended)
   ```bash
   npm run seed
   ```

6. **Start the server**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

The server will start on `http://localhost:3000`

## 📖 API Documentation

### Base URL
```
http://localhost:3000/api
```

### Authentication Endpoints
- `POST /auth/register` - Register new user
- `POST /auth/login` - Login user
- `POST /auth/logout` - Logout user
- `GET /auth/google` - Google OAuth login
- `GET /auth/facebook` - Facebook OAuth login
- `GET /auth/me` - Get current user profile
- `PATCH /auth/me` - Update user profile

### Product Endpoints
- `GET /products` - Get all products (with filters)
- `GET /products/featured` - Get featured products
- `GET /products/:id` - Get single product
- `POST /products` - Create product (admin only)
- `PATCH /products/:id` - Update product (admin only)
- `DELETE /products/:id` - Delete product (admin only)

### Category Endpoints
- `GET /categories` - Get all categories
- `GET /categories/:id` - Get single category
- `POST /categories` - Create category (admin only)
- `PATCH /categories/:id` - Update category (admin only)
- `DELETE /categories/:id` - Delete category (admin only)

### Cart Endpoints
- `GET /cart` - Get current cart
- `POST /cart/items` - Add item to cart
- `PATCH /cart/items/:productId` - Update cart item quantity
- `DELETE /cart/items/:productId` - Remove item from cart
- `DELETE /cart` - Clear cart
- `POST /cart/coupons` - Apply coupon
- `DELETE /cart/coupons/:code` - Remove coupon

### Order Endpoints
- `GET /orders` - Get user orders
- `GET /orders/:id` - Get single order
- `POST /orders` - Create order (checkout)
- `PATCH /orders/:id/cancel` - Cancel order
- `GET /orders/admin/all` - Get all orders (admin only)
- `PATCH /orders/:id` - Update order (admin only)

## 📋 Default Accounts

After seeding, you can use these accounts:

**Admin Account:**
- Email: `admin@shoppingcart.com`
- Password: `admin123`

**Regular User:**
- Email: `john@example.com`
- Password: `user123`

## 🗂️ Project Structure

```
shopping-cart-system/
├── config/                 # Configuration files
│   ├── auth.js             # Passport authentication strategies
│   └── database.js         # MongoDB connection setup
├── middleware/             # Express middleware
│   └── auth.js             # Authentication & authorization middleware
├── models/                 # Mongoose models
│   ├── User.js             # User model with multi-auth support
│   ├── Category.js         # Product category model
│   ├── Product.js          # Product model with inventory
│   ├── Cart.js             # Shopping cart model
│   ├── Order.js            # Order model with status tracking
│   └── index.js            # Model exports
├── routes/                 # Express routes
│   ├── auth.js             # Authentication routes
│   ├── products.js         # Product CRUD routes
│   ├── categories.js       # Category CRUD routes
│   ├── cart.js             # Shopping cart routes
│   └── orders.js           # Order management routes
├── scripts/                # Utility scripts
│   └── seedDatabase.js     # Database seeding script
├── uploads/                # File upload storage
├── public/                 # Static files
├── views/                  # EJS templates (for future frontend)
├── server.js              # Main application entry point
├── package.json           # Dependencies and scripts
└── README.md              # This file
```

## 🔧 Development

### Available Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm run seed` - Seed database with sample data
- `npm test` - Run tests (not implemented yet)

### Environment Variables

See `.env.example` for all available environment variables and their descriptions.

## 🔒 Security Features

- **Password Security**: Bcrypt hashing with salt rounds
- **JWT Tokens**: Secure token-based authentication
- **Rate Limiting**: Protection against brute force attacks
- **Input Validation**: Comprehensive validation using express-validator
- **SQL Injection Protection**: MongoDB's native protection
- **XSS Protection**: Helmet.js security headers
- **CSRF Protection**: Built-in CSRF token support

## 🚀 Production Deployment

### Environment Setup
1. Set `NODE_ENV=production`
2. Use a secure session secret and JWT secret
3. Configure proper CORS origins
4. Set up MongoDB with authentication
5. Configure reverse proxy (nginx/Apache)
6. Set up SSL certificates

### Performance Optimization
- Enable compression middleware
- Use CDN for static assets
- Implement caching strategies
- Monitor with APM tools
- Set up proper logging

## 📝 API Usage Examples

### Register a new user
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Jane",
    "lastName": "Doe", 
    "email": "jane@example.com",
    "password": "SecurePass123!",
    "passwordConfirm": "SecurePass123!"
  }'
```

### Add item to cart
```bash
curl -X POST http://localhost:3000/api/cart/items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "productId": "PRODUCT_ID",
    "quantity": 2
  }'
```

### Get products with filters
```bash
curl "http://localhost:3000/api/products?category=CATEGORY_ID&minPrice=10&maxPrice=50&sort=price-low-high"
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🔮 Future Enhancements

- [ ] Frontend React/Vue.js application
- [ ] Real-time order tracking with WebSockets
- [ ] Advanced reporting and analytics
- [ ] Multi-language support
- [ ] Email notifications
- [ ] Payment gateway integration
- [ ] Product reviews and ratings
- [ ] Wishlist functionality
- [ ] Advanced inventory management
- [ ] Mobile app (React Native/Flutter)

## 📦 Publish to GitHub

You can add this project to GitHub with these steps (replace placeholders with your values):

```bash
# Initialize git if this is a fresh folder (skip if already a git repo)
git init

# Add all files and commit
git add .
git commit -m "feat: initial commit of shopping-cart-system"

# Set the main branch name
git branch -M main

# Add your GitHub remote (replace with your repo URL)
git remote add origin https://github.com/<your-username>/<your-repo>.git

# Push to GitHub
git push -u origin main
```

If the repository already exists and you are updating it:

```bash
git add .
git commit -m "chore: update README and fix database connection + indexes"
git push
```

If using SSH instead of HTTPS, replace the remote with:

```bash
git remote add origin git@github.com:<your-username>/<your-repo>.git
```

## 📞 Support

For support, email support@yourcompany.com or create an issue on GitHub.

---

Made with ❤️ for learning and development purposes.
