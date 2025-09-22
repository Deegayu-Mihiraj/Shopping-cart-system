const mongoose = require('mongoose');

const homepageImagesSchema = new mongoose.Schema({
    heroBackground: {
        type: String,
        default: '/images/hero-bg.jpg'
    },
    testimonialImages: [{
        url: {
            type: String,
            default: '/images/avatar-placeholder.jpg'
        },
        name: {
            type: String,
            default: 'Customer'
        }
    }],
    categoryImages: [{
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Category'
        },
        url: {
            type: String,
            default: '/images/category-placeholder.svg'
        }
    }]
}, {
    timestamps: true
});

// Static method to get or create homepage images
homepageImagesSchema.statics.getImages = async function() {
    let images = await this.findOne();
    
    if (!images) {
        images = new this({
            heroBackground: '/images/hero-bg.jpg',
            testimonialImages: [
                { url: '/images/testimonial-1.jpg', name: 'Sarah Johnson' },
                { url: '/images/testimonial-2.jpg', name: 'Mike Chen' },
                { url: '/images/testimonial-3.jpg', name: 'Emily Davis' }
            ]
        });
        await images.save();
    }
    
    return images;
};

module.exports = mongoose.model('HomepageImages', homepageImagesSchema);
