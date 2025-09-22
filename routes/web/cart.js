const express = require('express');
const { isLoggedIn } = require('../../middleware/auth');
const Cart = require('../../models/Cart');

const router = express.Router();

// GET /cart - Shopping Cart Page
router.get('/', async (req, res) => {
    try {
        const userId = req.user ? req.user._id : null;
        const sessionId = req.session.id;
        
        let cart = null;
        let cartItems = [];
        let totals = {
            subtotal: 0,
            discount: 0,
            tax: 0,
            shipping: 0,
            total: 0
        };
        
        if (userId || sessionId) {
            cart = await Cart.findActiveCart(userId, sessionId);
            
            if (cart) {
                cartItems = cart.items;
                totals = cart.totals;
            }
        }
        
        res.render('cart', {
            title: 'Shopping Cart',
            isCart: true,
            cart: cart,
            cartItems: cartItems,
            totals: totals,
            isEmpty: !cart || cart.items.length === 0,
            itemCount: cart ? cart.itemCount : 0,
            user: req.user
        });
        
    } catch (error) {
        console.error('Cart page error:', error);
        res.status(500).render('error', {
            title: 'Error',
            message: 'Sorry, we could not load your cart. Please try again.'
        });
    }
});

module.exports = router;
