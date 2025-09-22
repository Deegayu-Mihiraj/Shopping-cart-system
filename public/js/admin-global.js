// Global Admin Panel Functionality
// Handles sidebar collapse, mobile navigation, and shared admin features

// Sidebar functionality
document.addEventListener('DOMContentLoaded', function() {
    const mobileToggle = document.getElementById('mobileToggle');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const adminSidebar = document.getElementById('adminSidebar');
    const adminMain = document.querySelector('.admin-main');
    const sidebarOverlay = document.getElementById('sidebarOverlay');

    // Mobile sidebar toggle
    function toggleMobileSidebar() {
        adminSidebar.classList.toggle('show');
        sidebarOverlay.classList.toggle('show');
        document.body.style.overflow = adminSidebar.classList.contains('show') ? 'hidden' : '';
    }

    // Desktop sidebar collapse/expand
    function toggleSidebarCollapse() {
        adminSidebar.classList.toggle('collapsed');
        adminMain.classList.toggle('sidebar-collapsed');
        
        // Update toggle icon
        const toggleIcon = sidebarToggle.querySelector('i');
        if (adminSidebar.classList.contains('collapsed')) {
            toggleIcon.className = 'fas fa-angle-right';
            sidebarToggle.title = 'Expand Sidebar';
            // Save state to localStorage
            localStorage.setItem('sidebarCollapsed', 'true');
        } else {
            toggleIcon.className = 'fas fa-angle-left';
            sidebarToggle.title = 'Collapse Sidebar';
            localStorage.setItem('sidebarCollapsed', 'false');
        }
        
        // Force layout recalculation for headers and content
        setTimeout(() => {
            // Force reflow on key elements that need width recalculation
            const keyElements = document.querySelectorAll(
                '.page-header, .admin-header, .filter-toolbar, .bulk-actions-panel, ' +
                '.admin-content, .image-panel, .image-gallery, .dashboard-panel, ' +
                '.admin-table-container, table'
            );
            
            keyElements.forEach(el => {
                if (el) {
                    // Force width recalculation with multiple methods
                    const originalDisplay = el.style.display;
                    el.style.display = 'none';
                    el.offsetHeight; // Trigger reflow
                    el.style.display = originalDisplay || '';
                    
                    // Additional forced reflow
                    el.style.width = 'calc(100% - 1px)';
                    el.offsetWidth;
                    el.style.width = '';
                }
            });
            
            // Handle specific image panels and content areas
            const imagePanels = document.querySelectorAll(
                '.image-upload, .image-preview, .category-tree-item, ' +
                '.image-section, .image-panel, .image-gallery, ' +
                '.testimonial-grid, .category-grid, .upload-form'
            );
            imagePanels.forEach(panel => {
                if (panel) {
                    panel.style.width = '100%';
                    panel.style.maxWidth = '100%';
                    panel.style.boxSizing = 'border-box';
                    panel.style.overflow = panel.classList.contains('testimonial-grid') || 
                                          panel.classList.contains('category-grid') ? 'visible' : 'hidden';
                }
            });
            
            // Special handling for grid containers
            const gridContainers = document.querySelectorAll('.testimonial-grid, .category-grid');
            gridContainers.forEach(grid => {
                if (grid) {
                    grid.style.display = 'grid';
                    grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(280px, 1fr))';
                    grid.style.gap = '1.5rem';
                }
            });
            
            // Handle form elements
            const formElements = document.querySelectorAll('.admin-main .form-group input');
            formElements.forEach(input => {
                if (input) {
                    input.style.width = '100%';
                    input.style.maxWidth = '100%';
                    input.style.boxSizing = 'border-box';
                }
            });
            
            // Trigger resize events for responsive components
            window.dispatchEvent(new Event('resize'));
            
            // Additional layout fix specifically for tables and wide content
            setTimeout(() => {
                const tables = document.querySelectorAll('table, .admin-table');
                tables.forEach(table => {
                    if (table.parentElement) {
                        table.parentElement.style.overflowX = 'auto';
                    }
                });
            }, 100);
            
        }, 350);
    }

    // Restore sidebar state from localStorage
    const savedState = localStorage.getItem('sidebarCollapsed');
    if (savedState === 'true') {
        // Wait for DOM to be fully loaded
        setTimeout(() => {
            toggleSidebarCollapse();
        }, 100);
    }

    // Event listeners
    if (mobileToggle) {
        mobileToggle.addEventListener('click', toggleMobileSidebar);
    }

    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebarCollapse);
    }

    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', toggleMobileSidebar);
    }

    // Close mobile sidebar on window resize if larger screen
    window.addEventListener('resize', function() {
        if (window.innerWidth > 992) {
            adminSidebar.classList.remove('show');
            sidebarOverlay.classList.remove('show');
            document.body.style.overflow = '';
        }
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', function(e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
            e.preventDefault();
            if (window.innerWidth > 992 && sidebarToggle) {
                toggleSidebarCollapse();
            }
        }
    });

    // Show keyboard shortcuts hint for new users (only on dashboard)
    if (window.location.pathname === '/admin' || window.location.pathname === '/admin/') {
        const hasSeenShortcuts = localStorage.getItem('hasSeenKeyboardShortcuts');
        if (!hasSeenShortcuts && typeof showNotification === 'function') {
            setTimeout(() => {
                showNotification('💡 Tip: Use Ctrl+B to toggle sidebar, Ctrl+N for new product, Ctrl+R to refresh!', 'info');
                localStorage.setItem('hasSeenKeyboardShortcuts', 'true');
            }, 2000);
        }
    }

    // Additional admin shortcuts
    document.addEventListener('keydown', function(e) {
        if (e.ctrlKey || e.metaKey) {
            switch(e.key) {
                case 'n':
                    e.preventDefault();
                    if (window.location.pathname.includes('/admin')) {
                        window.location.href = '/admin/products/add';
                    }
                    break;
                case 'r':
                    e.preventDefault();
                    if (typeof refreshDashboard === 'function') {
                        refreshDashboard();
                    } else {
                        window.location.reload();
                    }
                    break;
            }
        }
    });
});

// Global notification function for admin pages
function showNotification(message, type = 'info') {
    // Check if notification function already exists
    if (typeof window.showNotification === 'function') {
        return window.showNotification(message, type);
    }
    
    // Create notification if it doesn't exist
    const notification = document.createElement('div');
    notification.className = `admin-notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check' : type === 'error' ? 'times' : 'info'}-circle"></i>
        <span>${message}</span>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    // Add styles if they don't exist
    if (!document.querySelector('#admin-notification-styles')) {
        const styles = document.createElement('style');
        styles.id = 'admin-notification-styles';
        styles.textContent = `
            .admin-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                background: white;
                padding: 1rem 1.5rem;
                border-radius: 8px;
                box-shadow: 0 4px 16px rgba(0,0,0,0.1);
                border-left: 4px solid #3498db;
                display: flex;
                align-items: center;
                gap: 0.75rem;
                z-index: 10000;
                max-width: 400px;
                opacity: 0;
                transform: translateX(100%);
                transition: all 0.3s ease;
            }
            .admin-notification.success { border-left-color: #27ae60; }
            .admin-notification.error { border-left-color: #e74c3c; }
            .admin-notification.warning { border-left-color: #f39c12; }
            .admin-notification.show {
                opacity: 1;
                transform: translateX(0);
            }
            .admin-notification i {
                color: #3498db;
                font-size: 1.2rem;
            }
            .admin-notification.success i { color: #27ae60; }
            .admin-notification.error i { color: #e74c3c; }
            .admin-notification.warning i { color: #f39c12; }
            .notification-close {
                background: none;
                border: none;
                cursor: pointer;
                color: #666;
                margin-left: auto;
                padding: 0.25rem;
            }
        `;
        document.head.appendChild(styles);
    }
    
    document.body.appendChild(notification);
    
    // Animate in
    setTimeout(() => notification.classList.add('show'), 100);
    
    // Remove after 5 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            if (notification.parentElement) {
                notification.parentElement.removeChild(notification);
            }
        }, 300);
    }, 5000);
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { showNotification };
} else {
    window.AdminGlobal = { showNotification };
}
