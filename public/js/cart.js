// Cart Module
const Cart = {
    // Configuration
    config: {
        apiEndpoint: '/api/cart',
        storageKey: 'shopping_cart',
        animationDuration: 300
    },

    // State
    state: {
        items: [],
        total: 0,
        itemCount: 0,
        isLoading: false
    },

    // DOM elements
    elements: {},

    // Initialize cart functionality
    init() {
        this.cacheElements();
        this.bindEvents();
        this.loadCartData();
        this.syncCartCount();
    },

    // Cache DOM elements
    cacheElements() {
        this.elements = {
            cartCount: document.querySelectorAll('#cart-count, #mobile-cart-count'),
            cartItems: document.querySelector('.cart-items'),
            cartTotal: document.querySelector('.cart-total'),
            cartSubtotal: document.querySelector('.cart-subtotal'),
            addToCartButtons: document.querySelectorAll('.add-to-cart'),
            removeFromCartButtons: document.querySelectorAll('.remove-from-cart'),
            quantityInputs: document.querySelectorAll('.quantity-input'),
            cartDrawer: document.querySelector('.cart-drawer'),
            cartOverlay: document.querySelector('.cart-overlay')
        };
    },

    // Bind event listeners
    bindEvents() {
        // Add to cart buttons
        document.addEventListener('click', (e) => {
            if (e.target.closest('.add-to-cart')) {
                e.preventDefault();
                this.handleAddToCart(e.target.closest('.add-to-cart'));
            }
        });

        // Remove from cart buttons
        document.addEventListener('click', (e) => {
            if (e.target.closest('.remove-from-cart')) {
                e.preventDefault();
                this.handleRemoveFromCart(e.target.closest('.remove-from-cart'));
            }
        });

        // Quantity change inputs
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('quantity-input')) {
                this.handleQuantityChange(e.target);
            }
        });

        // Cart drawer events
        if (this.elements.cartDrawer) {
            document.addEventListener('click', (e) => {
                if (e.target.classList.contains('cart-drawer-trigger')) {
                    e.preventDefault();
                    this.openCartDrawer();
                }
                
                if (e.target.classList.contains('cart-drawer-close')) {
                    e.preventDefault();
                    this.closeCartDrawer();
                }
            });

            // Close cart drawer when clicking overlay
            if (this.elements.cartOverlay) {
                this.elements.cartOverlay.addEventListener('click', () => {
                    this.closeCartDrawer();
                });
            }
        }

        // Listen for storage changes (cross-tab sync)
        window.addEventListener('storage', (e) => {
            if (e.key === this.config.storageKey) {
                this.loadCartData();
                this.syncCartCount();
            }
        });

        // Listen for custom cart events
        document.addEventListener('cartUpdated', (e) => {
            this.handleCartUpdate(e.detail);
        });
    },

    // Handle add to cart
    async handleAddToCart(button) {
        if (this.state.isLoading) return;

        const productId = button.getAttribute('data-product-id');
        const quantity = parseInt(button.getAttribute('data-quantity') || '1');
        const variant = button.getAttribute('data-variant');

        if (!productId) {
            console.error('Product ID not found');
            return;
        }

        this.state.isLoading = true;
        this.showButtonLoading(button);

        try {
            const success = await this.addToCart(productId, quantity, variant);
            
            if (success) {
                this.showAddToCartSuccess(button);
                this.updateCartDisplay();
                
                // Trigger custom event
                document.dispatchEvent(new CustomEvent('itemAddedToCart', {
                    detail: { productId, quantity, variant }
                }));
            }
        } catch (error) {
            this.showAddToCartError(button, error.message);
        } finally {
            this.state.isLoading = false;
            this.hideButtonLoading(button);
        }
    },

    // Handle remove from cart
    async handleRemoveFromCart(button) {
        if (this.state.isLoading) return;

        const productId = button.getAttribute('data-product-id');
        const variant = button.getAttribute('data-variant');

        if (!productId) return;

        // Show confirmation if removing completely
        const confirmRemove = button.classList.contains('remove-completely');
        if (confirmRemove && !confirm('Remove this item from your cart?')) {
            return;
        }

        this.state.isLoading = true;

        try {
            const success = await this.removeFromCart(productId, variant);
            
            if (success) {
                this.updateCartDisplay();
                
                // Trigger custom event
                document.dispatchEvent(new CustomEvent('itemRemovedFromCart', {
                    detail: { productId, variant }
                }));
            }
        } catch (error) {
            console.error('Remove from cart error:', error);
            this.showError('Failed to remove item from cart');
        } finally {
            this.state.isLoading = false;
        }
    },

    // Handle quantity change
    async handleQuantityChange(input) {
        if (this.state.isLoading) return;

        const productId = input.getAttribute('data-product-id');
        const variant = input.getAttribute('data-variant');
        const newQuantity = parseInt(input.value);

        if (!productId || newQuantity < 0) return;

        this.state.isLoading = true;

        try {
            const success = await this.updateQuantity(productId, newQuantity, variant);
            
            if (success) {
                this.updateCartDisplay();
                
                // Trigger custom event
                document.dispatchEvent(new CustomEvent('cartQuantityChanged', {
                    detail: { productId, quantity: newQuantity, variant }
                }));
            }
        } catch (error) {
            console.error('Quantity update error:', error);
            // Revert input value
            input.value = this.getItemQuantity(productId, variant);
        } finally {
            this.state.isLoading = false;
        }
    },

    // Add item to cart via API or localStorage
    async addToCart(productId, quantity = 1, variant = null) {
        try {
            // Try API first (for authenticated users)
            const response = await fetch(`${this.config.apiEndpoint}/items`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify({
                    productId,
                    quantity,
                    variant
                })
            });

            if (response.ok) {
                const data = await response.json();
                console.log('Cart API response:', data);
                if (data.status === 'success') {
                    this.state = data.data.cart;
                    this.saveCartToStorage();
                    return true;
                } else {
                    throw new Error(data.message || 'Failed to add item to cart');
                }
            } else if (response.status === 401) {
                // User not authenticated, use localStorage
                return this.addToLocalCart(productId, quantity, variant);
            } else {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'Failed to add item to cart');
            }
        } catch (error) {
            // Fallback to localStorage
            console.warn('API failed, using localStorage:', error);
            return this.addToLocalCart(productId, quantity, variant);
        }
    },

    // Remove item from cart
    async removeFromCart(productId, variant = null) {
        try {
            // Try API first
            const response = await fetch(`${this.config.apiEndpoint}/items/${productId}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify({
                    productId,
                    variant
                })
            });

            if (response.ok) {
                const data = await response.json();
                this.state = data.cart;
                this.saveCartToStorage();
                return true;
            } else if (response.status === 401) {
                return this.removeFromLocalCart(productId, variant);
            } else {
                throw new Error('Failed to remove item from cart');
            }
        } catch (error) {
            console.warn('API failed, using localStorage:', error);
            return this.removeFromLocalCart(productId, variant);
        }
    },

    // Update item quantity
    async updateQuantity(productId, quantity, variant = null) {
        if (quantity === 0) {
            return this.removeFromCart(productId, variant);
        }

        try {
            const response = await fetch(`${this.config.apiEndpoint}/items/${productId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify({
                    productId,
                    quantity,
                    variant
                })
            });

            if (response.ok) {
                const data = await response.json();
                this.state = data.cart;
                this.saveCartToStorage();
                return true;
            } else if (response.status === 401) {
                return this.updateLocalCartQuantity(productId, quantity, variant);
            } else {
                throw new Error('Failed to update quantity');
            }
        } catch (error) {
            console.warn('API failed, using localStorage:', error);
            return this.updateLocalCartQuantity(productId, quantity, variant);
        }
    },

    // Add to localStorage cart
    addToLocalCart(productId, quantity, variant) {
        const existingItemIndex = this.state.items.findIndex(item => 
            item.productId === productId && item.variant === variant
        );

        if (existingItemIndex !== -1) {
            this.state.items[existingItemIndex].quantity += quantity;
        } else {
            this.state.items.push({
                productId,
                quantity,
                variant,
                addedAt: Date.now()
            });
        }

        this.recalculateCart();
        this.saveCartToStorage();
        return true;
    },

    // Remove from localStorage cart
    removeFromLocalCart(productId, variant) {
        this.state.items = this.state.items.filter(item => 
            !(item.productId === productId && item.variant === variant)
        );

        this.recalculateCart();
        this.saveCartToStorage();
        return true;
    },

    // Update localStorage cart quantity
    updateLocalCartQuantity(productId, quantity, variant) {
        const itemIndex = this.state.items.findIndex(item => 
            item.productId === productId && item.variant === variant
        );

        if (itemIndex !== -1) {
            this.state.items[itemIndex].quantity = quantity;
            this.recalculateCart();
            this.saveCartToStorage();
            return true;
        }

        return false;
    },

    // Get item quantity from cart
    getItemQuantity(productId, variant = null) {
        const item = this.state.items.find(item => 
            item.productId === productId && item.variant === variant
        );
        return item ? item.quantity : 0;
    },

    // Load cart data from API or localStorage
    async loadCartData() {
        try {
            // Try to load from API first
            const response = await fetch(`${this.config.apiEndpoint}`, {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (response.ok) {
                const data = await response.json();
                this.state = data;
                this.saveCartToStorage();
                return;
            }
        } catch (error) {
            console.warn('Could not load cart from API, using localStorage');
        }

        // Fallback to localStorage
        this.loadCartFromStorage();
    },

    // Save cart to localStorage
    saveCartToStorage() {
        try {
            localStorage.setItem(this.config.storageKey, JSON.stringify(this.state));
            
            // Store cart count separately for cross-tab sync
            localStorage.setItem('cartCount', this.state.itemCount.toString());
        } catch (error) {
            console.warn('Could not save cart to localStorage:', error);
        }
    },

    // Load cart from localStorage
    loadCartFromStorage() {
        try {
            const savedCart = localStorage.getItem(this.config.storageKey);
            if (savedCart) {
                this.state = JSON.parse(savedCart);
            } else {
                this.state = {
                    items: [],
                    total: 0,
                    itemCount: 0,
                    isLoading: false
                };
            }
        } catch (error) {
            console.warn('Could not load cart from localStorage:', error);
            this.state = { items: [], total: 0, itemCount: 0, isLoading: false };
        }
    },

    // Recalculate cart totals (for localStorage cart)
    recalculateCart() {
        this.state.itemCount = this.state.items.reduce((total, item) => total + item.quantity, 0);
        // Note: For accurate pricing, we'd need product data. This is a simplified version.
        this.state.total = this.state.items.length * 10; // Placeholder calculation
    },

    // Update cart display
    updateCartDisplay() {
        this.syncCartCount();
        this.updateCartItems();
        this.updateCartTotals();
    },

    // Sync cart count in navigation
    syncCartCount() {
        const count = this.state.itemCount || 0;
        
        this.elements.cartCount.forEach(element => {
            if (element) {
                element.textContent = count;
                element.style.display = count > 0 ? 'flex' : 'none';
            }
        });

        // Update localStorage for cross-tab sync
        localStorage.setItem('cartCount', count.toString());
    },

    // Update cart items display
    updateCartItems() {
        if (!this.elements.cartItems) return;

        if (this.state.items.length === 0) {
            this.elements.cartItems.innerHTML = `
                <div class="cart-empty">
                    <i class="fas fa-shopping-cart"></i>
                    <h3>Your cart is empty</h3>
                    <p>Add some products to get started!</p>
                    <a href="/products" class="btn btn-primary">Shop Now</a>
                </div>
            `;
            return;
        }

        // For a complete implementation, you'd fetch product details here
        const itemsHTML = this.state.items.map(item => `
            <div class="cart-item" data-product-id="${item.productId}">
                <div class="cart-item-image">
                    <img src="/images/placeholder.jpg" alt="Product">
                </div>
                <div class="cart-item-details">
                    <h4 class="cart-item-name">Product Name</h4>
                    <p class="cart-item-variant">${item.variant || ''}</p>
                    <div class="cart-item-controls">
                        <button class="btn btn-sm btn-outline quantity-decrease" data-product-id="${item.productId}">-</button>
                        <input type="number" class="quantity-input" value="${item.quantity}" 
                               data-product-id="${item.productId}" min="1">
                        <button class="btn btn-sm btn-outline quantity-increase" data-product-id="${item.productId}">+</button>
                        <button class="btn btn-sm btn-ghost remove-from-cart" data-product-id="${item.productId}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <div class="cart-item-price">
                    <span class="item-total">$${(10 * item.quantity).toFixed(2)}</span>
                </div>
            </div>
        `).join('');

        this.elements.cartItems.innerHTML = itemsHTML;
    },

    // Update cart totals display
    updateCartTotals() {
        if (this.elements.cartSubtotal) {
            this.elements.cartSubtotal.textContent = `$${this.state.total.toFixed(2)}`;
        }
        
        if (this.elements.cartTotal) {
            this.elements.cartTotal.textContent = `$${this.state.total.toFixed(2)}`;
        }
    },

    // Show button loading state
    showButtonLoading(button) {
        const originalText = button.textContent;
        button.setAttribute('data-original-text', originalText);
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Adding...';
        button.disabled = true;
    },

    // Hide button loading state
    hideButtonLoading(button) {
        const originalText = button.getAttribute('data-original-text') || 'Add to Cart';
        button.textContent = originalText;
        button.disabled = false;
    },

    // Show add to cart success
    showAddToCartSuccess(button) {
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="fas fa-check"></i> Added!';
        button.classList.add('btn-success');
        button.disabled = false;
        
        // Show notification
        this.showNotification('Item added to cart!', 'success');
        
        setTimeout(() => {
            button.innerHTML = originalText;
            button.classList.remove('btn-success');
        }, 2000);
    },

    // Show add to cart error
    showAddToCartError(button, message) {
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="fas fa-exclamation"></i> Error';
        button.classList.add('btn-error');
        button.disabled = false;
        
        // Show notification
        this.showNotification(message || 'Failed to add item to cart', 'error');
        
        console.error('Add to cart error:', message);
        
        setTimeout(() => {
            button.innerHTML = originalText;
            button.classList.remove('btn-error');
        }, 3000);
    },
    
    // Show notification
    showNotification(message, type = 'info') {
        // Create notification element if it doesn't exist
        let notificationContainer = document.querySelector('.cart-notifications');
        if (!notificationContainer) {
            notificationContainer = document.createElement('div');
            notificationContainer.className = 'cart-notifications';
            notificationContainer.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                z-index: 9999;
                pointer-events: none;
            `;
            document.body.appendChild(notificationContainer);
        }
        
        // Create notification
        const notification = document.createElement('div');
        notification.className = `cart-notification cart-notification--${type}`;
        notification.style.cssText = `
            background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
            color: white;
            padding: 12px 16px;
            border-radius: 8px;
            margin-bottom: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            transform: translateX(100%);
            transition: all 0.3s ease;
            pointer-events: auto;
            cursor: pointer;
            max-width: 300px;
        `;
        notification.textContent = message;
        
        // Add to container
        notificationContainer.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 10);
        
        // Remove after delay
        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
        
        // Click to dismiss
        notification.addEventListener('click', () => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        });
    },

    // Show error message
    showError(message) {
        // Create or update error notification
        let errorNotification = document.querySelector('.cart-error-notification');
        
        if (!errorNotification) {
            errorNotification = document.createElement('div');
            errorNotification.className = 'alert alert-error cart-error-notification';
            errorNotification.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                z-index: 1000;
                min-width: 300px;
            `;
            document.body.appendChild(errorNotification);
        }
        
        errorNotification.innerHTML = `
            <i class="fas fa-exclamation-circle"></i>
            ${message}
            <button class="alert-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (errorNotification.parentNode) {
                errorNotification.remove();
            }
        }, 5000);
    },

    // Open cart drawer/modal
    openCartDrawer() {
        if (this.elements.cartDrawer) {
            this.elements.cartDrawer.classList.add('active');
            if (this.elements.cartOverlay) {
                this.elements.cartOverlay.classList.add('active');
            }
            document.body.style.overflow = 'hidden';
        }
    },

    // Close cart drawer/modal
    closeCartDrawer() {
        if (this.elements.cartDrawer) {
            this.elements.cartDrawer.classList.remove('active');
            if (this.elements.cartOverlay) {
                this.elements.cartOverlay.classList.remove('active');
            }
            document.body.style.overflow = '';
        }
    },

    // Clear entire cart
    async clearCart() {
        if (!confirm('Are you sure you want to clear your cart?')) {
            return;
        }

        try {
            const response = await fetch(`${this.config.apiEndpoint}/clear`, {
                method: 'DELETE',
                credentials: 'same-origin'
            });

            if (response.ok || response.status === 401) {
                this.state = { items: [], total: 0, itemCount: 0, isLoading: false };
                this.saveCartToStorage();
                this.updateCartDisplay();
                
                document.dispatchEvent(new CustomEvent('cartCleared'));
                return true;
            }
        } catch (error) {
            console.warn('API failed, clearing localStorage cart');
            this.state = { items: [], total: 0, itemCount: 0, isLoading: false };
            this.saveCartToStorage();
            this.updateCartDisplay();
            return true;
        }
    },

    // Handle cart update event
    handleCartUpdate(data) {
        if (data.cart) {
            this.state = data.cart;
            this.saveCartToStorage();
            this.updateCartDisplay();
        }
    }
};

// Initialize cart when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        Cart.init();
    });
} else {
    Cart.init();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Cart;
} else {
    window.Cart = Cart;
}
