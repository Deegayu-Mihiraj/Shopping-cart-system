// OAuth fallback for development when credentials aren't set up yet
document.addEventListener('DOMContentLoaded', function() {
    // Check if we're on the register or login page
    const googleBtn = document.querySelector('.btn-google');
    const facebookBtn = document.querySelector('.btn-facebook');
    
    if (googleBtn || facebookBtn) {
        // Add click handlers for OAuth buttons when not properly configured
        if (googleBtn) {
            googleBtn.addEventListener('click', function(e) {
                // Let the original link work, but if it fails, show helpful message
                setTimeout(() => {
                    checkOAuthStatus();
                }, 100);
            });
        }
        
        if (facebookBtn) {
            facebookBtn.addEventListener('click', function(e) {
                // Let the original link work, but if it fails, show helpful message
                setTimeout(() => {
                    checkOAuthStatus();
                }, 100);
            });
        }
    }
    
    // Check for OAuth error in URL params
    const urlParams = new URLSearchParams(window.location.search);
    const error = urlParams.get('error');
    
    if (error === 'google_auth_failed') {
        showOAuthSetupModal('Google');
    } else if (error === 'facebook_auth_failed') {
        showOAuthSetupModal('Facebook');
    }
});

function checkOAuthStatus() {
    // This will be called if OAuth redirect fails
    // We can check if we got redirected back with an error
    setTimeout(() => {
        if (window.location.search.includes('error=')) {
            const error = new URLSearchParams(window.location.search).get('error');
            if (error === 'google_auth_failed') {
                showOAuthSetupModal('Google');
            } else if (error === 'facebook_auth_failed') {
                showOAuthSetupModal('Facebook');
            }
        }
    }, 1000);
}

function showOAuthSetupModal(provider) {
    const modal = document.createElement('div');
    modal.className = 'oauth-setup-modal';
    modal.innerHTML = `
        <div class="modal-overlay" onclick="closeOAuthModal()"></div>
        <div class="modal-content">
            <div class="modal-header">
                <h3>🔧 ${provider} OAuth Setup Required</h3>
                <button class="modal-close" onclick="closeOAuthModal()">×</button>
            </div>
            <div class="modal-body">
                <p>To use ${provider} login, you need to set up OAuth credentials first.</p>
                
                <div class="setup-steps">
                    ${provider === 'Google' ? `
                        <h4>Google OAuth Setup:</h4>
                        <ol>
                            <li>Go to <a href="https://console.cloud.google.com/" target="_blank">Google Cloud Console</a></li>
                            <li>Create a project → Go to APIs & Services → Credentials</li>
                            <li>Create OAuth 2.0 Client ID → Web application</li>
                            <li>Add redirect URI: <code>http://localhost:3000/auth/google/callback</code></li>
                            <li>Copy Client ID and Secret to your .env file</li>
                        </ol>
                    ` : `
                        <h4>Facebook OAuth Setup:</h4>
                        <ol>
                            <li>Go to <a href="https://developers.facebook.com/" target="_blank">Facebook for Developers</a></li>
                            <li>Create App → Consumer → Add Facebook Login</li>
                            <li>Go to Facebook Login → Settings</li>
                            <li>Add redirect URI: <code>http://localhost:3000/auth/facebook/callback</code></li>
                            <li>Copy App ID and Secret to your .env file</li>
                        </ol>
                    `}
                </div>
                
                <div class="env-example">
                    <h4>Update your .env file:</h4>
                    <pre><code>${provider === 'Google' ? 
                        'GOOGLE_CLIENT_ID=your-actual-client-id\nGOOGLE_CLIENT_SECRET=your-actual-client-secret' : 
                        'FACEBOOK_APP_ID=your-actual-app-id\nFACEBOOK_APP_SECRET=your-actual-app-secret'
                    }</code></pre>
                </div>
                
                <p><strong>After updating:</strong> Restart your server with <code>npm run dev</code></p>
            </div>
            <div class="modal-actions">
                <button onclick="copyToClipboard('${provider}')" class="btn-copy">Copy Setup Commands</button>
                <button onclick="closeOAuthModal()" class="btn-close">Got it!</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Add styles
    const style = document.createElement('style');
    style.textContent = `
        .oauth-setup-modal {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        
        .modal-overlay {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.5);
        }
        
        .modal-content {
            background: white;
            border-radius: 12px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
            max-width: 600px;
            width: 90%;
            max-height: 80vh;
            overflow-y: auto;
            position: relative;
            z-index: 1;
        }
        
        .modal-header {
            padding: 2rem 2rem 1rem;
            border-bottom: 1px solid #eee;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .modal-header h3 {
            margin: 0;
            color: #333;
        }
        
        .modal-close {
            background: none;
            border: none;
            font-size: 2rem;
            cursor: pointer;
            color: #666;
            padding: 0;
            width: 30px;
            height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        
        .modal-body {
            padding: 2rem;
        }
        
        .setup-steps ol {
            padding-left: 1.5rem;
        }
        
        .setup-steps li {
            margin-bottom: 0.5rem;
        }
        
        .env-example {
            background: #f8f9fa;
            padding: 1rem;
            border-radius: 6px;
            margin: 1rem 0;
        }
        
        .env-example pre {
            background: #2d3748;
            color: #e2e8f0;
            padding: 1rem;
            border-radius: 4px;
            overflow-x: auto;
            font-size: 0.9rem;
        }
        
        .modal-actions {
            padding: 1rem 2rem 2rem;
            display: flex;
            gap: 1rem;
            justify-content: flex-end;
        }
        
        .btn-copy, .btn-close {
            padding: 0.75rem 1.5rem;
            border: none;
            border-radius: 6px;
            cursor: pointer;
            font-weight: 500;
            transition: all 0.2s;
        }
        
        .btn-copy {
            background: #3b82f6;
            color: white;
        }
        
        .btn-copy:hover {
            background: #2563eb;
        }
        
        .btn-close {
            background: #6b7280;
            color: white;
        }
        
        .btn-close:hover {
            background: #4b5563;
        }
        
        code {
            background: #f1f5f9;
            padding: 0.2rem 0.4rem;
            border-radius: 3px;
            font-family: monospace;
            color: #334155;
        }
    `;
    
    document.head.appendChild(style);
}

function closeOAuthModal() {
    const modal = document.querySelector('.oauth-setup-modal');
    if (modal) {
        modal.remove();
    }
    
    // Clean up URL params
    const url = new URL(window.location);
    url.searchParams.delete('error');
    window.history.replaceState({}, '', url);
}

function copyToClipboard(provider) {
    const commands = provider === 'Google' ? 
        'GOOGLE_CLIENT_ID=your-actual-client-id\nGOOGLE_CLIENT_SECRET=your-actual-client-secret' :
        'FACEBOOK_APP_ID=your-actual-app-id\nFACEBOOK_APP_SECRET=your-actual-app-secret';
    
    navigator.clipboard.writeText(commands).then(() => {
        const btn = document.querySelector('.btn-copy');
        const originalText = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => {
            btn.textContent = originalText;
        }, 2000);
    });
}
