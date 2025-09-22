// Navigation Module
const Navigation = {
    // Configuration
    config: {
        mobileBreakpoint: 768,
        scrollThreshold: 100,
        animationDuration: 300
    },

    // State
    state: {
        isMobileMenuOpen: false,
        isScrolled: false,
        activeDropdown: null
    },

    // DOM elements
    elements: {},

    // Initialize navigation
    init() {
        this.cacheElements();
        this.bindEvents();
        this.handleResize();
        this.updateActiveNavItem();
    },

    // Cache DOM elements for better performance
    cacheElements() {
        this.elements = {
            header: document.querySelector('.header'),
            navbar: document.querySelector('.navbar'),
            mobileMenuBtn: document.getElementById('mobile-menu-btn'),
            mobileNav: document.getElementById('mobile-nav'),
            navLinks: document.querySelectorAll('.nav-link'),
            dropdowns: document.querySelectorAll('.user-dropdown'),
            categoryNavLinks: document.querySelectorAll('.category-nav-link'),
            searchContainer: document.querySelector('.search-container'),
            mobileSearchContainer: document.querySelector('.mobile-nav .search-container')
        };
    },

    // Bind event listeners
    bindEvents() {
        // Mobile menu toggle
        if (this.elements.mobileMenuBtn) {
            this.elements.mobileMenuBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.toggleMobileMenu();
            });
        }

        // Close mobile menu when clicking nav links
        const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
        mobileNavLinks.forEach(link => {
            link.addEventListener('click', () => {
                this.closeMobileMenu();
            });
        });

        // Close mobile menu when clicking outside
        document.addEventListener('click', (e) => {
            if (this.state.isMobileMenuOpen && 
                !this.elements.mobileNav.contains(e.target) && 
                !this.elements.mobileMenuBtn.contains(e.target)) {
                this.closeMobileMenu();
            }
        });

        // Handle dropdown menus
        const userMenus = document.querySelectorAll('.user-menu');
        userMenus.forEach(menu => {
            const dropdown = menu.querySelector('.user-dropdown');
            if (dropdown) {
                // Show dropdown on hover (desktop)
                menu.addEventListener('mouseenter', () => {
                    if (window.innerWidth > this.config.mobileBreakpoint) {
                        this.showDropdown(dropdown);
                    }
                });

                // Hide dropdown on mouse leave (desktop)
                menu.addEventListener('mouseleave', () => {
                    if (window.innerWidth > this.config.mobileBreakpoint) {
                        this.hideDropdown(dropdown);
                    }
                });

                // Toggle dropdown on click (mobile)
                const avatar = menu.querySelector('.user-avatar');
                if (avatar) {
                    avatar.addEventListener('click', (e) => {
                        e.preventDefault();
                        if (window.innerWidth <= this.config.mobileBreakpoint) {
                            this.toggleDropdown(dropdown);
                        }
                    });
                }
            }
        });

        // Close dropdowns when clicking outside
        document.addEventListener('click', (e) => {
            if (this.state.activeDropdown && 
                !e.target.closest('.user-menu')) {
                this.hideDropdown(this.state.activeDropdown);
            }
        });

        // Handle window resize
        window.addEventListener('resize', () => {
            this.handleResize();
        });

        // Handle scroll for sticky header effects
        window.addEventListener('scroll', () => {
            this.handleScroll();
        });

        // Handle keyboard navigation
        document.addEventListener('keydown', (e) => {
            this.handleKeyboardNavigation(e);
        });

        // Update cart count when storage changes
        window.addEventListener('storage', (e) => {
            if (e.key === 'cartCount') {
                this.updateCartCount(e.newValue);
            }
        });
    },

    // Toggle mobile menu
    toggleMobileMenu() {
        if (this.state.isMobileMenuOpen) {
            this.closeMobileMenu();
        } else {
            this.openMobileMenu();
        }
    },

    // Open mobile menu
    openMobileMenu() {
        this.state.isMobileMenuOpen = true;
        this.elements.mobileMenuBtn.classList.add('active');
        this.elements.mobileNav.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        // Focus management
        const firstLink = this.elements.mobileNav.querySelector('.mobile-nav-link');
        if (firstLink) {
            setTimeout(() => firstLink.focus(), this.config.animationDuration);
        }
    },

    // Close mobile menu
    closeMobileMenu() {
        this.state.isMobileMenuOpen = false;
        this.elements.mobileMenuBtn.classList.remove('active');
        this.elements.mobileNav.classList.remove('active');
        document.body.style.overflow = '';
    },

    // Handle window resize
    handleResize() {
        // Close mobile menu if window becomes larger than mobile breakpoint
        if (window.innerWidth > this.config.mobileBreakpoint && this.state.isMobileMenuOpen) {
            this.closeMobileMenu();
        }

        // Hide dropdowns on resize
        if (this.state.activeDropdown) {
            this.hideDropdown(this.state.activeDropdown);
        }
    },

    // Handle scroll events
    handleScroll() {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const wasScrolled = this.state.isScrolled;
        
        this.state.isScrolled = scrollTop > this.config.scrollThreshold;
        
        // Add/remove scrolled class to header
        if (this.state.isScrolled !== wasScrolled) {
            if (this.elements.header) {
                this.elements.header.classList.toggle('scrolled', this.state.isScrolled);
            }
        }
    },

    // Show dropdown
    showDropdown(dropdown) {
        this.hideAllDropdowns();
        dropdown.style.opacity = '1';
        dropdown.style.visibility = 'visible';
        dropdown.style.transform = 'translateY(0)';
        this.state.activeDropdown = dropdown;
    },

    // Hide dropdown
    hideDropdown(dropdown) {
        dropdown.style.opacity = '0';
        dropdown.style.visibility = 'hidden';
        dropdown.style.transform = 'translateY(-10px)';
        if (this.state.activeDropdown === dropdown) {
            this.state.activeDropdown = null;
        }
    },

    // Toggle dropdown
    toggleDropdown(dropdown) {
        if (this.state.activeDropdown === dropdown) {
            this.hideDropdown(dropdown);
        } else {
            this.showDropdown(dropdown);
        }
    },

    // Hide all dropdowns
    hideAllDropdowns() {
        this.elements.dropdowns.forEach(dropdown => {
            this.hideDropdown(dropdown);
        });
    },

    // Handle keyboard navigation
    handleKeyboardNavigation(e) {
        // Close mobile menu with Escape key
        if (e.key === 'Escape') {
            if (this.state.isMobileMenuOpen) {
                this.closeMobileMenu();
                this.elements.mobileMenuBtn.focus();
            } else if (this.state.activeDropdown) {
                this.hideDropdown(this.state.activeDropdown);
            }
        }

        // Toggle mobile menu with Enter/Space on mobile menu button
        if ((e.key === 'Enter' || e.key === ' ') && 
            e.target === this.elements.mobileMenuBtn) {
            e.preventDefault();
            this.toggleMobileMenu();
        }
    },

    // Update active navigation item based on current page
    updateActiveNavItem() {
        const currentPath = window.location.pathname;
        
        // Update main navigation links
        this.elements.navLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href === currentPath || 
                (href !== '/' && currentPath.startsWith(href))) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });

        // Update category navigation links
        if (this.elements.categoryNavLinks) {
            const urlParams = new URLSearchParams(window.location.search);
            const currentCategory = urlParams.get('category');
            
            this.elements.categoryNavLinks.forEach(link => {
                const href = link.getAttribute('href');
                const url = new URL(href, window.location.origin);
                const linkCategory = url.searchParams.get('category');
                
                if ((currentCategory && linkCategory === currentCategory) ||
                    (!currentCategory && !linkCategory && url.pathname === '/products')) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            });
        }
    },

    // Update cart count in navigation
    updateCartCount(count) {
        const cartBadges = document.querySelectorAll('#cart-count, #mobile-cart-count');
        cartBadges.forEach(badge => {
            if (badge) {
                badge.textContent = count || '0';
                badge.style.display = (count && count > 0) ? 'flex' : 'none';
            }
        });
    },

    // Get cart count from localStorage or API
    async getCartCount() {
        try {
            // Try to get from localStorage first (for session carts)
            const savedCart = localStorage.getItem('cart');
            if (savedCart) {
                const cart = JSON.parse(savedCart);
                return cart.items ? cart.items.reduce((total, item) => total + item.quantity, 0) : 0;
            }

            // If user is logged in, fetch from API
            const response = await fetch('/api/cart/summary', {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (response.ok) {
                const data = await response.json();
                return data.totalQuantity || 0;
            }

            return 0;
        } catch (error) {
            console.warn('Could not fetch cart count:', error);
            return 0;
        }
    },

    // Initialize cart count
    async initCartCount() {
        const count = await this.getCartCount();
        this.updateCartCount(count);
        
        // Store in localStorage for cross-tab synchronization
        localStorage.setItem('cartCount', count.toString());
    },

    // Smooth scroll to element
    smoothScrollTo(element, offset = 0) {
        const targetPosition = element.offsetTop - offset;
        
        window.scrollTo({
            top: targetPosition,
            behavior: 'smooth'
        });
    },

    // Add loading state to navigation
    showLoading() {
        this.elements.navbar.classList.add('loading');
    },

    // Remove loading state from navigation
    hideLoading() {
        this.elements.navbar.classList.remove('loading');
    },

    // Highlight navigation item temporarily
    highlightNavItem(selector, duration = 2000) {
        const element = document.querySelector(selector);
        if (element) {
            element.classList.add('highlighted');
            setTimeout(() => {
                element.classList.remove('highlighted');
            }, duration);
        }
    },

    // Update breadcrumbs dynamically
    updateBreadcrumbs(breadcrumbs) {
        const breadcrumbContainer = document.querySelector('.breadcrumb');
        if (!breadcrumbContainer) return;

        breadcrumbContainer.innerHTML = '';
        
        breadcrumbs.forEach((crumb, index) => {
            const breadcrumbItem = document.createElement('div');
            breadcrumbItem.className = 'breadcrumb-item';
            
            if (crumb.url && index < breadcrumbs.length - 1) {
                breadcrumbItem.innerHTML = `
                    <a href="${crumb.url}" class="breadcrumb-link">${crumb.name}</a>
                    <span class="breadcrumb-separator">/</span>
                `;
            } else {
                breadcrumbItem.innerHTML = `<span class="breadcrumb-current">${crumb.name}</span>`;
            }
            
            breadcrumbContainer.appendChild(breadcrumbItem);
        });
    }
};

// Initialize navigation when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        Navigation.init();
        Navigation.initCartCount();
    });
} else {
    Navigation.init();
    Navigation.initCartCount();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Navigation;
} else {
    window.Navigation = Navigation;
}
