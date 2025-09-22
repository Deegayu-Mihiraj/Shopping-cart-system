const express = require('express');
const { requireAdminSession } = require('../../middleware/auth');
const User = require('../../models/User');
const Order = require('../../models/Order');

const router = express.Router();

// Note: Admin authentication is applied in the main admin router

// GET /admin/users - Users Management Page
router.get('/', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = 20;
        const skip = (page - 1) * limit;

        const search = req.query.search || '';
        const role = req.query.role || '';
        const status = req.query.status || '';
        const sort = req.query.sort || 'createdAt';
        const order = req.query.order || 'desc';

        // Build query
        const query = {};
        if (search) {
            query.$or = [
                { firstName: { $regex: search, $options: 'i' } },
                { lastName: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }
        if (role) query.role = role;
        if (status === 'active') query.isActive = { $ne: false };
        if (status === 'inactive') query.isActive = false;

        // Build sort options
        const sortOptions = {};
        sortOptions[sort] = order === 'asc' ? 1 : -1;

        const users = await User.find(query)
            .sort(sortOptions)
            .limit(limit)
            .skip(skip)
            .select('-password'); // Exclude password from results

        const total = await User.countDocuments(query);
        const totalPages = Math.ceil(total / limit);

        // Get user statistics
        const stats = {
            totalUsers: await User.countDocuments(),
            totalAdmins: await User.countDocuments({ role: 'admin' }),
            totalCustomers: await User.countDocuments({ role: 'user' }),
            activeUsers: await User.countDocuments({ lastLoginAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }),
            newUsersThisMonth: await User.countDocuments({ 
                createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } 
            }),
            inactiveUsers: await User.countDocuments({ isActive: false })
        };

        // Get user order counts
        const usersWithOrderCounts = await Promise.all(users.map(async (user) => {
            const orderCount = await Order.countDocuments({ customer: user._id });
            const totalSpent = await Order.aggregate([
                { $match: { customer: user._id } },
                { $group: { _id: null, total: { $sum: '$totals.total' } } }
            ]).then(result => result[0]?.total || 0);
            
            return {
                ...user.toObject(),
                orderCount,
                totalSpent
            };
        }));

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
        if (role) queryParams.set('role', role);
        if (status) queryParams.set('status', status);
        if (sort && sort !== 'createdAt') queryParams.set('sort', sort);
        if (order && order !== 'desc') queryParams.set('order', order);

        res.render('admin/users/list', {
            pageTitle: 'User Management',
            isUsers: true,
            users: usersWithOrderCounts,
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
                role,
                status,
                sort,
                order
            },
            queryString: queryParams.toString()
        });

    } catch (error) {
        console.error('Admin users list error:', error);
        req.flash('error', 'Error loading users list');
        res.redirect('/admin');
    }
});

// GET /admin/users/:id - View User Details
router.get('/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-password');
        
        if (!user) {
            req.flash('error', 'User not found');
            return res.redirect('/admin/users');
        }

        // Get user's orders
        const orders = await Order.find({ customer: user._id })
            .sort({ createdAt: -1 })
            .limit(10);

        // Get user statistics
        const userStats = {
            totalOrders: await Order.countDocuments({ customer: user._id }),
            totalSpent: await Order.aggregate([
                { $match: { customer: user._id } },
                { $group: { _id: null, total: { $sum: '$totals.total' } } }
            ]).then(result => result[0]?.total || 0),
            averageOrderValue: await Order.aggregate([
                { $match: { customer: user._id } },
                { $group: { _id: null, average: { $avg: '$totals.total' } } }
            ]).then(result => result[0]?.average || 0),
            lastOrderDate: await Order.findOne({ customer: user._id }, { createdAt: 1 })
                .sort({ createdAt: -1 })
                .then(order => order?.createdAt || null)
        };

        res.render('admin/users/detail', {
            pageTitle: `User: ${user.firstName} ${user.lastName}`,
            isUsers: true,
            user,
            orders,
            userStats
        });

    } catch (error) {
        console.error('Admin user detail error:', error);
        req.flash('error', 'Error loading user details');
        res.redirect('/admin/users');
    }
});

// POST /admin/users/:id/toggle-status - Toggle User Active Status
router.post('/:id/toggle-status', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Don't allow deactivating other admins
        if (user.role === 'admin' && user._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Cannot modify other admin accounts' });
        }

        // Don't allow deactivating self
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Cannot deactivate your own account' });
        }

        user.isActive = !user.isActive;
        await user.save();

        const action = user.isActive ? 'activated' : 'deactivated';
        
        if (req.accepts('json')) {
            res.json({ 
                success: true, 
                message: `User ${action} successfully`,
                isActive: user.isActive
            });
        } else {
            req.flash('success', `User ${action} successfully`);
            res.redirect('/admin/users');
        }

    } catch (error) {
        console.error('Toggle user status error:', error);
        if (req.accepts('json')) {
            res.status(500).json({ success: false, message: 'Error updating user status' });
        } else {
            req.flash('error', 'Error updating user status');
            res.redirect('/admin/users');
        }
    }
});

// POST /admin/users/:id/change-role - Change User Role
router.post('/:id/change-role', async (req, res) => {
    try {
        const { role } = req.body;
        
        if (!['user', 'admin'].includes(role)) {
            return res.status(400).json({ success: false, message: 'Invalid role' });
        }

        const user = await User.findById(req.params.id);
        
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Don't allow modifying own role
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Cannot modify your own role' });
        }

        user.role = role;
        await user.save();

        if (req.accepts('json')) {
            res.json({ 
                success: true, 
                message: `User role updated to ${role}`,
                role: user.role
            });
        } else {
            req.flash('success', `User role updated to ${role}`);
            res.redirect(`/admin/users/${user._id}`);
        }

    } catch (error) {
        console.error('Change user role error:', error);
        if (req.accepts('json')) {
            res.status(500).json({ success: false, message: 'Error updating user role' });
        } else {
            req.flash('error', 'Error updating user role');
            res.redirect('/admin/users');
        }
    }
});

// DELETE /admin/users/:id - Delete User (soft delete)
router.delete('/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Don't allow deleting admins
        if (user.role === 'admin') {
            return res.status(403).json({ success: false, message: 'Cannot delete admin accounts' });
        }

        // Don't allow deleting self
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Cannot delete your own account' });
        }

        // Soft delete - just mark as inactive and add deletion info
        user.isActive = false;
        user.deletedAt = new Date();
        user.deletedBy = req.user._id;
        await user.save();

        if (req.accepts('json')) {
            res.json({ success: true, message: 'User deleted successfully' });
        } else {
            req.flash('success', 'User deleted successfully');
            res.redirect('/admin/users');
        }

    } catch (error) {
        console.error('Delete user error:', error);
        if (req.accepts('json')) {
            res.status(500).json({ success: false, message: 'Error deleting user' });
        } else {
            req.flash('error', 'Error deleting user');
            res.redirect('/admin/users');
        }
    }
});

// POST /admin/users/bulk-action - Bulk Actions on Users
router.post('/bulk-action', async (req, res) => {
    try {
        const { action, userIds } = req.body;
        
        if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
            return res.status(400).json({ success: false, message: 'No users selected' });
        }

        // Don't allow bulk actions on admins or self
        const users = await User.find({ 
            _id: { $in: userIds },
            role: { $ne: 'admin' },
            _id: { $ne: req.user._id }
        });

        if (users.length === 0) {
            return res.status(400).json({ success: false, message: 'No valid users selected for this action' });
        }

        let updatedCount = 0;
        
        switch (action) {
            case 'activate':
                await User.updateMany(
                    { _id: { $in: users.map(u => u._id) } },
                    { $set: { isActive: true } }
                );
                updatedCount = users.length;
                break;
                
            case 'deactivate':
                await User.updateMany(
                    { _id: { $in: users.map(u => u._id) } },
                    { $set: { isActive: false } }
                );
                updatedCount = users.length;
                break;
                
            case 'delete':
                await User.updateMany(
                    { _id: { $in: users.map(u => u._id) } },
                    { 
                        $set: { 
                            isActive: false,
                            deletedAt: new Date(),
                            deletedBy: req.user._id
                        } 
                    }
                );
                updatedCount = users.length;
                break;
                
            default:
                return res.status(400).json({ success: false, message: 'Invalid action' });
        }

        res.json({ 
            success: true, 
            message: `${updatedCount} user${updatedCount !== 1 ? 's' : ''} ${action}d successfully`,
            updatedCount
        });

    } catch (error) {
        console.error('Bulk user action error:', error);
        res.status(500).json({ success: false, message: 'Error performing bulk action' });
    }
});

module.exports = router;
