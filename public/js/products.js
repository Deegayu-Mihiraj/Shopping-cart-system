function addToCart(productId, quantity) {
    fetch('/api/cart/items', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            productId: productId,
            quantity: quantity
        }),
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showNotification('Product added to cart', 'success');
            updateCartSummary();
        } else {
            showNotification(data.message || 'Error adding to cart', 'error');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showNotification('An error occurred', 'error');
    });
}

function addToWishlist(productId) {
    // Placeholder for wishlist functionality
    showNotification('Wishlist functionality is not yet implemented', 'info');
}

function shareProduct(productId, platform) {
    const url = `${window.location.origin}/products/${productId}`;
    let shareUrl = '';

    switch (platform) {
        case 'facebook':
            shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
            break;
        case 'twitter':
            shareUrl = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}`;
            break;
        case 'linkedin':
            shareUrl = `https://www.linkedin.com/shareArticle?mini=true&url=${encodeURIComponent(url)}`;
            break;
    }

    if (shareUrl) {
        window.open(shareUrl, '_blank', 'width=600,height=400');
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => notification.classList.add('show'), 100);
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => document.body.removeChild(notification), 300);
    }, 3000);
}

function updateCartSummary() {
    fetch('/api/cart/summary')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const cartSummary = document.getElementById('cart-summary');
                if (cartSummary) {
                    cartSummary.innerHTML = `
                        <i class="fas fa-shopping-cart"></i>
                        Cart (${data.data.totalQuantity})
                    `;
                }
            }
        });
}