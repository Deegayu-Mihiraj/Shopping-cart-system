// Development OAuth Setup Script
// This script helps you set up OAuth for development testing

const fs = require('fs');
const path = require('path');

console.log('🚀 OAuth Development Setup\n');

// Read current .env file
const envPath = path.join(__dirname, '.env');
let envContent = '';

try {
    envContent = fs.readFileSync(envPath, 'utf8');
} catch (error) {
    console.error('❌ Could not read .env file');
    process.exit(1);
}

// For development testing, we can set up mock credentials or guide through real setup
console.log('📋 Current OAuth Configuration Status:');
console.log('=====================================');

// Check Google credentials
const hasGoogleId = envContent.includes('GOOGLE_CLIENT_ID=') && !envContent.includes('GOOGLE_CLIENT_ID=your-google-client-id');
const hasGoogleSecret = envContent.includes('GOOGLE_CLIENT_SECRET=') && !envContent.includes('GOOGLE_CLIENT_SECRET=your-google-client-secret');

console.log(`Google OAuth: ${hasGoogleId && hasGoogleSecret ? '✅ Configured' : '❌ Not configured'}`);

// Check Facebook credentials
const hasFacebookId = envContent.includes('FACEBOOK_APP_ID=') && !envContent.includes('FACEBOOK_APP_ID=your-facebook-app-id');
const hasFacebookSecret = envContent.includes('FACEBOOK_APP_SECRET=') && !envContent.includes('FACEBOOK_APP_SECRET=your-facebook-app-secret');

console.log(`Facebook OAuth: ${hasFacebookId && hasFacebookSecret ? '✅ Configured' : '❌ Not configured'}\n`);

if (!hasGoogleId || !hasGoogleSecret) {
    console.log('🔧 GOOGLE OAUTH SETUP NEEDED:');
    console.log('============================');
    console.log('1. Go to: https://console.cloud.google.com/');
    console.log('2. Create a new project or select existing one');
    console.log('3. Go to APIs & Services → Credentials');
    console.log('4. Click "Create Credentials" → "OAuth 2.0 Client IDs"');
    console.log('5. Choose "Web application"');
    console.log('6. Add redirect URI: http://localhost:3000/auth/google/callback');
    console.log('7. Copy Client ID and Client Secret');
    console.log('8. Update your .env file with:\n');
    console.log('   GOOGLE_CLIENT_ID=your-actual-client-id');
    console.log('   GOOGLE_CLIENT_SECRET=your-actual-client-secret\n');
}

if (!hasFacebookId || !hasFacebookSecret) {
    console.log('🔧 FACEBOOK OAUTH SETUP NEEDED:');
    console.log('===============================');
    console.log('1. Go to: https://developers.facebook.com/');
    console.log('2. Click "Create App" → "Consumer"');
    console.log('3. Add Facebook Login product');
    console.log('4. Go to Facebook Login → Settings');
    console.log('5. Add redirect URI: http://localhost:3000/auth/facebook/callback');
    console.log('6. Copy App ID and App Secret from Settings → Basic');
    console.log('7. Update your .env file with:\n');
    console.log('   FACEBOOK_APP_ID=your-actual-app-id');
    console.log('   FACEBOOK_APP_SECRET=your-actual-app-secret\n');
}

console.log('🔄 After updating credentials, restart your server:');
console.log('npm run dev\n');

console.log('🧪 Test URLs after setup:');
console.log('Google: http://localhost:3000/auth/google');
console.log('Facebook: http://localhost:3000/auth/facebook');
console.log('Register page: http://localhost:3000/auth/register\n');

// Create a simple test to verify OAuth setup without real credentials
console.log('💡 Want to test without real credentials?');
console.log('You can temporarily comment out the OAuth strategies in config/passport.js');
console.log('to test the rest of your application functionality.\n');
