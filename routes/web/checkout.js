const express = require('express');
const { isLoggedIn } = require('../../middleware/auth');
const Cart = require('../../models/Cart');
const Order = require('../../models/Order');

const router = express.Router();

// GET /checkout - Checkout Page
router.get('/', async (req, res) => {
    try {
        const userId = req.user ? req.user._id : null;
        const sessionId = req.session.id;
        
        // Find active cart
        let cart = null;
        if (userId || sessionId) {
            cart = await Cart.findActiveCart(userId, sessionId);
        }
        
        // Redirect to cart if no items
        if (!cart || cart.items.length === 0) {
            req.flash('error', 'Your cart is empty. Add some items before checkout.');
            return res.redirect('/cart');
        }
        
        // Calculate totals
        const totals = cart.totals;
        
        res.render('checkout', {
            title: 'Checkout',
            isCheckout: true,
            cart: cart,
            cartItems: cart.items,
            totals: totals,
            itemCount: cart.itemCount,
            user: req.user,
            shippingAddress: req.user ? {
                firstName: req.user.firstName || '',
                lastName: req.user.lastName || '',
                email: req.user.email || '',
                phone: req.user.phone || '',
                address: req.user.address?.street || '',
                city: req.user.address?.city || '',
                state: req.user.address?.state || '',
                zipCode: req.user.address?.zipCode || '',
                country: req.user.address?.country || 'US'
            } : {}
        });
        
    } catch (error) {
        console.error('Checkout page error:', error);
        res.status(500).render('error', {
            title: 'Error',
            message: 'Sorry, we could not load the checkout page. Please try again.'
        });
    }
});

// POST /checkout - Process Order
router.post('/', async (req, res) => {
    try {
        const userId = req.user ? req.user._id : null;
        const sessionId = req.session.id;
        
        // Find active cart
        let cart = null;
        if (userId || sessionId) {
            cart = await Cart.findActiveCart(userId, sessionId);
        }
        
        if (!cart || cart.items.length === 0) {
            req.flash('error', 'Your cart is empty.');
            return res.redirect('/cart');
        }
        
        // Extract form data
        const {
            // Shipping Information
            firstName,
            lastName,
            email,
            phone,
            address,
            city,
            state,
            zipCode,
            country = 'US',
            
            // Payment Information
            paymentMethod,
            cardNumber,
            expiryDate,
            cvv,
            cardName,
            
            // Additional options
            deliveryInstructions,
            saveAddress
        } = req.body;
        
        // Validate required fields
        const requiredFields = ['firstName', 'lastName', 'email', 'address', 'city', 'state', 'zipCode'];
        const missingFields = requiredFields.filter(field => !req.body[field]);
        
        if (missingFields.length > 0) {
            req.flash('error', `Please fill in all required fields: ${missingFields.join(', ')}`);
            return res.redirect('/checkout');
        }
        
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            req.flash('error', 'Please enter a valid email address.');
            return res.redirect('/checkout');
        }
        
        // Process payment (mock implementation)
        const paymentResult = await processPayment({
            amount: cart.totals.total,
            paymentMethod,
            cardNumber: cardNumber ? cardNumber.replace(/\s/g, '').slice(-4) : null, // Only store last 4 digits
            cardName
        });
        
        if (!paymentResult.success) {
            req.flash('error', paymentResult.error || 'Payment processing failed. Please try again.');
            return res.redirect('/checkout');
        }
        
        // Create order
        const orderData = {
            orderNumber: generateOrderNumber(),
            user: userId,
            sessionId: userId ? undefined : sessionId,
            items: cart.items.map(item => ({
                product: item.product._id,
                productSnapshot: {
                    name: item.product.name,
                    price: item.product.price,
                    images: item.product.images
                },
                quantity: item.quantity,
                price: item.product.price,
                subtotal: item.subtotal
            })),
            shippingAddress: {
                firstName,
                lastName,
                email,
                phone,
                street: address,
                city,
                state,
                zipCode,
                country
            },
            totals: cart.totals,
            paymentMethod: paymentMethod,
            paymentDetails: {
                transactionId: paymentResult.transactionId,
                cardLast4: paymentResult.cardLast4,
                paymentStatus: 'completed'
            },
            deliveryInstructions: deliveryInstructions || '',
            status: 'confirmed',
            trackingNumber: generateTrackingNumber()
        };
        
        const order = new Order(orderData);
        await order.save();
        
        // Update product inventory
        for (const item of cart.items) {
            await item.product.updateStock(item.quantity, 'subtract');
        }
        
        // Clear cart
        await Cart.findByIdAndDelete(cart._id);
        
        // Save address to user profile if requested and user is logged in
        if (saveAddress && req.user) {
            req.user.address = {
                street: address,
                city,
                state,
                zipCode,
                country
            };
            if (!req.user.phone) {
                req.user.phone = phone;
            }
            await req.user.save();
        }
        
        // Set success message and redirect to order confirmation
        req.flash('success', 'Order placed successfully!');
        res.redirect(`/orders/${order._id}`);
        
    } catch (error) {
        console.error('Checkout process error:', error);
        req.flash('error', 'An error occurred while processing your order. Please try again.');
        res.redirect('/checkout');
    }
});

// Mock payment processing function
async function processPayment({ amount, paymentMethod, cardNumber, cardName }) {
    // In a real application, this would integrate with Stripe, PayPal, etc.
    
    // Simulate payment processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock validation - reject if amount is 0 or negative
    if (amount <= 0) {
        return {
            success: false,
            error: 'Invalid payment amount'
        };
    }
    
    // Mock card validation
    if (paymentMethod === 'credit_card') {
        if (!cardNumber || cardNumber.length < 4) {
            return {
                success: false,
                error: 'Invalid card number'
            };
        }
        
        if (!cardName || cardName.trim().length === 0) {
            return {
                success: false,
                error: 'Card holder name is required'
            };
        }
    }
    
    // Simulate successful payment
    return {
        success: true,
        transactionId: 'TXN_' + Date.now() + Math.random().toString(36).substr(2, 9).toUpperCase(),
        cardLast4: cardNumber || '****'
    };
}

// Generate unique order number
function generateOrderNumber() {
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substr(2, 6).toUpperCase();
    return `ORD-${timestamp.slice(-6)}-${random}`;
}

// Generate tracking number
function generateTrackingNumber() {
    const prefix = 'SC'; // ShopCart
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.random().toString(36).substr(2, 4).toUpperCase();
    return `${prefix}${timestamp}${random}`;
}

module.exports = router;
