const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs').promises;
const handlebars = require('handlebars');

// Create transporter based on environment
const createTransporter = () => {
  if (process.env.NODE_ENV === 'production') {
    // Production email configuration (use your preferred service)
    return nodemailer.createTransporter({
      service: process.env.EMAIL_SERVICE || 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });
  } else {
    // Development configuration (use Ethereal or other testing service)
    return nodemailer.createTransporter({
      host: process.env.SMTP_HOST || 'smtp.ethereal.email',
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER || 'ethereal.user@ethereal.email',
        pass: process.env.SMTP_PASS || 'ethereal.pass'
      }
    });
  }
};

// Email templates
const emailTemplates = {
  'email-verification': {
    subject: 'Verify Your Email Address',
    template: '<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;"><h2 style="color: #333;">Welcome to ShopCart!</h2><p>Hello {{firstName}},</p><p>Thank you for creating an account with ShopCart. Please verify your email address to complete your registration.</p><div style="text-align: center; margin: 30px 0;"><a href="{{verificationUrl}}" style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">Verify Email Address</a></div><p>If the button doesn\'t work, you can copy and paste this link into your browser:</p><p><a href="{{verificationUrl}}">{{verificationUrl}}</a></p><p>This verification link will expire in 24 hours.</p><hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;"><p style="color: #666; font-size: 12px;">If you didn\'t create an account with ShopCart, you can safely ignore this email.</p></div>'
  },
  
  'password-reset': {
    subject: 'Password Reset Request',
    template: '<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;"><h2 style="color: #333;">Password Reset Request</h2><p>Hello {{firstName}},</p><p>You have requested to reset your password for your ShopCart account.</p><div style="text-align: center; margin: 30px 0;"><a href="{{resetUrl}}" style="background-color: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">Reset Password</a></div><p>If the button doesn\'t work, you can copy and paste this link into your browser:</p><p><a href="{{resetUrl}}">{{resetUrl}}</a></p><p>This reset link will expire in {{expiryTime}}.</p><hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;"><p style="color: #666; font-size: 12px;">If you didn\'t request a password reset, you can safely ignore this email. Your password will not be changed.</p></div>'
  },
  
};

/**
 * Send email using the configured transporter
 * @param {string} to - Recipient email address
 * @param {string} subject - Email subject
 * @param {string} templateName - Template name to use
 * @param {Object} data - Data to inject into template
 * @param {Object} options - Additional options (cc, bcc, attachments, etc.)
 */
const sendEmail = async (to, subject, templateName, data = {}, options = {}) => {
  try {
    // Skip sending emails in test environment
    if (process.env.NODE_ENV === 'test') {
      console.log(`Email skipped (test env): ${subject} to ${to}`);
      return { success: true, messageId: 'test-message-id' };
    }

    // Check if email service is configured
    if (!process.env.EMAIL_USER && process.env.NODE_ENV === 'production') {
      console.warn('Email service not configured. Email not sent.');
      return { success: false, error: 'Email service not configured' };
    }

    const transporter = createTransporter();

    // Get email template
    const template = emailTemplates[templateName];
    if (!template) {
      throw new Error(`Email template '${templateName}' not found`);
    }

    // Compile template with Handlebars
    const compiledTemplate = handlebars.compile(template.template);
    const htmlContent = compiledTemplate(data);

    // Prepare email options
    const mailOptions = {
      from: process.env.EMAIL_FROM || 'ShopCart <noreply@shopcart.com>',
      to,
      subject: subject || template.subject,
      html: htmlContent,
      ...options
    };

    // Add text version (strip HTML)
    if (!options.text) {
      mailOptions.text = htmlContent.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    }

    // Send email
    const result = await transporter.sendMail(mailOptions);

    console.log(`Email sent successfully: ${subject} to ${to} (Message ID: ${result.messageId})`);
    
    // Log preview URL for Ethereal emails in development
    if (process.env.NODE_ENV === 'development' && result.messageId) {
      const previewUrl = nodemailer.getTestMessageUrl(result);
      if (previewUrl) {
        console.log(`Email preview: ${previewUrl}`);
      }
    }

    return { success: true, messageId: result.messageId };

  } catch (error) {
    console.error('Email sending error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Send bulk emails (with rate limiting)
 * @param {Array} recipients - Array of recipient objects {email, templateData}
 * @param {string} subject - Email subject
 * @param {string} templateName - Template name to use
 * @param {Object} commonData - Common data for all emails
 * @param {Object} options - Additional options
 */
const sendBulkEmails = async (recipients, subject, templateName, commonData = {}, options = {}) => {
  const results = [];
  const batchSize = options.batchSize || 10;
  const delay = options.delay || 1000; // 1 second delay between batches

  console.log(`Sending bulk emails to ${recipients.length} recipients in batches of ${batchSize}`);

  for (let i = 0; i < recipients.length; i += batchSize) {
    const batch = recipients.slice(i, i + batchSize);
    const batchPromises = batch.map(async (recipient) => {
      const templateData = { ...commonData, ...recipient.templateData };
      const result = await sendEmail(recipient.email, subject, templateName, templateData, options);
      return { email: recipient.email, ...result };
    });

    const batchResults = await Promise.all(batchPromises);
    results.push(...batchResults);

    // Delay between batches to avoid rate limits
    if (i + batchSize < recipients.length) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  console.log(`Bulk email completed. Success: ${results.filter(r => r.success).length}, Failed: ${results.filter(r => !r.success).length}`);
  
  return results;
};

/**
 * Verify email configuration
 */
const verifyEmailConfig = async () => {
  try {
    const transporter = createTransporter();
    const verified = await transporter.verify();
    
    if (verified) {
      console.log('✅ Email service configuration is valid');
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('❌ Email service configuration error:', error.message);
    return false;
  }
};

/**
 * Create a test account for development (Ethereal)
 */
const createTestAccount = async () => {
  try {
    const testAccount = await nodemailer.createTestAccount();
    console.log('📧 Test email account created:');
    console.log(`   User: ${testAccount.user}`);
    console.log(`   Pass: ${testAccount.pass}`);
    console.log(`   SMTP: ${testAccount.smtp.host}:${testAccount.smtp.port}`);
    console.log('   Add these to your .env file for email testing');
    
    return testAccount;
  } catch (error) {
    console.error('Error creating test account:', error);
    throw error;
  }
};

// Initialize email service
const initEmailService = async () => {
  if (process.env.NODE_ENV === 'development' && !process.env.SMTP_USER) {
    console.log('⚠️  Email configuration not found. Creating test account...');
    try {
      await createTestAccount();
    } catch (error) {
      console.warn('Failed to create test account. Email features may not work.');
    }
  }
  
  // Verify configuration
  await verifyEmailConfig();
};

module.exports = {
  sendEmail,
  sendBulkEmails,
  verifyEmailConfig,
  createTestAccount,
  initEmailService
};
