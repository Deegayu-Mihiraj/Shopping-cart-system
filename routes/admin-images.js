const express = require('express');
const multer = require('multer');
const path = require('path');
const { requireAdminSession } = require('../middleware/auth');
const HomepageImages = require('../models/HomepageImages');
const Category = require('../models/Category');

const router = express.Router();

// Configure multer for image uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, '../uploads/homepage'));
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: function (req, file, cb) {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'), false);
        }
    },
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// GET - Show image management page
router.get('/', async (req, res) => {
    try {
        const images = await HomepageImages.getImages();
        const categories = await Category.find({ isActive: true }).sort({ name: 1 });
        
        res.render('admin/homepage-images', {
            title: 'Manage Homepage Images',
            images,
            categories
        });
    } catch (error) {
        console.error('Error loading homepage images:', error);
        req.flash('error', 'Error loading images');
        res.redirect('/admin');
    }
});

// POST - Update hero background
router.post('/hero', upload.single('heroImage'), async (req, res) => {
    try {
        const images = await HomepageImages.getImages();
        
        if (req.file) {
            images.heroBackground = `/uploads/homepage/${req.file.filename}`;
            await images.save();
            req.flash('success', 'Hero background updated successfully!');
        } else {
            req.flash('error', 'Please select an image file');
        }
    } catch (error) {
        console.error('Error updating hero image:', error);
        req.flash('error', 'Error updating hero image');
    }
    
    res.redirect('/admin/images');
});

// POST - Update testimonial image
router.post('/testimonial/:index', upload.single('testimonialImage'), async (req, res) => {
    try {
        const images = await HomepageImages.getImages();
        const index = parseInt(req.params.index);
        
        if (req.file) {
            // Ensure testimonialImages array has enough elements
            while (images.testimonialImages.length <= index) {
                images.testimonialImages.push({ url: '/images/avatar-placeholder.jpg', name: 'Customer' });
            }
            
            images.testimonialImages[index].url = `/uploads/homepage/${req.file.filename}`;
            if (req.body.name) {
                images.testimonialImages[index].name = req.body.name;
            }
            
            await images.save();
            req.flash('success', 'Testimonial image updated successfully!');
        } else {
            req.flash('error', 'Please select an image file');
        }
    } catch (error) {
        console.error('Error updating testimonial image:', error);
        req.flash('error', 'Error updating testimonial image');
    }
    
    res.redirect('/admin/images');
});


// POST - Update category image
router.post('/category/:id', upload.single('categoryImage'), async (req, res) => {
    try {
        const images = await HomepageImages.getImages();
        const categoryId = req.params.id;
        
        if (req.file) {
            // Find existing category image or create new one
            let categoryImage = images.categoryImages.find(img => img.categoryId.toString() === categoryId);
            
            if (categoryImage) {
                categoryImage.url = `/uploads/homepage/${req.file.filename}`;
            } else {
                images.categoryImages.push({
                    categoryId: categoryId,
                    url: `/uploads/homepage/${req.file.filename}`
                });
            }
            
            await images.save();
            req.flash('success', 'Category image updated successfully!');
        } else {
            req.flash('error', 'Please select an image file');
        }
    } catch (error) {
        console.error('Error updating category image:', error);
        req.flash('error', 'Error updating category image');
    }
    
    res.redirect('/admin/images');
});

module.exports = router;
