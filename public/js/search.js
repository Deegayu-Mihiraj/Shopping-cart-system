// Search Module
const Search = {
    // Configuration
    config: {
        debounceDelay: 300,
        minSearchLength: 2,
        maxResults: 10,
        searchEndpoint: '/api/products/search'
    },

    // State
    state: {
        searchTimeout: null,
        isSearching: false,
        currentQuery: '',
        results: []
    },

    // DOM elements
    elements: {},

    // Initialize search functionality
    init() {
        this.cacheElements();
        this.bindEvents();
        this.setupSearchDropdown();
    },

    // Cache DOM elements
    cacheElements() {
        this.elements = {
            searchInput: document.getElementById('search-input'),
            mobileSearchInput: document.getElementById('mobile-search-input'),
            searchDropdown: document.getElementById('search-dropdown'),
            searchForm: document.querySelector('.search-form')
        };
    },

    // Bind event listeners
    bindEvents() {
        // Desktop search input
        if (this.elements.searchInput) {
            this.elements.searchInput.addEventListener('input', (e) => {
                this.handleSearchInput(e.target.value);
            });

            this.elements.searchInput.addEventListener('focus', () => {
                this.showDropdown();
            });

            this.elements.searchInput.addEventListener('keydown', (e) => {
                this.handleKeyNavigation(e);
            });
        }

        // Mobile search input
        if (this.elements.mobileSearchInput) {
            this.elements.mobileSearchInput.addEventListener('input', (e) => {
                this.handleSearchInput(e.target.value);
            });

            this.elements.mobileSearchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.performSearch(e.target.value);
                }
            });
        }

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-container')) {
                this.hideDropdown();
            }
        });

        // Handle form submission
        if (this.elements.searchForm) {
            this.elements.searchForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const query = this.elements.searchInput.value.trim();
                if (query) {
                    this.performSearch(query);
                }
            });
        }
    },

    // Setup search dropdown
    setupSearchDropdown() {
        if (!this.elements.searchDropdown) {
            // Create dropdown if it doesn't exist
            const searchContainer = document.querySelector('.search-container');
            if (searchContainer) {
                const dropdown = document.createElement('div');
                dropdown.id = 'search-dropdown';
                dropdown.className = 'search-dropdown';
                searchContainer.appendChild(dropdown);
                this.elements.searchDropdown = dropdown;
            }
        }

        // Add styles for search dropdown
        this.addSearchDropdownStyles();
    },

    // Add CSS styles for search dropdown
    addSearchDropdownStyles() {
        if (document.getElementById('search-dropdown-styles')) return;

        const styles = document.createElement('style');
        styles.id = 'search-dropdown-styles';
        styles.textContent = `
            .search-dropdown {
                position: absolute;
                top: 100%;
                left: 0;
                right: 0;
                background: var(--bg-primary);
                border: 1px solid var(--gray-200);
                border-radius: var(--radius-lg);
                box-shadow: var(--shadow-lg);
                max-height: 400px;
                overflow-y: auto;
                z-index: 50;
                opacity: 0;
                visibility: hidden;
                transform: translateY(-10px);
                transition: all 0.2s ease;
                margin-top: 4px;
            }

            .search-dropdown.active {
                opacity: 1;
                visibility: visible;
                transform: translateY(0);
            }

            .search-results {
                padding: var(--spacing-sm) 0;
            }

            .search-result-item {
                display: flex;
                align-items: center;
                padding: var(--spacing-sm) var(--spacing-md);
                text-decoration: none;
                color: var(--text-primary);
                transition: background-color 0.2s ease;
                cursor: pointer;
            }

            .search-result-item:hover,
            .search-result-item.highlighted {
                background-color: var(--gray-50);
            }

            .search-result-image {
                width: 40px;
                height: 40px;
                object-fit: cover;
                border-radius: var(--radius-md);
                margin-right: var(--spacing-sm);
                background-color: var(--gray-100);
            }

            .search-result-content {
                flex: 1;
            }

            .search-result-title {
                font-weight: 500;
                margin-bottom: var(--spacing-xs);
                font-size: 0.875rem;
            }

            .search-result-category {
                font-size: 0.75rem;
                color: var(--text-secondary);
            }

            .search-result-price {
                font-weight: 600;
                color: var(--primary-color);
                font-size: 0.875rem;
            }

            .search-no-results {
                padding: var(--spacing-md);
                text-align: center;
                color: var(--text-secondary);
                font-size: 0.875rem;
            }

            .search-loading {
                padding: var(--spacing-md);
                text-align: center;
                color: var(--text-secondary);
                font-size: 0.875rem;
            }

            .search-view-all {
                padding: var(--spacing-sm) var(--spacing-md);
                border-top: 1px solid var(--gray-200);
                text-align: center;
            }

            .search-view-all a {
                color: var(--primary-color);
                font-weight: 500;
                text-decoration: none;
                font-size: 0.875rem;
            }

            .search-view-all a:hover {
                color: var(--primary-dark);
            }
        `;
        document.head.appendChild(styles);
    },

    // Handle search input with debouncing
    handleSearchInput(query) {
        this.state.currentQuery = query.trim();

        // Clear previous timeout
        if (this.state.searchTimeout) {
            clearTimeout(this.state.searchTimeout);
        }

        // Hide dropdown if query is too short
        if (this.state.currentQuery.length < this.config.minSearchLength) {
            this.hideDropdown();
            return;
        }

        // Show loading state immediately
        this.showLoadingState();

        // Debounce search
        this.state.searchTimeout = setTimeout(() => {
            this.searchProducts(this.state.currentQuery);
        }, this.config.debounceDelay);
    },

    // Search products via API
    async searchProducts(query) {
        if (this.state.isSearching) return;

        this.state.isSearching = true;

        try {
            const response = await fetch(`${this.config.searchEndpoint}?q=${encodeURIComponent(query)}&limit=${this.config.maxResults}`, {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (!response.ok) {
                throw new Error('Search request failed');
            }

            const data = await response.json();
            this.state.results = data.products || [];
            this.displayResults(this.state.results, query);

        } catch (error) {
            console.error('Search error:', error);
            this.showErrorState();
        } finally {
            this.state.isSearching = false;
        }
    },

    // Display search results
    displayResults(results, query) {
        if (!this.elements.searchDropdown) return;

        const dropdown = this.elements.searchDropdown;
        
        if (results.length === 0) {
            dropdown.innerHTML = `
                <div class="search-no-results">
                    <i class="fas fa-search"></i>
                    <p>No products found for "${query}"</p>
                </div>
            `;
        } else {
            const resultsHTML = results.map((product, index) => `
                <a href="/products/${product._id}" class="search-result-item" data-index="${index}">
                    <img src="${product.images && product.images.length > 0 ? product.images[0] : '/images/placeholder.jpg'}" 
                         alt="${product.name}" 
                         class="search-result-image"
                         onerror="this.src='/images/placeholder.jpg'">
                    <div class="search-result-content">
                        <div class="search-result-title">${this.highlightQuery(product.name, query)}</div>
                        <div class="search-result-category">${product.category?.name || 'Uncategorized'}</div>
                    </div>
                    <div class="search-result-price">
                        ${product.salePrice ? 
                            `<span class="sale-price">$${product.salePrice.toFixed(2)}</span>` : 
                            `$${product.price.toFixed(2)}`
                        }
                    </div>
                </a>
            `).join('');

            dropdown.innerHTML = `
                <div class="search-results">
                    ${resultsHTML}
                </div>
                <div class="search-view-all">
                    <a href="/products?search=${encodeURIComponent(query)}">
                        View all results for "${query}"
                    </a>
                </div>
            `;
        }

        this.showDropdown();
        this.bindResultEvents();
    },

    // Highlight search query in results
    highlightQuery(text, query) {
        if (!query) return text;
        
        const regex = new RegExp(`(${query})`, 'gi');
        return text.replace(regex, '<mark>$1</mark>');
    },

    // Show loading state
    showLoadingState() {
        if (!this.elements.searchDropdown) return;

        this.elements.searchDropdown.innerHTML = `
            <div class="search-loading">
                <i class="fas fa-spinner fa-spin"></i>
                <p>Searching...</p>
            </div>
        `;
        this.showDropdown();
    },

    // Show error state
    showErrorState() {
        if (!this.elements.searchDropdown) return;

        this.elements.searchDropdown.innerHTML = `
            <div class="search-no-results">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Something went wrong. Please try again.</p>
            </div>
        `;
        this.showDropdown();
    },

    // Show search dropdown
    showDropdown() {
        if (this.elements.searchDropdown) {
            this.elements.searchDropdown.classList.add('active');
        }
    },

    // Hide search dropdown
    hideDropdown() {
        if (this.elements.searchDropdown) {
            this.elements.searchDropdown.classList.remove('active');
        }
    },

    // Bind events to search result items
    bindResultEvents() {
        const resultItems = this.elements.searchDropdown.querySelectorAll('.search-result-item');
        
        resultItems.forEach((item, index) => {
            item.addEventListener('click', () => {
                this.hideDropdown();
                this.clearSearch();
            });

            item.addEventListener('mouseenter', () => {
                this.highlightResult(index);
            });
        });
    },

    // Handle keyboard navigation in search results
    handleKeyNavigation(e) {
        const resultItems = this.elements.searchDropdown.querySelectorAll('.search-result-item');
        const highlighted = this.elements.searchDropdown.querySelector('.search-result-item.highlighted');
        
        let currentIndex = highlighted ? Array.from(resultItems).indexOf(highlighted) : -1;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                currentIndex = Math.min(currentIndex + 1, resultItems.length - 1);
                this.highlightResult(currentIndex);
                break;

            case 'ArrowUp':
                e.preventDefault();
                currentIndex = Math.max(currentIndex - 1, 0);
                this.highlightResult(currentIndex);
                break;

            case 'Enter':
                e.preventDefault();
                if (highlighted) {
                    highlighted.click();
                } else if (this.state.currentQuery) {
                    this.performSearch(this.state.currentQuery);
                }
                break;

            case 'Escape':
                e.preventDefault();
                this.hideDropdown();
                this.elements.searchInput.blur();
                break;
        }
    },

    // Highlight specific search result
    highlightResult(index) {
        const resultItems = this.elements.searchDropdown.querySelectorAll('.search-result-item');
        
        // Remove existing highlights
        resultItems.forEach(item => item.classList.remove('highlighted'));
        
        // Add highlight to current item
        if (resultItems[index]) {
            resultItems[index].classList.add('highlighted');
            resultItems[index].scrollIntoView({ block: 'nearest' });
        }
    },

    // Perform full search (redirect to search page)
    performSearch(query) {
        if (!query.trim()) return;
        
        window.location.href = `/products?search=${encodeURIComponent(query.trim())}`;
    },

    // Clear search input and hide dropdown
    clearSearch() {
        if (this.elements.searchInput) {
            this.elements.searchInput.value = '';
        }
        if (this.elements.mobileSearchInput) {
            this.elements.mobileSearchInput.value = '';
        }
        
        this.state.currentQuery = '';
        this.state.results = [];
        this.hideDropdown();
    },

    // Get search suggestions based on popular searches or categories
    async getSearchSuggestions() {
        try {
            const response = await fetch('/api/search/suggestions', {
                method: 'GET',
                credentials: 'same-origin'
            });

            if (response.ok) {
                const data = await response.json();
                return data.suggestions || [];
            }
        } catch (error) {
            console.warn('Could not fetch search suggestions:', error);
        }
        
        return [];
    },

    // Show search suggestions when input is focused with no query
    async showSuggestions() {
        if (this.state.currentQuery.length > 0) return;

        const suggestions = await this.getSearchSuggestions();
        
        if (suggestions.length > 0) {
            const suggestionsHTML = suggestions.map(suggestion => `
                <div class="search-suggestion" data-query="${suggestion.query}">
                    <i class="fas fa-search"></i>
                    <span>${suggestion.query}</span>
                    ${suggestion.count ? `<small>(${suggestion.count})</small>` : ''}
                </div>
            `).join('');

            this.elements.searchDropdown.innerHTML = `
                <div class="search-suggestions">
                    <div class="suggestion-header">Popular Searches</div>
                    ${suggestionsHTML}
                </div>
            `;

            this.showDropdown();
            this.bindSuggestionEvents();
        }
    },

    // Bind events to search suggestions
    bindSuggestionEvents() {
        const suggestions = this.elements.searchDropdown.querySelectorAll('.search-suggestion');
        
        suggestions.forEach(suggestion => {
            suggestion.addEventListener('click', () => {
                const query = suggestion.getAttribute('data-query');
                this.elements.searchInput.value = query;
                this.performSearch(query);
            });
        });
    }
};

// Initialize search when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        Search.init();
    });
} else {
    Search.init();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Search;
} else {
    window.Search = Search;
}
