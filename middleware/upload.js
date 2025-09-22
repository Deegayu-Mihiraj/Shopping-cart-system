const { 
    productImageUpload, 
    categoryImageUpload, 
    userAvatarUpload,
    handleUploadError,
    validateUploadedFiles,
    processImage,
    generateImageSizes,
    cleanupTempFiles
} = require('../config/multer');
const path = require('path');

// Middleware to handle product image uploads
const uploadProductImages = (req, res, next) => {
    productImageUpload.array('images', 5)(req, res, (error) => {
        if (error) {
            return handleUploadError(error, req, res, next);
        }
        
        // Process uploaded files
        if (req.files && req.files.length > 0) {
            try {
                const { validFiles, errors } = validateUploadedFiles(req.files);
                
                if (errors.length > 0) {
                    // Clean up uploaded files
                    cleanupTempFiles(req.files.map(f => f.path));
                    return res.status(400).json({
                        success: false,
                        message: 'File validation failed',
                        errors
                    });
                }
                
                req.validFiles = validFiles;
            } catch (validationError) {
                cleanupTempFiles(req.files.map(f => f.path));
                return res.status(400).json({
                    success: false,
                    message: validationError.message
                });
            }
        }
        
        next();
    });
};

// Middleware to handle category image upload
const uploadCategoryImage = (req, res, next) => {
    categoryImageUpload.single('image')(req, res, (error) => {
        if (error) {
            return handleUploadError(error, req, res, next);
        }
        
        if (req.file) {
            try {
                const { validFiles, errors } = validateUploadedFiles([req.file]);
                
                if (errors.length > 0) {
                    cleanupTempFiles([req.file.path]);
                    return res.status(400).json({
                        success: false,
                        message: 'File validation failed',
                        errors
                    });
                }
                
                req.validFile = validFiles[0];
            } catch (validationError) {
                cleanupTempFiles([req.file.path]);
                return res.status(400).json({
                    success: false,
                    message: validationError.message
                });
            }
        }
        
        next();
    });
};

// Middleware to handle user avatar upload
const uploadUserAvatar = (req, res, next) => {
    userAvatarUpload.single('avatar')(req, res, (error) => {
        if (error) {
            return handleUploadError(error, req, res, next);
        }
        
        if (req.file) {
            try {
                const { validFiles, errors } = validateUploadedFiles([req.file]);
                
                if (errors.length > 0) {
                    cleanupTempFiles([req.file.path]);
                    return res.status(400).json({
                        success: false,
                        message: 'File validation failed',
                        errors
                    });
                }
                
                req.validFile = validFiles[0];
            } catch (validationError) {
                cleanupTempFiles([req.file.path]);
                return res.status(400).json({
                    success: false,
                    message: validationError.message
                });
            }
        }
        
        next();
    });
};

// Process and save product images
const processProductImages = async (files, productId) => {
    const processedImages = [];
    const tempFiles = [];
    
    try {
        for (const file of files) {
            tempFiles.push(file.path);
            
            const fileName = `product-${productId}-${Date.now()}${path.extname(file.originalname)}`;
            const outputDir = path.join('uploads', 'products', productId);
            
            // Generate multiple sizes
            const imageSizes = await generateImageSizes(file.path, fileName, outputDir);
            
            // Store relative paths for database
            const imageData = {
                original: `/uploads/products/${productId}/${fileName}`,
                thumb: `/uploads/products/${productId}/${fileName.replace(path.extname(fileName), '_thumb' + path.extname(fileName))}`,
                small: `/uploads/products/${productId}/${fileName.replace(path.extname(fileName), '_small' + path.extname(fileName))}`,
                medium: `/uploads/products/${productId}/${fileName.replace(path.extname(fileName), '_medium' + path.extname(fileName))}`,
                large: `/uploads/products/${productId}/${fileName.replace(path.extname(fileName), '_large' + path.extname(fileName))}`,
                originalName: file.originalname,
                size: file.size,
                mimeType: file.mimetype
            };
            
            processedImages.push(imageData);
        }
        
        // Clean up temporary files
        await cleanupTempFiles(tempFiles);
        
        return processedImages;
    } catch (error) {
        // Clean up all files on error
        await cleanupTempFiles(tempFiles);
        throw error;
    }
};

// Process and save category image
const processCategoryImage = async (file, categoryId) => {
    const tempFiles = [file.path];
    
    try {
        const fileName = `category-${categoryId}-${Date.now()}${path.extname(file.originalname)}`;
        const outputDir = path.join('uploads', 'categories');
        
        // Generate multiple sizes
        const imageSizes = await generateImageSizes(file.path, fileName, outputDir);
        
        const imageData = {
            original: `/uploads/categories/${fileName}`,
            thumb: `/uploads/categories/${fileName.replace(path.extname(fileName), '_thumb' + path.extname(fileName))}`,
            small: `/uploads/categories/${fileName.replace(path.extname(fileName), '_small' + path.extname(fileName))}`,
            medium: `/uploads/categories/${fileName.replace(path.extname(fileName), '_medium' + path.extname(fileName))}`,
            large: `/uploads/categories/${fileName.replace(path.extname(fileName), '_large' + path.extname(fileName))}`,
            originalName: file.originalname,
            size: file.size,
            mimeType: file.mimetype
        };
        
        // Clean up temporary file
        await cleanupTempFiles(tempFiles);
        
        return imageData;
    } catch (error) {
        await cleanupTempFiles(tempFiles);
        throw error;
    }
};

// Process and save user avatar
const processUserAvatar = async (file, userId) => {
    const tempFiles = [file.path];
    
    try {
        const fileName = `avatar-${userId}-${Date.now()}${path.extname(file.originalname)}`;
        const outputDir = path.join('uploads', 'users');
        
        // Generate avatar sizes (smaller than product images)
        const sizes = [
            { suffix: '_thumb', width: 50, height: 50 },
            { suffix: '_small', width: 100, height: 100 },
            { suffix: '_medium', width: 200, height: 200 }
        ];
        
        const nameWithoutExt = path.basename(fileName, path.extname(fileName));
        const ext = path.extname(fileName);
        const generatedImages = {};
        
        // Original optimized
        const originalPath = path.join(outputDir, fileName);
        await processImage(file.path, originalPath, { 
            width: 400, 
            height: 400, 
            quality: 90 
        });
        generatedImages.original = `/uploads/users/${fileName}`;
        
        // Generate sizes
        for (const size of sizes) {
            const sizedFileName = `${nameWithoutExt}${size.suffix}${ext}`;
            const sizedPath = path.join(outputDir, sizedFileName);
            await processImage(file.path, sizedPath, {
                width: size.width,
                height: size.height,
                quality: 85
            });
            generatedImages[size.suffix.replace('_', '')] = `/uploads/users/${sizedFileName}`;
        }
        
        const imageData = {
            ...generatedImages,
            originalName: file.originalname,
            size: file.size,
            mimeType: file.mimetype
        };
        
        // Clean up temporary file
        await cleanupTempFiles(tempFiles);
        
        return imageData;
    } catch (error) {
        await cleanupTempFiles(tempFiles);
        throw error;
    }
};

// Middleware to handle file upload errors globally
const uploadErrorHandler = (error, req, res, next) => {
    // Clean up any uploaded files on error
    if (req.files) {
        cleanupTempFiles(req.files.map(f => f.path));
    } else if (req.file) {
        cleanupTempFiles([req.file.path]);
    }
    
    return handleUploadError(error, req, res, next);
};

// Helper function to validate image dimensions
const validateImageDimensions = async (filePath, minWidth = 0, minHeight = 0, maxWidth = 5000, maxHeight = 5000) => {
    try {
        const sharp = require('sharp');
        const metadata = await sharp(filePath).metadata();
        
        if (metadata.width < minWidth || metadata.height < minHeight) {
            throw new Error(`Image dimensions too small. Minimum: ${minWidth}x${minHeight}px`);
        }
        
        if (metadata.width > maxWidth || metadata.height > maxHeight) {
            throw new Error(`Image dimensions too large. Maximum: ${maxWidth}x${maxHeight}px`);
        }
        
        return {
            width: metadata.width,
            height: metadata.height,
            format: metadata.format
        };
    } catch (error) {
        throw new Error(`Invalid image file: ${error.message}`);
    }
};

// Helper function to get upload progress (for future use with progress bars)
const getUploadProgress = (req) => {
    return {
        bytesReceived: req.socket.bytesRead || 0,
        bytesExpected: req.headers['content-length'] || 0,
        percentage: req.headers['content-length'] ? 
            Math.round((req.socket.bytesRead / req.headers['content-length']) * 100) : 0
    };
};

module.exports = {
    // Upload middlewares
    uploadProductImages,
    uploadCategoryImage,
    uploadUserAvatar,
    
    // Processing functions
    processProductImages,
    processCategoryImage,
    processUserAvatar,
    
    // Error handling
    uploadErrorHandler,
    
    // Validation helpers
    validateImageDimensions,
    
    // Utility functions
    getUploadProgress
};
