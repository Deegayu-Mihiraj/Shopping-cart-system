# OAuth Setup Guide

This guide will help you set up Google and Facebook OAuth authentication for your shopping cart system.

## Google OAuth Setup

### Step 1: Create a Google Cloud Project
1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Google+ API (now part of Google Identity)

### Step 2: Create OAuth 2.0 Credentials
1. Go to **APIs & Services** → **Credentials**
2. Click **Create Credentials** → **OAuth 2.0 Client IDs**
3. Choose **Web application** as the application type
4. Set the following redirect URIs:
   - `http://localhost:3000/auth/google/callback` (for development)
   - `https://yourdomain.com/auth/google/callback` (for production)
5. Copy the Client ID and Client Secret

### Step 3: Update Environment Variables
Replace the placeholder values in your `.env` file:
```
GOOGLE_CLIENT_ID=your-actual-google-client-id
GOOGLE_CLIENT_SECRET=your-actual-google-client-secret
```

## Facebook OAuth Setup

### Step 1: Create a Facebook App
1. Go to [Facebook for Developers](https://developers.facebook.com/)
2. Click **Create App** → **Consumer** → **Next**
3. Enter your app name and contact email
4. Click **Create App**

### Step 2: Set up Facebook Login
1. In your app dashboard, click **Add Product**
2. Find **Facebook Login** and click **Set Up**
3. Choose **Web** as the platform
4. Enter your site URL: `http://localhost:3000` (for development)

### Step 3: Configure OAuth Redirect URIs
1. Go to **Facebook Login** → **Settings**
2. Add the following to **Valid OAuth Redirect URIs**:
   - `http://localhost:3000/auth/facebook/callback` (for development)
   - `https://yourdomain.com/auth/facebook/callback` (for production)

### Step 4: Update Environment Variables
Replace the placeholder values in your `.env` file:
```
FACEBOOK_APP_ID=your-actual-facebook-app-id
FACEBOOK_APP_SECRET=your-actual-facebook-app-secret
```

## Testing the Setup

### Development Testing URLs:
- **Google OAuth**: `http://localhost:3000/auth/google`
- **Facebook OAuth**: `http://localhost:3000/auth/facebook`

### Restart Required
After updating the environment variables, restart your development server:
```bash
npm run dev
```

## Troubleshooting

### Common Issues:

1. **"redirect_uri_mismatch" error**
   - Ensure the callback URLs match exactly in both your OAuth app settings and your environment

2. **"App Not Setup" error (Facebook)**
   - Make sure Facebook Login is properly configured in your Facebook app
   - Verify your app is not in development mode restrictions

3. **"Access blocked" error (Google)**
   - Ensure your Google Cloud project has the necessary APIs enabled
   - Check that your OAuth consent screen is properly configured

4. **Environment variables not loading**
   - Restart your server after updating `.env`
   - Verify there are no spaces around the `=` in your `.env` file

### Getting Real Credentials:

**For Development:**
- Both Google and Facebook allow localhost testing
- Use `http://localhost:3000` as your domain

**For Production:**
- Use your actual domain name
- Ensure HTTPS is enabled
- Update callback URLs to use `https://`

## Security Notes

- Never commit your actual OAuth credentials to version control
- Use different OAuth apps for development and production
- Regularly rotate your OAuth secrets
- Monitor OAuth app usage in their respective consoles
