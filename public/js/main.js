// Main Application JavaScript
const App = {
    // Configuration
    config: {
        apiBaseUrl: '/api',
        environment: 'production',
        debugMode: false,
        version: '1.0.0'
    },

    // State
    state: {
        isInitialized: false,
        user: null,
        theme: 'light',
        currency: 'USD'
    },

    // Initialize application
    init() {
        if (this.state.isInitialized) return;

        console.log('🚀 Initializing ShopCart Application...');
        
        this.setupErrorHandling();
        this.setupTheme();
        this.setupCurrency();
        this.setupScrollEffects();
        this.setupImageLoading();
        this.setupFormValidation();
        this.setupNotifications();
        this.bindGlobalEvents();
        
        this.state.isInitialized = true;
        
        // Dispatch ready event
        document.dispatchEvent(new CustomEvent('appReady'));
        
        console.log('✅ ShopCart Application initialized successfully');
    },

    // Setup global error handling
    setupErrorHandling() {
        window.addEventListener('error', (event) => {
            if (this.config.debugMode) {
                console.error('JavaScript Error:', event.error);
            }
            
            // Report to error tracking service (e.g., Sentry)
            this.reportError(event.error);
        });

        window.addEventListener('unhandledrejection', (event) => {
            if (this.config.debugMode) {
                console.error('Unhandled Promise Rejection:', event.reason);
            }
            
            this.reportError(event.reason);
        });
    },

    // Setup theme handling
    setupTheme() {
        // Load saved theme preference
        const savedTheme = localStorage.getItem('theme') || 'light';
        this.setTheme(savedTheme);

        // Listen for theme toggle events
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-theme-toggle]')) {
                this.toggleTheme();
            }
        });

        // Listen for system theme changes
        if (window.matchMedia) {
            const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
            mediaQuery.addListener(() => {
                if (!localStorage.getItem('theme')) {
                    this.setTheme(mediaQuery.matches ? 'dark' : 'light');
                }
            });
        }
    },

    // Set theme
    setTheme(theme) {
        this.state.theme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        
        // Update theme toggle buttons
        const toggleButtons = document.querySelectorAll('[data-theme-toggle]');
        toggleButtons.forEach(button => {
            const icon = button.querySelector('i');
            if (icon) {
                icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
            }
        });
    },

    // Toggle theme
    toggleTheme() {
        const newTheme = this.state.theme === 'light' ? 'dark' : 'light';
        this.setTheme(newTheme);
    },

    // Setup currency handling
    setupCurrency() {
        const savedCurrency = localStorage.getItem('currency') || 'USD';
        this.state.currency = savedCurrency;
    },

    // Setup scroll effects
    setupScrollEffects() {
        // Lazy loading for images
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        img.src = img.dataset.src;
                        img.classList.remove('lazy');
                        observer.unobserve(img);
                    }
                });
            });

            document.querySelectorAll('img[data-src]').forEach(img => {
                imageObserver.observe(img);
            });
        }

        // Scroll to top button
        this.setupScrollToTop();

        // Parallax effects (if needed)
        this.setupParallax();
    },

    // Setup scroll to top functionality
    setupScrollToTop() {
        let scrollToTopButton = document.querySelector('.scroll-to-top');
        
        if (!scrollToTopButton) {
            scrollToTopButton = document.createElement('button');
            scrollToTopButton.className = 'scroll-to-top';
            scrollToTopButton.innerHTML = '<i class="fas fa-arrow-up"></i>';
            scrollToTopButton.setAttribute('aria-label', 'Scroll to top');
            document.body.appendChild(scrollToTopButton);
        }

        // Show/hide scroll to top button
        window.addEventListener('scroll', this.throttle(() => {
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            
            if (scrollTop > 500) {
                scrollToTopButton.classList.add('visible');
            } else {
                scrollToTopButton.classList.remove('visible');
            }
        }, 100));

        // Scroll to top on click
        scrollToTopButton.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });

        // Add styles for scroll to top button
        this.addScrollToTopStyles();
    },

    // Add CSS for scroll to top button
    addScrollToTopStyles() {
        if (document.getElementById('scroll-to-top-styles')) return;

        const styles = document.createElement('style');
        styles.id = 'scroll-to-top-styles';
        styles.textContent = `
            .scroll-to-top {
                position: fixed;
                bottom: 2rem;
                right: 2rem;
                width: 50px;
                height: 50px;
                background: var(--primary-color);
                color: white;
                border: none;
                border-radius: 50%;
                cursor: pointer;
                font-size: 1.2rem;
                box-shadow: var(--shadow-lg);
                transition: all 0.3s ease;
                opacity: 0;
                visibility: hidden;
                transform: translateY(20px);
                z-index: 1000;
            }

            .scroll-to-top.visible {
                opacity: 1;
                visibility: visible;
                transform: translateY(0);
            }

            .scroll-to-top:hover {
                background: var(--primary-dark);
                transform: translateY(-3px);
                box-shadow: var(--shadow-xl);
            }

            @media (max-width: 768px) {
                .scroll-to-top {
                    bottom: 1rem;
                    right: 1rem;
                    width: 45px;
                    height: 45px;
                }
            }
        `;
        document.head.appendChild(styles);
    },

    // Setup parallax effects
    setupParallax() {
        const parallaxElements = document.querySelectorAll('.parallax');
        
        if (parallaxElements.length > 0) {
            window.addEventListener('scroll', this.throttle(() => {
                const scrollTop = window.pageYOffset;
                
                parallaxElements.forEach(element => {
                    const speed = element.dataset.speed || 0.5;
                    const yPos = -(scrollTop * speed);
                    element.style.transform = `translateY(${yPos}px)`;
                });
            }, 16));
        }
    },

    // Setup image loading with error handling
    setupImageLoading() {
        document.addEventListener('error', (e) => {
            if (e.target.tagName === 'IMG') {
                const img = e.target;
                if (!img.dataset.errorHandled) {
                    img.dataset.errorHandled = 'true';
                    img.src = '/images/placeholder.jpg';
                    img.alt = 'Image not available';
                }
            }
        }, true);

        // Progressive image loading
        document.querySelectorAll('.progressive-image').forEach(container => {
            const img = container.querySelector('img');
            const placeholder = container.querySelector('.image-placeholder');
            
            if (img && placeholder) {
                img.addEventListener('load', () => {
                    img.classList.add('loaded');
                    placeholder.style.opacity = '0';
                });
            }
        });
    },

    // Setup form validation
    setupFormValidation() {
        // Real-time validation for forms
        document.addEventListener('input', (e) => {
            if (e.target.matches('input, textarea, select')) {
                this.validateField(e.target);
            }
        });

        // Form submission validation
        document.addEventListener('submit', (e) => {
            const form = e.target;
            if (form.matches('form[data-validate]')) {
                if (!this.validateForm(form)) {
                    e.preventDefault();
                }
            }
        });
    },

    // Validate single field
    validateField(field) {
        const validators = {
            email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
            phone: (value) => /^[\d\s\-\+\(\)]+$/.test(value),
            required: (value) => value.trim().length > 0,
            minLength: (value, min) => value.length >= min,
            maxLength: (value, max) => value.length <= max
        };

        let isValid = true;
        let errorMessage = '';

        // Check required
        if (field.hasAttribute('required') && !validators.required(field.value)) {
            isValid = false;
            errorMessage = 'This field is required';
        }

        // Check type-specific validation
        if (isValid && field.value) {
            const type = field.type || field.dataset.validate;
            
            if (type === 'email' && !validators.email(field.value)) {
                isValid = false;
                errorMessage = 'Please enter a valid email address';
            }
            
            if (type === 'tel' && !validators.phone(field.value)) {
                isValid = false;
                errorMessage = 'Please enter a valid phone number';
            }
        }

        // Show/hide error message
        this.showFieldError(field, isValid ? null : errorMessage);
        
        return isValid;
    },

    // Validate entire form
    validateForm(form) {
        const fields = form.querySelectorAll('input, textarea, select');
        let isFormValid = true;

        fields.forEach(field => {
            if (!this.validateField(field)) {
                isFormValid = false;
            }
        });

        return isFormValid;
    },

    // Show field error
    showFieldError(field, message) {
        // Remove existing error
        const existingError = field.parentNode.querySelector('.field-error');
        if (existingError) {
            existingError.remove();
        }

        // Add error class
        field.classList.toggle('invalid', !!message);
        field.classList.toggle('valid', !message && field.value);

        // Add error message
        if (message) {
            const errorDiv = document.createElement('div');
            errorDiv.className = 'field-error';
            errorDiv.textContent = message;
            field.parentNode.appendChild(errorDiv);
        }
    },

    // Setup notification system
    setupNotifications() {
        // Create notification container if it doesn't exist
        if (!document.querySelector('.notifications-container')) {
            const container = document.createElement('div');
            container.className = 'notifications-container';
            document.body.appendChild(container);
        }

        // Add notification styles
        this.addNotificationStyles();
    },

    // Show notification
    showNotification(message, type = 'info', duration = 5000) {
        const container = document.querySelector('.notifications-container');
        if (!container) return;

        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        
        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        };

        notification.innerHTML = `
            <i class="${icons[type] || icons.info}"></i>
            <span class="notification-message">${message}</span>
            <button class="notification-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;

        container.appendChild(notification);

        // Auto-remove notification
        if (duration > 0) {
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.classList.add('removing');
                    setTimeout(() => notification.remove(), 300);
                }
            }, duration);
        }

        return notification;
    },

    // Add notification styles
    addNotificationStyles() {
        if (document.getElementById('notification-styles')) return;

        const styles = document.createElement('style');
        styles.id = 'notification-styles';
        styles.textContent = `
            .notifications-container {
                position: fixed;
                top: 20px;
                right: 20px;
                z-index: 10000;
                pointer-events: none;
            }

            .notification {
                display: flex;
                align-items: center;
                gap: var(--spacing-sm);
                padding: var(--spacing-md);
                margin-bottom: var(--spacing-sm);
                background: var(--bg-primary);
                border-radius: var(--radius-lg);
                box-shadow: var(--shadow-lg);
                border-left: 4px solid var(--primary-color);
                min-width: 300px;
                max-width: 400px;
                pointer-events: all;
                animation: slideInRight 0.3s ease;
            }

            .notification.removing {
                animation: slideOutRight 0.3s ease;
            }

            .notification-success { border-left-color: var(--success-color); }
            .notification-error { border-left-color: var(--error-color); }
            .notification-warning { border-left-color: var(--warning-color); }
            .notification-info { border-left-color: var(--info-color); }

            .notification-message {
                flex: 1;
                font-size: 0.875rem;
            }

            .notification-close {
                background: none;
                border: none;
                color: var(--text-secondary);
                cursor: pointer;
                padding: var(--spacing-xs);
            }

            .notification-close:hover {
                color: var(--text-primary);
            }

            @keyframes slideInRight {
                from {
                    opacity: 0;
                    transform: translateX(100%);
                }
                to {
                    opacity: 1;
                    transform: translateX(0);
                }
            }

            @keyframes slideOutRight {
                from {
                    opacity: 1;
                    transform: translateX(0);
                }
                to {
                    opacity: 0;
                    transform: translateX(100%);
                }
            }

            .field-error {
                color: var(--error-color);
                font-size: 0.75rem;
                margin-top: var(--spacing-xs);
                display: block;
            }

            .form-input.invalid {
                border-color: var(--error-color);
            }

            .form-input.valid {
                border-color: var(--success-color);
            }

            @media (max-width: 480px) {
                .notifications-container {
                    top: 10px;
                    right: 10px;
                    left: 10px;
                }

                .notification {
                    min-width: auto;
                    max-width: none;
                }
            }
        `;
        document.head.appendChild(styles);
    },

    // Bind global events
    bindGlobalEvents() {
        // Handle clicks on data attributes
        document.addEventListener('click', (e) => {
            const target = e.target.closest('[data-action]');
            if (target) {
                const action = target.dataset.action;
                const handler = this.actions[action];
                if (handler) {
                    e.preventDefault();
                    handler.call(this, target, e);
                }
            }
        });

        // Handle keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Escape key to close modals, dropdowns, etc.
            if (e.key === 'Escape') {
                this.closeAllOverlays();
            }

            // Ctrl/Cmd + K for search
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                const searchInput = document.querySelector('#search-input');
                if (searchInput) {
                    searchInput.focus();
                }
            }
        });

        // Handle external link clicks
        document.addEventListener('click', (e) => {
            const link = e.target.closest('a[href^="http"]');
            if (link && !link.hostname === window.location.hostname) {
                link.setAttribute('target', '_blank');
                link.setAttribute('rel', 'noopener noreferrer');
            }
        });
    },

    // Action handlers
    actions: {
        'toggle-modal': function(target) {
            const modalId = target.dataset.target;
            const modal = document.querySelector(modalId);
            if (modal) {
                modal.classList.toggle('active');
            }
        },

        'close-modal': function(target) {
            const modal = target.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
            }
        },

        'copy-text': function(target) {
            const text = target.dataset.text || target.textContent;
            navigator.clipboard.writeText(text).then(() => {
                this.showNotification('Copied to clipboard!', 'success', 2000);
            });
        },

        'share-page': function(target) {
            if (navigator.share) {
                navigator.share({
                    title: document.title,
                    url: window.location.href
                });
            } else {
                // Fallback: copy URL to clipboard
                navigator.clipboard.writeText(window.location.href).then(() => {
                    this.showNotification('Link copied to clipboard!', 'success');
                });
            }
        }
    },

    // Close all overlays
    closeAllOverlays() {
        // Close modals
        document.querySelectorAll('.modal.active').forEach(modal => {
            modal.classList.remove('active');
        });

        // Close dropdowns
        document.querySelectorAll('.dropdown.active').forEach(dropdown => {
            dropdown.classList.remove('active');
        });

        // Close mobile menus
        document.querySelectorAll('.mobile-nav.active').forEach(nav => {
            nav.classList.remove('active');
        });
    },

    // Utility functions
    throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    },

    debounce(func, delay) {
        let timeoutId;
        return function() {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => func.apply(this, arguments), delay);
        };
    },

    formatCurrency(amount, currency = null) {
        const curr = currency || this.state.currency;
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: curr
        }).format(amount);
    },

    formatDate(date, options = {}) {
        return new Intl.DateTimeFormat('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            ...options
        }).format(new Date(date));
    },

    // Report error to external service
    reportError(error) {
        if (this.config.environment === 'production') {
            // Here you would send to your error tracking service
            // e.g., Sentry, Rollbar, etc.
            console.error('Reported error:', error);
        }
    },

    // Get user data
    getUser() {
        return this.state.user;
    },

    // Set user data
    setUser(userData) {
        this.state.user = userData;
        document.dispatchEvent(new CustomEvent('userUpdated', {
            detail: userData
        }));
    },

    // API helper
    async api(endpoint, options = {}) {
        const url = `${this.config.apiBaseUrl}${endpoint}`;
        const config = {
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }

        try {
            const response = await fetch(url, config);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
            
            return await response.text();
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }
};

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        App.init();
    });
} else {
    App.init();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = App;
} else {
    window.App = App;
}
