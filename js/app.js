// Main application controller
document.addEventListener('DOMContentLoaded', function() {
    // Initialize the application
    initApp();
    
    // Navigation
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.getAttribute('data-section');
            showSection(section);
            
            // Update active nav item
            navItems.forEach(nav => nav.classList.remove('active'));
            this.classList.add('active');
        });
    });
    
    // Modal close buttons
    const modals = document.querySelectorAll('.modal');
    const closeButtons = document.querySelectorAll('.close, .cancel-withdraw, .cancel-edit');
    
    closeButtons.forEach(button => {
        button.addEventListener('click', function() {
            modals.forEach(modal => {
                modal.style.display = 'none';
            });
        });
    });
    
    // Close modal when clicking outside
    window.addEventListener('click', function(e) {
        modals.forEach(modal => {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
});

function initApp() {
    // Check if user is logged in
    if (isLoggedIn()) {
        showDashboard();
        updateDashboardStats();
        loadActiveInvoices();
        loadPreviousInvoices();
        loadTransactions();
    } else {
        showLoginScreen();
    }
}

function showLoginScreen() {
    document.getElementById('login-screen').classList.add('active');
    document.getElementById('dashboard').classList.remove('active');
}

function showDashboard() {
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('dashboard').classList.add('active');
    document.getElementById('user-email').textContent = getCurrentUser().email;
}

function showSection(sectionId) {
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => {
        section.classList.remove('active');
    });
    
    document.getElementById(sectionId).classList.add('active');
    
    // Refresh data if needed
    if (sectionId === 'dashboard-home') {
        updateDashboardStats();
    } else if (sectionId === 'active-invoices') {
        loadActiveInvoices();
    } else if (sectionId === 'previous-invoices') {
        loadPreviousInvoices();
    } else if (sectionId === 'wallet') {
        checkWithdrawalDate();
        loadTransactions();
    }
}

function updateDashboardStats() {
    const invoices = getInvoices();
    const wallet = getWallet();
    
    const activeInvoices = invoices.filter(inv => inv.status === 'active');
    const paidInvoices = invoices.filter(inv => inv.status === 'paid');
    const totalRevenue = paidInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    
    document.getElementById('wallet-balance').textContent = wallet.balance.toFixed(2);
    document.getElementById('active-invoices-count').textContent = activeInvoices.length;
    document.getElementById('paid-invoices-count').textContent = paidInvoices.length;
    document.getElementById('total-revenue').textContent = totalRevenue.toFixed(2);
    
    // Update recent activity
    updateRecentActivity();
}

function updateRecentActivity() {
    const invoices = getInvoices();
    const transactions = getTransactions();
    
    // Combine and sort by date (newest first)
    const activities = [
        ...invoices.map(inv => ({
            type: 'invoice',
            description: `Invoice ${inv.id} created for ${inv.clientName}`,
            date: new Date(inv.createdDate),
            amount: inv.totalAmount
        })),
        ...transactions.map(trans => ({
            type: 'transaction',
            description: trans.description,
            date: new Date(trans.date),
            amount: trans.amount
        }))
    ].sort((a, b) => b.date - a.date).slice(0, 5); // Get 5 most recent
    
    const activityList = document.getElementById('recent-activity-list');
    activityList.innerHTML = '';
    
    if (activities.length === 0) {
        activityList.innerHTML = '<p class="no-data">No recent activity</p>';
        return;
    }
    
    activities.forEach(activity => {
        const activityItem = document.createElement('div');
        activityItem.className = 'activity-item';
        activityItem.innerHTML = `
            <div class="activity-description">${activity.description}</div>
            <div class="activity-date">${formatDate(activity.date)}</div>
            <div class="activity-amount">KES ${activity.amount.toFixed(2)}</div>
        `;
        activityList.appendChild(activityItem);
    });
}

function formatDate(date) {
    return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function showNotification(message, type = 'info') {
    const notification = document.getElementById('notification');
    const notificationText = document.getElementById('notification-text');
    
    notificationText.textContent = message;
    notification.className = `notification ${type}`;
    notification.classList.remove('hidden');
    
    setTimeout(() => {
        notification.classList.add('hidden');
    }, 3000);
}