const express = require('express');
const { requireAdminSession } = require('../../middleware/auth');
const Order = require('../../models/Order');
const User = require('../../models/User');

const router = express.Router();

// Note: Admin authentication is applied in the main admin router

// GET /admin/orders - Orders Management Page
router.get('/', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = 20;
        const skip = (page - 1) * limit;

        const search = req.query.search || '';
        const status = req.query.status || '';
        const dateFrom = req.query.dateFrom || '';
        const dateTo = req.query.dateTo || '';
        const sort = req.query.sort || 'createdAt';
        const order = req.query.order || 'desc';

        // Build query
        const query = {};
        if (search) {
            query.$or = [
                { orderNumber: { $regex: search, $options: 'i' } },
                { 'shippingAddress.firstName': { $regex: search, $options: 'i' } },
                { 'shippingAddress.lastName': { $regex: search, $options: 'i' } },
                { 'shippingAddress.email': { $regex: search, $options: 'i' } }
            ];
        }
        if (status) query.status = status;
        
        // Date range filter
        if (dateFrom || dateTo) {
            query.createdAt = {};
            if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
            if (dateTo) query.createdAt.$lte = new Date(dateTo + 'T23:59:59.999Z');
        }

        // Build sort options
        const sortOptions = {};
        if (sort === 'total') {
            sortOptions['totals.total'] = order === 'asc' ? 1 : -1;
        } else {
            sortOptions[sort] = order === 'asc' ? 1 : -1;
        }

        const orders = await Order.find(query)
            .populate('customer', 'firstName lastName email')
            .populate('items.product', 'name images')
            .sort(sortOptions)
            .limit(limit)
            .skip(skip);

        const total = await Order.countDocuments(query);
        const totalPages = Math.ceil(total / limit);

        // Get order statistics
        const stats = {
            totalOrders: await Order.countDocuments(),
            pendingOrders: await Order.countDocuments({ status: 'confirmed' }),
            processingOrders: await Order.countDocuments({ status: 'processing' }),
            shippedOrders: await Order.countDocuments({ status: 'shipped' }),
            deliveredOrders: await Order.countDocuments({ status: 'delivered' }),
            cancelledOrders: await Order.countDocuments({ status: 'cancelled' }),
            totalRevenue: await Order.aggregate([
                { $match: { status: { $nin: ['cancelled'] } } },
                { $group: { _id: null, total: { $sum: '$totals.total' } } }
            ]).then(result => result[0]?.total || 0),
            averageOrderValue: await Order.aggregate([
                { $match: { status: { $nin: ['cancelled'] } } },
                { $group: { _id: null, average: { $avg: '$totals.total' } } }
            ]).then(result => result[0]?.average || 0),
            todaysOrders: await Order.countDocuments({
                createdAt: {
                    $gte: new Date(new Date().setHours(0, 0, 0, 0)),
                    $lte: new Date(new Date().setHours(23, 59, 59, 999))
                }
            }),
            monthlyRevenue: await Order.aggregate([
                { 
                    $match: { 
                        status: { $nin: ['cancelled'] },
                        createdAt: { 
                            $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
                            $lt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
                        }
                    }
                },
                { $group: { _id: null, total: { $sum: '$totals.total' } } }
            ]).then(result => result[0]?.total || 0)
        };

        // Generate pagination pages array
        const pages = [];
        const maxPagesToShow = 5;
        let startPage = Math.max(1, page - Math.floor(maxPagesToShow / 2));
        let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
        
        if (endPage - startPage < maxPagesToShow - 1) {
            startPage = Math.max(1, endPage - maxPagesToShow + 1);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            pages.push({
                page: i,
                isCurrent: i === page
            });
        }

        // Build query string for pagination links
        const queryParams = new URLSearchParams();
        if (search) queryParams.set('search', search);
        if (status) queryParams.set('status', status);
        if (dateFrom) queryParams.set('dateFrom', dateFrom);
        if (dateTo) queryParams.set('dateTo', dateTo);
        if (sort && sort !== 'createdAt') queryParams.set('sort', sort);
        if (order && order !== 'desc') queryParams.set('order', order);

        res.render('admin/orders/list', {
            pageTitle: 'Order Management',
            isOrders: true,
            orders,
            stats,
            pagination: {
                current: page,
                total: totalPages,
                hasNext: page < totalPages,
                hasPrev: page > 1,
                next: page + 1,
                prev: page - 1,
                startItem: skip + 1,
                endItem: Math.min(skip + limit, total),
                totalItems: total,
                pages
            },
            filters: {
                search,
                status,
                dateFrom,
                dateTo,
                sort,
                order
            },
            queryString: queryParams.toString()
        });

    } catch (error) {
        console.error('Admin orders list error:', error);
        req.flash('error', 'Error loading orders list');
        res.redirect('/admin');
    }
});

// GET /admin/orders/:id - View Order Details
router.get('/:id', async (req, res) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('customer', 'firstName lastName email phone')
            .populate('items.product', 'name images inventory');
        
        if (!order) {
            req.flash('error', 'Order not found');
            return res.redirect('/admin/orders');
        }

        // Calculate estimated delivery date
        const estimatedDeliveryDate = new Date(order.createdAt);
        estimatedDeliveryDate.setDate(estimatedDeliveryDate.getDate() + 7);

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

        res.render('admin/orders/detail', {
            pageTitle: `Order ${order.orderNumber}`,
            isOrders: true,
            order,
            estimatedDeliveryDate,
            timeline
        });

    } catch (error) {
        console.error('Admin order detail error:', error);
        req.flash('error', 'Error loading order details');
        res.redirect('/admin/orders');
    }
});

// POST /admin/orders/:id/update-status - Update Order Status
router.post('/:id/update-status', async (req, res) => {
    try {
        const { status } = req.body;
        
        const validStatuses = ['confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid status' });
        }

        const order = await Order.findById(req.params.id);
        
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }

        // Update order status
        order.status = status;
        
        // Add status-specific updates
        if (status === 'shipped' && !order.shippedAt) {
            order.shippedAt = new Date();
        }
        if (status === 'delivered' && !order.deliveredAt) {
            order.deliveredAt = new Date();
        }
        if (status === 'cancelled' && !order.cancelledAt) {
            order.cancelledAt = new Date();
            order.cancellationReason = 'Cancelled by admin';
            
            // Restore product inventory if cancelled
            for (const item of order.items) {
                if (item.product) {
                    await item.product.updateStock(item.quantity, 'add');
                }
            }
        }
        
        await order.save();

        if (req.accepts('json')) {
            res.json({ 
                success: true, 
                message: `Order status updated to ${status}`,
                status: order.status
            });
        } else {
            req.flash('success', `Order status updated to ${status}`);
            res.redirect(`/admin/orders/${order._id}`);
        }

    } catch (error) {
        console.error('Update order status error:', error);
        if (req.accepts('json')) {
            res.status(500).json({ success: false, message: 'Error updating order status' });
        } else {
            req.flash('error', 'Error updating order status');
            res.redirect('/admin/orders');
        }
    }
});

// POST /admin/orders/:id/update-tracking - Update Tracking Number
router.post('/:id/update-tracking', async (req, res) => {
    try {
        const { trackingNumber } = req.body;
        
        if (!trackingNumber || trackingNumber.trim().length === 0) {
            return res.status(400).json({ success: false, message: 'Tracking number is required' });
        }

        const order = await Order.findById(req.params.id);
        
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }

        order.trackingNumber = trackingNumber.trim();
        
        // Automatically update status to shipped if not already
        if (order.status === 'processing' || order.status === 'confirmed') {
            order.status = 'shipped';
            order.shippedAt = new Date();
        }
        
        await order.save();

        if (req.accepts('json')) {
            res.json({ 
                success: true, 
                message: 'Tracking number updated successfully',
                trackingNumber: order.trackingNumber
            });
        } else {
            req.flash('success', 'Tracking number updated successfully');
            res.redirect(`/admin/orders/${order._id}`);
        }

    } catch (error) {
        console.error('Update tracking number error:', error);
        if (req.accepts('json')) {
            res.status(500).json({ success: false, message: 'Error updating tracking number' });
        } else {
            req.flash('error', 'Error updating tracking number');
            res.redirect('/admin/orders');
        }
    }
});

// POST /admin/orders/bulk-action - Bulk Actions on Orders
router.post('/bulk-action', async (req, res) => {
    try {
        const { action, orderIds } = req.body;
        
        if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
            return res.status(400).json({ success: false, message: 'No orders selected' });
        }

        const orders = await Order.find({ _id: { $in: orderIds } });

        if (orders.length === 0) {
            return res.status(400).json({ success: false, message: 'No valid orders found' });
        }

        let updatedCount = 0;
        
        switch (action) {
            case 'mark-processing':
                await Order.updateMany(
                    { 
                        _id: { $in: orderIds },
                        status: { $in: ['confirmed'] }
                    },
                    { $set: { status: 'processing' } }
                );
                updatedCount = await Order.countDocuments({ 
                    _id: { $in: orderIds },
                    status: 'processing'
                });
                break;
                
            case 'mark-shipped':
                await Order.updateMany(
                    { 
                        _id: { $in: orderIds },
                        status: { $in: ['confirmed', 'processing'] }
                    },
                    { 
                        $set: { 
                            status: 'shipped',
                            shippedAt: new Date()
                        } 
                    }
                );
                updatedCount = await Order.countDocuments({ 
                    _id: { $in: orderIds },
                    status: 'shipped'
                });
                break;
                
            case 'mark-delivered':
                await Order.updateMany(
                    { 
                        _id: { $in: orderIds },
                        status: { $in: ['shipped'] }
                    },
                    { 
                        $set: { 
                            status: 'delivered',
                            deliveredAt: new Date()
                        } 
                    }
                );
                updatedCount = await Order.countDocuments({ 
                    _id: { $in: orderIds },
                    status: 'delivered'
                });
                break;
                
            default:
                return res.status(400).json({ success: false, message: 'Invalid action' });
        }

        res.json({ 
            success: true, 
            message: `${updatedCount} order${updatedCount !== 1 ? 's' : ''} updated successfully`,
            updatedCount
        });

    } catch (error) {
        console.error('Bulk order action error:', error);
        res.status(500).json({ success: false, message: 'Error performing bulk action' });
    }
});

// GET /admin/orders/export - Export Orders Data
router.get('/export', async (req, res) => {
    try {
        const { format = 'csv', status, dateFrom, dateTo } = req.query;
        
        // Build query for export
        const query = {};
        if (status) query.status = status;
        if (dateFrom || dateTo) {
            query.createdAt = {};
            if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
            if (dateTo) query.createdAt.$lte = new Date(dateTo + 'T23:59:59.999Z');
        }

        const orders = await Order.find(query)
            .populate('user', 'firstName lastName email')
            .sort({ createdAt: -1 });

        if (format === 'csv') {
            // Generate CSV
            const csvHeaders = [
                'Order Number', 'Customer Name', 'Email', 'Status', 'Total', 
                'Created Date', 'Shipping Address', 'Items Count'
            ];
            
            const csvRows = orders.map(order => [
                order.orderNumber,
                `${order.shippingAddress.firstName} ${order.shippingAddress.lastName}`,
                order.shippingAddress.email,
                order.status,
                order.totals.total,
                order.createdAt.toISOString().split('T')[0],
                `${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.state}`,
                order.items.length
            ]);

            const csvContent = [csvHeaders, ...csvRows]
                .map(row => row.map(cell => `"${cell}"`).join(','))
                .join('\n');

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename=orders-export.csv');
            res.send(csvContent);
        } else {
            // Return JSON
            res.json({
                success: true,
                orders: orders.map(order => ({
                    orderNumber: order.orderNumber,
                    customer: {
                        name: `${order.shippingAddress.firstName} ${order.shippingAddress.lastName}`,
                        email: order.shippingAddress.email
                    },
                    status: order.status,
                    total: order.totals.total,
                    createdAt: order.createdAt,
                    itemsCount: order.items.length
                })),
                count: orders.length
            });
        }

    } catch (error) {
        console.error('Export orders error:', error);
        res.status(500).json({ success: false, message: 'Error exporting orders' });
    }
});

module.exports = router;
