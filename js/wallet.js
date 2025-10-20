// Wallet and transaction management functions
function getWallet() {
    return JSON.parse(localStorage.getItem('wallet')) || { balance: 0 };
}

function saveWallet(wallet) {
    localStorage.setItem('wallet', JSON.stringify(wallet));
}

function getTransactions() {
    return JSON.parse(localStorage.getItem('transactions')) || [];
}

function saveTransactions(transactions) {
    localStorage.setItem('transactions', JSON.stringify(transactions));
}

function addTransaction(description, amount, type) {
    const transactions = getTransactions();
    
    transactions.push({
        id: 'TXN-' + Date.now().toString().slice(-6),
        description,
        amount,
        type,
        date: new Date().toISOString(),
        status: 'completed'
    });
    
    saveTransactions(transactions);
}

function checkWithdrawalDate() {
    const today = new Date();
    const day = today.getDate();
    const withdrawBtn = document.getElementById('withdraw-btn');
    const withdrawInfo = document.getElementById('withdraw-info');
    
    if (day === 5 || day === 20) {
        withdrawBtn.disabled = false;
        withdrawBtn.textContent = 'Withdraw Funds';
        withdrawInfo.textContent = 'Withdrawals are available today!';
        withdrawInfo.style.color = 'var(--success-color)';
    } else {
        withdrawBtn.disabled = true;
        withdrawBtn.textContent = 'Withdraw Funds (Available on 5th and 20th)';
        withdrawInfo.textContent = 'Withdrawals are only available on the 5th and 20th of each month';
        withdrawInfo.style.color = 'var(--secondary-color)';
    }
}

function loadTransactions() {
    const transactions = getTransactions();
    const tableBody = document.getElementById('transactions-table').querySelector('tbody');
    tableBody.innerHTML = '';
    
    if (transactions.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" class="no-data">No transactions yet</td></tr>';
        return;
    }
    
    // Sort transactions by date (newest first)
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    transactions.forEach(transaction => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${formatDate(transaction.date)}</td>
            <td>${transaction.description}</td>
            <td>KES ${transaction.amount.toFixed(2)}</td>
            <td>${formatTransactionType(transaction.type)}</td>
            <td><span class="status-badge status-paid">Completed</span></td>
        `;
        tableBody.appendChild(row);
    });
    
    // Update wallet balance display
    const wallet = getWallet();
    document.getElementById('current-balance').textContent = wallet.balance.toFixed(2);
    document.getElementById('wallet-balance').textContent = wallet.balance.toFixed(2);
}

function formatTransactionType(type) {
    const typeMap = {
        'invoice_created': 'Invoice Created',
        'invoice_updated': 'Invoice Updated',
        'payment_received': 'Payment Received',
        'withdrawal': 'Withdrawal'
    };
    
    return typeMap[type] || type;
}

function withdrawFunds(amount, phoneNumber) {
    const wallet = getWallet();
    
    if (amount > wallet.balance) {
        showNotification('Insufficient funds in wallet', 'error');
        return false;
    }
    
    // Simulate M-Pesa withdrawal
    // In a real implementation, this would call the Safaricom API
    wallet.balance -= amount;
    saveWallet(wallet);
    
    // Add transaction record
    addTransaction(`Withdrawal to ${phoneNumber}`, amount, 'withdrawal');
    
    showNotification(`KES ${amount.toFixed(2)} withdrawn successfully to ${phoneNumber}`, 'success');
    return true;
}

// Event listeners for wallet
document.addEventListener('DOMContentLoaded', function() {
    // Withdraw button
    const withdrawBtn = document.getElementById('withdraw-btn');
    if (withdrawBtn) {
        withdrawBtn.addEventListener('click', function() {
            document.getElementById('withdraw-modal').style.display = 'block';
        });
    }
    
    // Phone number selection
    const phoneSelect = document.getElementById('withdraw-phone');
    const otherPhoneContainer = document.getElementById('other-phone-container');
    const passwordContainer = document.getElementById('password-container');
    
    if (phoneSelect) {
        phoneSelect.addEventListener('change', function() {
            if (this.value === 'other') {
                otherPhoneContainer.classList.remove('hidden');
                passwordContainer.classList.remove('hidden');
            } else {
                otherPhoneContainer.classList.add('hidden');
                passwordContainer.classList.add('hidden');
            }
        });
    }
    
    // Withdraw form
    const withdrawForm = document.getElementById('withdraw-form');
    if (withdrawForm) {
        withdrawForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const amount = parseFloat(document.getElementById('withdraw-amount').value);
            const phoneSelect = document.getElementById('withdraw-phone');
            const selectedPhone = phoneSelect.value;
            let phoneNumber = selectedPhone;
            
            if (selectedPhone === 'other') {
                phoneNumber = document.getElementById('other-phone').value;
                const password = document.getElementById('withdraw-password').value;
                
                if (password !== '@AbsolomOndara@2321') {
                    showNotification('Invalid password for withdrawal to other number', 'error');
                    return;
                }
            }
            
            // Validate phone number
            if (!/^(\+254|0)[17]\d{8}$/.test(phoneNumber)) {
                showNotification('Please enter a valid Kenyan phone number', 'error');
                return;
            }
            
            // Format phone number to standard format (254...)
            if (phoneNumber.startsWith('0')) {
                phoneNumber = '254' + phoneNumber.substring(1);
            } else if (phoneNumber.startsWith('+254')) {
                phoneNumber = phoneNumber.substring(1);
            }
            
            if (withdrawFunds(amount, phoneNumber)) {
                document.getElementById('withdraw-modal').style.display = 'none';
                withdrawForm.reset();
                otherPhoneContainer.classList.add('hidden');
                passwordContainer.classList.add('hidden');
                
                // Update UI
                updateDashboardStats();
                loadTransactions();
            }
        });
    }
});