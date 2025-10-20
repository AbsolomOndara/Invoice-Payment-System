// Authentication functions
const DEFAULT_USER = {
    email: 'absolomjayson46@gmail.com',
    password: '@AbsolomOndara@2321'
};

function isLoggedIn() {
    return localStorage.getItem('loggedIn') === 'true';
}

function getCurrentUser() {
    return JSON.parse(localStorage.getItem('currentUser')) || DEFAULT_USER;
}

function login(email, password) {
    if (email === DEFAULT_USER.email && password === DEFAULT_USER.password) {
        localStorage.setItem('loggedIn', 'true');
        localStorage.setItem('currentUser', JSON.stringify(DEFAULT_USER));
        return true;
    }
    return false;
}

function logout() {
    localStorage.removeItem('loggedIn');
    localStorage.removeItem('currentUser');
    location.reload();
}

// Event listeners for authentication
document.addEventListener('DOMContentLoaded', function() {
    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            
            if (login(email, password)) {
                showDashboard();
                updateDashboardStats();
                loadActiveInvoices();
                loadPreviousInvoices();
                loadTransactions();
                showNotification('Login successful!', 'success');
            } else {
                showNotification('Invalid email or password', 'error');
            }
        });
    }
    
    // Logout button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            logout();
        });
    }
});