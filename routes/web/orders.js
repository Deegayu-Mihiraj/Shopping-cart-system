const express = require('express');
const { isLoggedIn } = require('../../middleware/auth');
const Order = require('../../models/Order');

const router = express.Router();

// GET /orders - My Orders Page (requires login)
router.get('/', isLoggedIn, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = 10;
        const skip = (page - 1) * limit;
        
        // Find user's orders
        const [orders, totalCount] = await Promise.all([
            Order.find({ user: req.user._id })
                .populate('items.product', 'name images')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Order.countDocuments({ user: req.user._id })
        ]);
        
        // Pagination
        const totalPages = Math.ceil(totalCount / limit);
        const pagination = {
            current: page,
            total: totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1,
            next: page < totalPages ? page + 1 : null,
            prev: page > 1 ? page - 1 : null,
            pages: Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const start = Math.max(1, page - 2);
                return start + i;
            }).filter(p => p <= totalPages)
        };
        
        res.render('orders/index', {
            title: 'My Orders',
            isOrders: true,
            orders,
            pagination,
            totalCount,
            user: req.user
        });
        
    } catch (error) {
        console.error('Orders page error:', error);
        req.flash('error', 'Unable to load your orders.');
        res.status(500).render('error', {
            title: 'Error',
            message: 'Unable to load your orders. Please try again later.'
        });
    }
});

// GET /orders/:id - Single Order Details Page
router.get('/:id', async (req, res) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('items.product', 'name images');
        
        if (!order) {
            req.flash('error', 'Order not found.');
            return res.status(404).render('error', {
                title: 'Order Not Found',
                message: 'The order you are looking for does not exist.'
            });
        }
        
        // Check if user can view this order
        const canView = !req.user ? 
            // Guest users can view using session ID
            order.sessionId === req.session.id :
            // Logged in users can view their orders
            order.user && order.user.toString() === req.user._id.toString();
            
        if (!canView) {
            req.flash('error', 'You do not have permission to view this order.');
            return res.status(403).render('error', {
                title: 'Access Denied',
                message: 'You do not have permission to view this order.'
            });
        }
        
        // Calculate estimated delivery date (mock - normally from shipping provider)
        const estimatedDeliveryDate = new Date(order.createdAt);
        estimatedDeliveryDate.setDate(estimatedDeliveryDate.getDate() + 7); // 7 days from order
        
        // Order timeline
        const timeline = [
            {
                status: 'confirmed',
                label: 'Order Confirmed',
                date: order.createdAt,
                completed: true,
                icon: 'fas fa-check-circle'
            },
            {
                status: 'processing',
                label: 'Processing',
                date: order.status === 'processing' ? new Date() : null,
                completed: ['processing', 'shipped', 'delivered'].includes(order.status),
                icon: 'fas fa-cogs'
            },
            {
                status: 'shipped',
                label: 'Shipped',
                date: order.status === 'shipped' ? new Date() : null,
                completed: ['shipped', 'delivered'].includes(order.status),
                icon: 'fas fa-shipping-fast'
            },
            {
                status: 'delivered',
                label: 'Delivered',
                date: order.status === 'delivered' ? new Date() : null,
                completed: order.status === 'delivered',
                icon: 'fas fa-home'
            }
        ];
        
        res.render('orders/detail', {
            title: `Order ${order.orderNumber}`,
            order,
            estimatedDeliveryDate,
            timeline,
            user: req.user
        });
        
    } catch (error) {
        console.error('Order detail error:', error);
        
        if (error.name === 'CastError') {
            req.flash('error', 'Invalid order ID.');
            return res.status(400).render('error', {
                title: 'Invalid Order',
                message: 'The order ID provided is not valid.'
            });
        }
        
        req.flash('error', 'Unable to load order details.');
        res.status(500).render('error', {
            title: 'Error',
            message: 'Unable to load order details. Please try again later.'
        });
    }
});

// POST /orders/:id/cancel - Cancel Order
router.post('/:id/cancel', async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);
        
        if (!order) {
            req.flash('error', 'Order not found.');
            return res.redirect('/orders');
        }
        
        // Check if user can cancel this order
        const canCancel = !req.user ? 
            order.sessionId === req.session.id :
            order.user && order.user.toString() === req.user._id.toString();
            
        if (!canCancel) {
            req.flash('error', 'You do not have permission to cancel this order.');
            return res.redirect('/orders');
        }
        
        // Check if order can be cancelled
        if (!['confirmed', 'processing'].includes(order.status)) {
            req.flash('error', 'This order cannot be cancelled as it has already been shipped.');
            return res.redirect(`/orders/${order._id}`);
        }
        
        // Cancel the order
        order.status = 'cancelled';
        order.cancelledAt = new Date();
        order.cancellationReason = req.body.reason || 'Cancelled by customer';
        await order.save();
        
        // Restore product inventory
        for (const item of order.items) {
            if (item.product) {
                await item.product.updateStock(item.quantity, 'add');
            }
        }
        
        req.flash('success', 'Order cancelled successfully. Your refund will be processed within 3-5 business days.');
        res.redirect(`/orders/${order._id}`);
        
    } catch (error) {
        console.error('Order cancellation error:', error);
        req.flash('error', 'Unable to cancel order. Please try again.');
        res.redirect(`/orders/${req.params.id}`);
    }
});

module.exports = router;
