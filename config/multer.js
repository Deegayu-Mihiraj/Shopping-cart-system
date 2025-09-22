const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const sharp = require('sharp');

// Ensure upload directories exist
const ensureUploadDirs = async () => {
    const dirs = [
        'uploads/products',
        'uploads/categories',
        'uploads/users',
        'uploads/temp'
    ];

    for (const dir of dirs) {
        try {
            await fs.mkdir(dir, { recursive: true });
        } catch (error) {
            console.error(`Error creating upload directory ${dir}:`, error);
        }
    }
};

// Initialize upload directories
ensureUploadDirs();

// Storage configuration for different upload types
const createStorage = (uploadPath) => {
    return multer.diskStorage({
        destination: async (req, file, cb) => {
            try {
                await fs.mkdir(uploadPath, { recursive: true });
                cb(null, uploadPath);
            } catch (error) {
                cb(error);
            }
        },
        filename: (req, file, cb) => {
            // Generate unique filename with timestamp and random string
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            const ext = path.extname(file.originalname).toLowerCase();
            const name = file.fieldname + '-' + uniqueSuffix + ext;
            cb(null, name);
        }
    });
};

// File filter for images
const imageFileFilter = (req, file, cb) => {
    // Allowed image types
    const allowedTypes = /jpeg|jpg|png|gif|webp|svg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    } else {
        cb(new Error('Only image files (JPEG, PNG, GIF, WebP, SVG) are allowed!'));
    }
};

// File filter for documents
const documentFileFilter = (req, file, cb) => {
    const allowedTypes = /pdf|doc|docx|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = /application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|text\/plain/.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    } else {
        cb(new Error('Only document files (PDF, DOC, DOCX, TXT) are allowed!'));
    }
};

// Product image upload configuration
const productImageUpload = multer({
    storage: createStorage('uploads/products'),
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024, // 5MB
        files: 5 // Maximum 5 images per product
    },
    fileFilter: imageFileFilter
});

// Category image upload configuration
const categoryImageUpload = multer({
    storage: createStorage('uploads/categories'),
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024, // 5MB
        files: 1 // Single image per category
    },
    fileFilter: imageFileFilter
});

// User avatar upload configuration
const userAvatarUpload = multer({
    storage: createStorage('uploads/users'),
    limits: {
        fileSize: 2 * 1024 * 1024, // 2MB for avatars
        files: 1
    },
    fileFilter: imageFileFilter
});

// General file upload configuration
const generalFileUpload = multer({
    storage: createStorage('uploads/temp'),
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB
        files: 10
    },
    fileFilter: (req, file, cb) => {
        // Allow both images and documents
        const isImage = imageFileFilter(req, file, (err) => !err);
        const isDocument = documentFileFilter(req, file, (err) => !err);
        
        if (isImage || isDocument) {
            cb(null, true);
        } else {
            cb(new Error('File type not allowed!'));
        }
    }
});

// Image processing utilities
const processImage = async (inputPath, outputPath, options = {}) => {
    const {
        width = null,
        height = null,
        quality = 90,
        format = 'jpeg'
    } = options;

    try {
        let processor = sharp(inputPath);

        // Resize if dimensions provided
        if (width || height) {
            processor = processor.resize(width, height, {
                fit: sharp.fit.cover,
                position: sharp.strategy.attention
            });
        }

        // Set format and quality
        if (format === 'jpeg') {
            processor = processor.jpeg({ quality });
        } else if (format === 'png') {
            processor = processor.png({ quality });
        } else if (format === 'webp') {
            processor = processor.webp({ quality });
        }

        await processor.toFile(outputPath);
        return outputPath;
    } catch (error) {
        console.error('Image processing error:', error);
        throw error;
    }
};

// Generate multiple image sizes
const generateImageSizes = async (inputPath, baseName, outputDir) => {
    const sizes = [
        { suffix: '_thumb', width: 150, height: 150 },
        { suffix: '_small', width: 300, height: 300 },
        { suffix: '_medium', width: 600, height: 600 },
        { suffix: '_large', width: 1200, height: 1200 }
    ];

    const generatedImages = {};
    const ext = path.extname(baseName);
    const nameWithoutExt = path.basename(baseName, ext);

    try {
        // Ensure output directory exists
        await fs.mkdir(outputDir, { recursive: true });

        // Generate original size (optimized)
        const originalPath = path.join(outputDir, baseName);
        await processImage(inputPath, originalPath, { quality: 90 });
        generatedImages.original = originalPath;

        // Generate different sizes
        for (const size of sizes) {
            const outputPath = path.join(outputDir, `${nameWithoutExt}${size.suffix}${ext}`);
            await processImage(inputPath, outputPath, {
                width: size.width,
                height: size.height,
                quality: 85
            });
            generatedImages[size.suffix.replace('_', '')] = outputPath;
        }

        return generatedImages;
    } catch (error) {
        console.error('Error generating image sizes:', error);
        throw error;
    }
};

// Clean up temporary files
const cleanupTempFiles = async (filePaths) => {
    if (!Array.isArray(filePaths)) {
        filePaths = [filePaths];
    }

    for (const filePath of filePaths) {
        try {
            await fs.unlink(filePath);
        } catch (error) {
            // Ignore errors for temp file cleanup
            console.warn(`Could not delete temp file ${filePath}:`, error.message);
        }
    }
};

// Delete file with error handling
const deleteFile = async (filePath) => {
    try {
        await fs.unlink(filePath);
        return true;
    } catch (error) {
        console.error(`Error deleting file ${filePath}:`, error);
        return false;
    }
};

// Get file info
const getFileInfo = async (filePath) => {
    try {
        const stats = await fs.stat(filePath);
        const ext = path.extname(filePath).toLowerCase();
        
        return {
            size: stats.size,
            extension: ext,
            mimeType: getMimeType(ext),
            created: stats.birthtime,
            modified: stats.mtime,
            exists: true
        };
    } catch (error) {
        return { exists: false };
    }
};

// Get MIME type from extension
const getMimeType = (ext) => {
    const mimeTypes = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml',
        '.pdf': 'application/pdf',
        '.doc': 'application/msword',
        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        '.txt': 'text/plain'
    };
    
    return mimeTypes[ext] || 'application/octet-stream';
};

// Middleware to handle upload errors
const handleUploadError = (error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        let message = 'File upload error';
        
        switch (error.code) {
            case 'LIMIT_FILE_SIZE':
                message = 'File too large. Maximum size is 5MB.';
                break;
            case 'LIMIT_FILE_COUNT':
                message = 'Too many files. Maximum allowed is 5 files.';
                break;
            case 'LIMIT_UNEXPECTED_FILE':
                message = 'Unexpected file field.';
                break;
        }
        
        return res.status(400).json({
            success: false,
            message
        });
    }
    
    if (error.message) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
    
    next(error);
};

// Validate uploaded files
const validateUploadedFiles = (files) => {
    if (!files || files.length === 0) {
        throw new Error('No files uploaded');
    }
    
    const validFiles = [];
    const errors = [];
    
    files.forEach((file, index) => {
        if (!file.filename || !file.path) {
            errors.push(`File ${index + 1}: Invalid file data`);
            return;
        }
        
        if (file.size === 0) {
            errors.push(`File ${index + 1}: Empty file not allowed`);
            return;
        }
        
        validFiles.push(file);
    });
    
    return { validFiles, errors };
};

module.exports = {
    // Upload configurations
    productImageUpload,
    categoryImageUpload,
    userAvatarUpload,
    generalFileUpload,
    
    // Image processing
    processImage,
    generateImageSizes,
    
    // File utilities
    cleanupTempFiles,
    deleteFile,
    getFileInfo,
    getMimeType,
    
    // Validation and error handling
    handleUploadError,
    validateUploadedFiles,
    
    // Middleware
    handleMulterError: handleUploadError
};
