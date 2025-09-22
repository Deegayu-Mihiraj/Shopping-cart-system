// Social Media Sharing and Action Functions

// Social Media URLs and Helper Functions
const socialMediaUrls = {
    facebook: 'https://www.facebook.com/sharer/sharer.php?u=',
    twitter: 'https://twitter.com/intent/tweet?text=',
    linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=',
    whatsapp: 'https://api.whatsapp.com/send?text='
};

// Utility Functions
function getCurrentUrl() {
    return encodeURIComponent(window.location.href);
}

function showNotification(message, type = 'success', duration = 3000) {
    // Create notification element if it doesn't exist
    let notification = document.createElement('div');
    notification.className = `alert alert-${type} notification-toast`;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        min-width: 300px;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.2);
        transform: translateX(400px);
        transition: transform 0.3s ease;
        background: ${type === 'success' ? '#d4edda' : type === 'error' ? '#f8d7da' : '#d1ecf1'};
        border: 1px solid ${type === 'success' ? '#c3e6cb' : type === 'error' ? '#f5c6cb' : '#bee5eb'};
        color: ${type === 'success' ? '#155724' : type === 'error' ? '#721c24' : '#0c5460'};
    `;
    
    // Add close button
    notification.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
            <span>${message}</span>
            <button type="button" onclick="this.parentElement.parentElement.remove()" 
                    style="background: none; border: none; font-size: 18px; font-weight: bold; cursor: pointer; opacity: 0.7;">
                &times;
            </button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Animate in
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    // Auto remove
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.transform = 'translateX(400px)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
            }, 300);
        }
    }, duration);
}

// Social Media Sharing Functions
function shareOnFacebook(url = null, title = '') {
    const shareUrl = url || window.location.href;
    const facebookUrl = `${socialMediaUrls.facebook}${encodeURIComponent(shareUrl)}`;
    
    window.open(facebookUrl, 'facebook-share', 'width=600,height=400,scrollbars=yes,resizable=yes');
    showNotification('Opening Facebook share dialog...', 'info');
}

function shareOnTwitter(url = null, title = '', hashtags = '') {
    const shareUrl = url || window.location.href;
    const tweetText = title ? `${title} ${shareUrl}` : shareUrl;
    let twitterUrl = `${socialMediaUrls.twitter}${encodeURIComponent(tweetText)}`;
    
    if (hashtags) {
        twitterUrl += `&hashtags=${encodeURIComponent(hashtags)}`;
    }
    
    window.open(twitterUrl, 'twitter-share', 'width=600,height=400,scrollbars=yes,resizable=yes');
    showNotification('Opening Twitter share dialog...', 'info');
}

function shareOnLinkedIn(url = null, title = '', summary = '') {
    const shareUrl = url || window.location.href;
    let linkedInUrl = `${socialMediaUrls.linkedin}${encodeURIComponent(shareUrl)}`;
    
    if (title) {
        linkedInUrl += `&title=${encodeURIComponent(title)}`;
    }
    if (summary) {
        linkedInUrl += `&summary=${encodeURIComponent(summary)}`;
    }
    
    window.open(linkedInUrl, 'linkedin-share', 'width=600,height=500,scrollbars=yes,resizable=yes');
    showNotification('Opening LinkedIn share dialog...', 'info');
}

function shareOnWhatsApp(url = null, title = '') {
    const shareUrl = url || window.location.href;
    const message = title ? `${title}\n${shareUrl}` : shareUrl;
    const whatsappUrl = `${socialMediaUrls.whatsapp}${encodeURIComponent(message)}`;
    
    // Check if mobile device
    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
        window.open(whatsappUrl, '_blank');
    } else {
        window.open(`https://web.whatsapp.com/send?text=${encodeURIComponent(message)}`, 'whatsapp-share', 'width=600,height=500');
    }
    showNotification('Opening WhatsApp share...', 'info');
}

// Copy Link Function
async function copyToClipboard(text = null, message = 'Link copied to clipboard!') {
    const textToCopy = text || window.location.href;
    
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(textToCopy);
            showNotification(message, 'success');
        } else {
            // Fallback for older browsers or non-HTTPS
            const textArea = document.createElement('textarea');
            textArea.value = textToCopy;
            textArea.style.position = 'fixed';
            textArea.style.left = '-999999px';
            textArea.style.top = '-999999px';
            document.body.appendChild(textArea);
            textArea.select();
            textArea.setSelectionRange(0, 99999);
            
            try {
                document.execCommand('copy');
                showNotification(message, 'success');
            } catch (err) {
                showNotification('Failed to copy to clipboard', 'error');
            } finally {
                document.body.removeChild(textArea);
            }
        }
    } catch (err) {
        console.error('Error copying to clipboard:', err);
        showNotification('Failed to copy to clipboard', 'error');
    }
}

// Product Sharing Functions
function shareProduct(productId, productName, productUrl = null) {
    const baseUrl = productUrl || `${window.location.origin}/products/${productId}`;
    const title = `Check out this amazing product: ${productName}`;
    
    return {
        facebook: () => shareOnFacebook(baseUrl, title),
        twitter: () => shareOnTwitter(baseUrl, title, 'shopping,products'),
        linkedin: () => shareOnLinkedIn(baseUrl, title, `Discover ${productName} and more great products!`),
        whatsapp: () => shareOnWhatsApp(baseUrl, title),
        copy: () => copyToClipboard(baseUrl, 'Product link copied to clipboard!')
    };
}

// Profile Sharing Functions  
function shareProfile(userId, userName, profileUrl = null) {
    const baseUrl = profileUrl || `${window.location.origin}/profile/${userId}`;
    const title = `Check out ${userName}'s profile`;
    
    return {
        facebook: () => shareOnFacebook(baseUrl, title),
        twitter: () => shareOnTwitter(baseUrl, title, 'profile,user'),
        linkedin: () => shareOnLinkedIn(baseUrl, title, `Connect with ${userName}!`),
        whatsapp: () => shareOnWhatsApp(baseUrl, title),
        copy: () => copyToClipboard(baseUrl, 'Profile link copied to clipboard!')
    };
}

// Wishlist Functions
async function addToWishlist(productId, buttonElement = null) {
    try {
        const response = await fetch('/api/wishlist/add', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
            },
            body: JSON.stringify({ productId })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showNotification('Product added to wishlist!', 'success');
            
            // Update button appearance if provided
            if (buttonElement) {
                buttonElement.innerHTML = '<i class="fas fa-heart"></i>';
                buttonElement.classList.remove('btn-outline-danger');
                buttonElement.classList.add('btn-danger');
                buttonElement.onclick = () => removeFromWishlist(productId, buttonElement);
            }
        } else {
            showNotification(result.message || 'Failed to add to wishlist', 'error');
        }
    } catch (error) {
        console.error('Error adding to wishlist:', error);
        showNotification('Failed to add to wishlist', 'error');
    }
}

async function removeFromWishlist(productId, buttonElement = null) {
    try {
        const response = await fetch('/api/wishlist/remove', {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
            },
            body: JSON.stringify({ productId })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showNotification('Product removed from wishlist!', 'success');
            
            // Update button appearance if provided
            if (buttonElement) {
                buttonElement.innerHTML = '<i class="far fa-heart"></i>';
                buttonElement.classList.remove('btn-danger');
                buttonElement.classList.add('btn-outline-danger');
                buttonElement.onclick = () => addToWishlist(productId, buttonElement);
            }
        } else {
            showNotification(result.message || 'Failed to remove from wishlist', 'error');
        }
    } catch (error) {
        console.error('Error removing from wishlist:', error);
        showNotification('Failed to remove from wishlist', 'error');
    }
}

// Action Confirmation Functions
function confirmDelete(message = 'Are you sure you want to delete this item?') {
    return confirm(message);
}

function confirmAction(message = 'Are you sure you want to perform this action?') {
    return confirm(message);
}

// Advanced Sharing Modal (Optional Enhancement)
function showShareModal(url = null, title = '', description = '') {
    const shareUrl = url || window.location.href;
    const modalHtml = `
        <div id="shareModal" class="modal fade" tabindex="-1" role="dialog" style="z-index: 10500;">
            <div class="modal-dialog modal-sm" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Share</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body text-center">
                        <div class="d-grid gap-2">
                            <button class="btn btn-primary" onclick="shareOnFacebook('${shareUrl}', '${title}');">
                                <i class="fab fa-facebook-f me-2"></i>Facebook
                            </button>
                            <button class="btn btn-info" onclick="shareOnTwitter('${shareUrl}', '${title}');">
                                <i class="fab fa-twitter me-2"></i>Twitter
                            </button>
                            <button class="btn btn-secondary" onclick="shareOnLinkedIn('${shareUrl}', '${title}');">
                                <i class="fab fa-linkedin-in me-2"></i>LinkedIn
                            </button>
                            <button class="btn btn-success" onclick="shareOnWhatsApp('${shareUrl}', '${title}');">
                                <i class="fab fa-whatsapp me-2"></i>WhatsApp
                            </button>
                            <button class="btn btn-outline-secondary" onclick="copyToClipboard('${shareUrl}');">
                                <i class="fas fa-copy me-2"></i>Copy Link
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remove existing modal if present
    const existingModal = document.getElementById('shareModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Add modal to DOM
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // Show modal using Bootstrap
    if (typeof bootstrap !== 'undefined') {
        const modal = new bootstrap.Modal(document.getElementById('shareModal'));
        modal.show();
        
        // Clean up when modal is hidden
        document.getElementById('shareModal').addEventListener('hidden.bs.modal', function() {
            this.remove();
        });
    }
}

// Initialize Event Listeners when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    // Social sharing buttons
    document.querySelectorAll('.social-btn.facebook-btn, .btn-facebook').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const url = btn.dataset.url || null;
            const title = btn.dataset.title || '';
            shareOnFacebook(url, title);
        });
    });
    
    document.querySelectorAll('.social-btn.twitter-btn, .btn-twitter').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const url = btn.dataset.url || null;
            const title = btn.dataset.title || '';
            const hashtags = btn.dataset.hashtags || '';
            shareOnTwitter(url, title, hashtags);
        });
    });
    
    document.querySelectorAll('.social-btn.linkedin-btn, .btn-linkedin').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const url = btn.dataset.url || null;
            const title = btn.dataset.title || '';
            const summary = btn.dataset.summary || '';
            shareOnLinkedIn(url, title, summary);
        });
    });
    
    document.querySelectorAll('.social-btn.copy-btn, .btn-copy').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const text = btn.dataset.text || null;
            const message = btn.dataset.message || 'Link copied to clipboard!';
            copyToClipboard(text, message);
        });
    });
    
    // Wishlist buttons
    document.querySelectorAll('.btn-wishlist').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const productId = btn.dataset.productId;
            const isInWishlist = btn.classList.contains('btn-danger');
            
            if (isInWishlist) {
                removeFromWishlist(productId, btn);
            } else {
                addToWishlist(productId, btn);
            }
        });
    });
    
    // Delete confirmation buttons
    document.querySelectorAll('.btn-delete, .action-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const message = btn.dataset.confirmMessage || 'Are you sure you want to delete this item?';
            if (!confirmDelete(message)) {
                e.preventDefault();
            }
        });
    });
    
    // Share modal triggers
    document.querySelectorAll('.btn-share-modal').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const url = btn.dataset.url || null;
            const title = btn.dataset.title || '';
            const description = btn.dataset.description || '';
            showShareModal(url, title, description);
        });
    });
});

// Export functions for global use
window.socialActions = {
    shareOnFacebook,
    shareOnTwitter,
    shareOnLinkedIn,
    shareOnWhatsApp,
    copyToClipboard,
    shareProduct,
    shareProfile,
    addToWishlist,
    removeFromWishlist,
    confirmDelete,
    confirmAction,
    showShareModal,
    showNotification
};
