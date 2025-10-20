// Invoice management functions
let currentEditingInvoiceId = null;

function generateInvoiceId() {
    return 'INV-' + Date.now().toString().slice(-6);
}

function getInvoices() {
    return JSON.parse(localStorage.getItem('invoices')) || [];
}

function saveInvoices(invoices) {
    localStorage.setItem('invoices', JSON.stringify(invoices));
}

function createInvoice(clientName, orders) {
    const invoices = getInvoices();
    const totalAmount = orders.reduce((sum, order) => sum + parseFloat(order.amount), 0);
    
    const invoice = {
        id: generateInvoiceId(),
        clientName,
        orders,
        totalAmount,
        status: 'active',
        createdDate: new Date().toISOString(),
        lastUpdated: new Date().toISOString()
    };
    
    invoices.push(invoice);
    saveInvoices(invoices);
    
    // Add transaction record
    addTransaction(`Invoice ${invoice.id} created`, totalAmount, 'invoice_created');
    
    return invoice;
}

function updateInvoice(invoiceId, clientName, orders) {
    const invoices = getInvoices();
    const invoiceIndex = invoices.findIndex(inv => inv.id === invoiceId);
    
    if (invoiceIndex !== -1) {
        const totalAmount = orders.reduce((sum, order) => sum + parseFloat(order.amount), 0);
        
        invoices[invoiceIndex].clientName = clientName;
        invoices[invoiceIndex].orders = orders;
        invoices[invoiceIndex].totalAmount = totalAmount;
        invoices[invoiceIndex].lastUpdated = new Date().toISOString();
        
        saveInvoices(invoices);
        
        // Add transaction record
        addTransaction(`Invoice ${invoiceId} updated`, totalAmount, 'invoice_updated');
        
        return invoices[invoiceIndex];
    }
    
    return null;
}

function updateInvoiceStatus(invoiceId, status) {
    const invoices = getInvoices();
    const invoiceIndex = invoices.findIndex(inv => inv.id === invoiceId);
    
    if (invoiceIndex !== -1) {
        invoices[invoiceIndex].status = status;
        invoices[invoiceIndex].lastUpdated = new Date().toISOString();
        
        saveInvoices(invoices);
        
        // If marked as paid, add to wallet
        if (status === 'paid') {
            const wallet = getWallet();
            wallet.balance += invoices[invoiceIndex].totalAmount;
            saveWallet(wallet);
            
            // Add transaction record
            addTransaction(`Payment received for invoice ${invoiceId}`, invoices[invoiceIndex].totalAmount, 'payment_received');
            
            showNotification(`Invoice ${invoiceId} marked as paid. KES ${invoices[invoiceIndex].totalAmount.toFixed(2)} added to wallet.`, 'success');
        } else {
            showNotification(`Invoice ${invoiceId} status updated to ${status}`, 'success');
        }
        
        return invoices[invoiceIndex];
    }
    
    return null;
}

function deleteInvoice(invoiceId) {
    const invoices = getInvoices();
    const invoiceIndex = invoices.findIndex(inv => inv.id === invoiceId);
    
    if (invoiceIndex !== -1) {
        invoices.splice(invoiceIndex, 1);
        saveInvoices(invoices);
        
        showNotification(`Invoice ${invoiceId} deleted`, 'success');
        return true;
    }
    
    return false;
}

function loadActiveInvoices() {
    const invoices = getInvoices();
    const activeInvoices = invoices.filter(inv => inv.status === 'active');
    
    const tableBody = document.getElementById('active-invoices-table').querySelector('tbody');
    tableBody.innerHTML = '';
    
    if (activeInvoices.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" class="no-data">No active invoices</td></tr>';
        return;
    }
    
    activeInvoices.forEach(invoice => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${invoice.id}</td>
            <td>${invoice.clientName}</td>
            <td>${formatDate(invoice.createdDate)}</td>
            <td>KES ${invoice.totalAmount.toFixed(2)}</td>
            <td><span class="status-badge status-active">Active</span></td>
            <td class="action-buttons">
                <button class="action-btn view" data-id="${invoice.id}"><i class="fas fa-eye"></i></button>
                <button class="action-btn edit" data-id="${invoice.id}"><i class="fas fa-edit"></i></button>
                <button class="action-btn delete" data-id="${invoice.id}"><i class="fas fa-trash"></i></button>
            </td>
        `;
        tableBody.appendChild(row);
    });
    
    // Add event listeners to action buttons
    document.querySelectorAll('.action-btn.view').forEach(btn => {
        btn.addEventListener('click', function() {
            const invoiceId = this.getAttribute('data-id');
            viewInvoice(invoiceId);
        });
    });
    
    document.querySelectorAll('.action-btn.edit').forEach(btn => {
        btn.addEventListener('click', function() {
            const invoiceId = this.getAttribute('data-id');
            editInvoice(invoiceId);
        });
    });
    
    document.querySelectorAll('.action-btn.delete').forEach(btn => {
        btn.addEventListener('click', function() {
            const invoiceId = this.getAttribute('data-id');
            if (confirm('Are you sure you want to delete this invoice?')) {
                deleteInvoice(invoiceId);
                loadActiveInvoices();
                updateDashboardStats();
            }
        });
    });
}

function loadPreviousInvoices() {
    const invoices = getInvoices();
    const previousInvoices = invoices.filter(inv => inv.status !== 'active');
    
    const tableBody = document.getElementById('previous-invoices-table').querySelector('tbody');
    tableBody.innerHTML = '';
    
    if (previousInvoices.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" class="no-data">No previous invoices</td></tr>';
        return;
    }
    
    previousInvoices.forEach(invoice => {
        let statusClass = 'status-submitted';
        let statusText = 'Submitted';
        
        if (invoice.status === 'paid') {
            statusClass = 'status-paid';
            statusText = 'Paid';
        }
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${invoice.id}</td>
            <td>${invoice.clientName}</td>
            <td>${formatDate(invoice.createdDate)}</td>
            <td>KES ${invoice.totalAmount.toFixed(2)}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td class="action-buttons">
                <button class="action-btn view" data-id="${invoice.id}"><i class="fas fa-eye"></i></button>
            </td>
        `;
        tableBody.appendChild(row);
    });
    
    // Add event listeners to view buttons
    document.querySelectorAll('#previous-invoices-table .action-btn.view').forEach(btn => {
        btn.addEventListener('click', function() {
            const invoiceId = this.getAttribute('data-id');
            viewInvoice(invoiceId);
        });
    });
}

function viewInvoice(invoiceId) {
    const invoices = getInvoices();
    const invoice = invoices.find(inv => inv.id === invoiceId);
    
    if (!invoice) {
        showNotification('Invoice not found', 'error');
        return;
    }
    
    const invoiceDetails = document.getElementById('invoice-details');
    invoiceDetails.innerHTML = `
        <div class="invoice-detail-item">
            <h3>Invoice ID</h3>
            <p>${invoice.id}</p>
        </div>
        <div class="invoice-detail-item">
            <h3>Client Name</h3>
            <p>${invoice.clientName}</p>
        </div>
        <div class="invoice-detail-item">
            <h3>Status</h3>
            <p><span class="status-badge status-${invoice.status}">${invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}</span></p>
        </div>
        <div class="invoice-detail-item">
            <h3>Order Details</h3>
            <div class="order-details">
                <div class="order-details-header">Title</div>
                <div class="order-details-header">Date Assigned</div>
                <div class="order-details-header">Pages</div>
                <div class="order-details-header">Amount</div>
                
                ${invoice.orders.map(order => `
                    <div class="order-item-detail">${order.title}</div>
                    <div class="order-item-detail">${formatDate(order.dateAssigned)}</div>
                    <div class="order-item-detail">${order.pages}</div>
                    <div class="order-item-detail">KES ${parseFloat(order.amount).toFixed(2)}</div>
                `).join('')}
            </div>
        </div>
        <div class="invoice-total">
            Total: KES ${invoice.totalAmount.toFixed(2)}
        </div>
        <div class="invoice-detail-item">
            <h3>Payment Instructions</h3>
            <p>Pay via M-Pesa:</p>
            <p>1. Go to M-Pesa menu</p>
            <p>2. Select "Pay Bill"</p>
            <p>3. Enter Business No: <strong>123456</strong></p>
            <p>4. Enter Account No: <strong>${invoice.id}</strong></p>
            <p>5. Enter Amount: <strong>KES ${invoice.totalAmount.toFixed(2)}</strong></p>
            <p>6. Enter your M-Pesa PIN and send</p>
        </div>
    `;
    
    // Update modal actions based on invoice status
    const editBtn = document.getElementById('edit-invoice-btn');
    const submitBtn = document.getElementById('mark-submitted-btn');
    const paidBtn = document.getElementById('mark-paid-btn');
    
    if (invoice.status === 'active') {
        editBtn.style.display = 'inline-block';
        submitBtn.style.display = 'inline-block';
        paidBtn.style.display = 'inline-block';
        
        editBtn.onclick = function() {
            document.getElementById('invoice-modal').style.display = 'none';
            editInvoice(invoiceId);
        };
        
        submitBtn.onclick = function() {
            updateInvoiceStatus(invoiceId, 'submitted');
            document.getElementById('invoice-modal').style.display = 'none';
            loadActiveInvoices();
            loadPreviousInvoices();
            updateDashboardStats();
        };
        
        paidBtn.onclick = function() {
            updateInvoiceStatus(invoiceId, 'paid');
            document.getElementById('invoice-modal').style.display = 'none';
            loadActiveInvoices();
            loadPreviousInvoices();
            updateDashboardStats();
        };
    } else {
        editBtn.style.display = 'none';
        submitBtn.style.display = 'none';
        paidBtn.style.display = 'none';
    }
    
    document.getElementById('invoice-modal').style.display = 'block';
}

function editInvoice(invoiceId) {
    const invoices = getInvoices();
    const invoice = invoices.find(inv => inv.id === invoiceId);
    
    if (!invoice) {
        showNotification('Invoice not found', 'error');
        return;
    }
    
    currentEditingInvoiceId = invoiceId;
    
    // Populate form with invoice data
    document.getElementById('edit-client-name').value = invoice.clientName;
    
    const ordersContainer = document.getElementById('edit-orders-container');
    ordersContainer.innerHTML = '<h3>Order Details</h3>';
    
    invoice.orders.forEach((order, index) => {
        const orderItem = document.createElement('div');
        orderItem.className = 'order-item';
        orderItem.innerHTML = `
            <div class="form-row">
                <div class="form-group">
                    <label for="edit-order-title-${index}">Order Title</label>
                    <input type="text" id="edit-order-title-${index}" class="edit-order-title" value="${order.title}" required>
                </div>
                <div class="form-group">
                    <label for="edit-date-assigned-${index}">Date Assigned</label>
                    <input type="date" id="edit-date-assigned-${index}" class="edit-date-assigned" value="${order.dateAssigned}" required>
                </div>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label for="edit-pages-${index}">Pages</label>
                    <input type="number" id="edit-pages-${index}" class="edit-pages" min="1" value="${order.pages}" required>
                </div>
                <div class="form-group">
                    <label for="edit-amount-${index}">Amount (KES)</label>
                    <input type="number" id="edit-amount-${index}" class="edit-amount" min="0" step="0.01" value="${order.amount}" required>
                </div>
            </div>
            ${index > 0 ? '<button type="button" class="btn-secondary remove-order">Remove Order</button>' : ''}
        `;
        ordersContainer.appendChild(orderItem);
    });
    
    // Add event listeners to remove buttons
    document.querySelectorAll('.remove-order').forEach(btn => {
        btn.addEventListener('click', function() {
            this.parentElement.remove();
        });
    });
    
    document.getElementById('edit-invoice-modal').style.display = 'block';
}

// Event listeners for invoices
document.addEventListener('DOMContentLoaded', function() {
    // Create invoice form
    const invoiceForm = document.getElementById('invoice-form');
    if (invoiceForm) {
        invoiceForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const clientName = document.getElementById('client-name').value;
            const orderTitles = document.querySelectorAll('.order-title');
            const datesAssigned = document.querySelectorAll('.date-assigned');
            const pages = document.querySelectorAll('.pages');
            const amounts = document.querySelectorAll('.amount');
            
            const orders = [];
            for (let i = 0; i < orderTitles.length; i++) {
                orders.push({
                    title: orderTitles[i].value,
                    dateAssigned: datesAssigned[i].value,
                    pages: parseInt(pages[i].value),
                    amount: parseFloat(amounts[i].value)
                });
            }
            
            const invoice = createInvoice(clientName, orders);
            showNotification(`Invoice ${invoice.id} created successfully!`, 'success');
            
            // Reset form
            invoiceForm.reset();
            
            // Keep only one order item
            const orderItems = document.querySelectorAll('.order-item');
            for (let i = 1; i < orderItems.length; i++) {
                orderItems[i].remove();
            }
            
            // Update UI
            updateDashboardStats();
            if (document.getElementById('active-invoices').classList.contains('active')) {
                loadActiveInvoices();
            }
        });
    }
    
    // Add order button
    const addOrderBtn = document.getElementById('add-order');
    if (addOrderBtn) {
        addOrderBtn.addEventListener('click', function() {
            const ordersContainer = document.querySelector('.orders-container');
            const orderCount = document.querySelectorAll('.order-item').length;
            
            const orderItem = document.createElement('div');
            orderItem.className = 'order-item';
            orderItem.innerHTML = `
                <div class="form-row">
                    <div class="form-group">
                        <label for="order-title-${orderCount}">Order Title</label>
                        <input type="text" id="order-title-${orderCount}" class="order-title" required>
                    </div>
                    <div class="form-group">
                        <label for="date-assigned-${orderCount}">Date Assigned</label>
                        <input type="date" id="date-assigned-${orderCount}" class="date-assigned" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="pages-${orderCount}">Pages</label>
                        <input type="number" id="pages-${orderCount}" class="pages" min="1" required>
                    </div>
                    <div class="form-group">
                        <label for="amount-${orderCount}">Amount (KES)</label>
                        <input type="number" id="amount-${orderCount}" class="amount" min="0" step="0.01" required>
                    </div>
                </div>
                <button type="button" class="btn-secondary remove-order">Remove Order</button>
            `;
            ordersContainer.appendChild(orderItem);
            
            // Add event listener to remove button
            orderItem.querySelector('.remove-order').addEventListener('click', function() {
                this.parentElement.remove();
            });
        });
    }
    
    // Edit invoice form
    const editInvoiceForm = document.getElementById('edit-invoice-form');
    if (editInvoiceForm) {
        editInvoiceForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const clientName = document.getElementById('edit-client-name').value;
            const orderTitles = document.querySelectorAll('.edit-order-title');
            const datesAssigned = document.querySelectorAll('.edit-date-assigned');
            const pages = document.querySelectorAll('.edit-pages');
            const amounts = document.querySelectorAll('.edit-amount');
            
            const orders = [];
            for (let i = 0; i < orderTitles.length; i++) {
                orders.push({
                    title: orderTitles[i].value,
                    dateAssigned: datesAssigned[i].value,
                    pages: parseInt(pages[i].value),
                    amount: parseFloat(amounts[i].value)
                });
            }
            
            const updatedInvoice = updateInvoice(currentEditingInvoiceId, clientName, orders);
            if (updatedInvoice) {
                showNotification(`Invoice ${updatedInvoice.id} updated successfully!`, 'success');
                document.getElementById('edit-invoice-modal').style.display = 'none';
                
                // Update UI
                updateDashboardStats();
                loadActiveInvoices();
                if (document.getElementById('invoice-modal').style.display === 'block') {
                    viewInvoice(currentEditingInvoiceId);
                }
            }
        });
    }
    
    // Add order button in edit modal
    const addEditOrderBtn = document.getElementById('add-edit-order');
    if (addEditOrderBtn) {
        addEditOrderBtn.addEventListener('click', function() {
            const ordersContainer = document.getElementById('edit-orders-container');
            const orderCount = document.querySelectorAll('#edit-orders-container .order-item').length;
            
            const orderItem = document.createElement('div');
            orderItem.className = 'order-item';
            orderItem.innerHTML = `
                <div class="form-row">
                    <div class="form-group">
                        <label for="edit-order-title-${orderCount}">Order Title</label>
                        <input type="text" id="edit-order-title-${orderCount}" class="edit-order-title" required>
                    </div>
                    <div class="form-group">
                        <label for="edit-date-assigned-${orderCount}">Date Assigned</label>
                        <input type="date" id="edit-date-assigned-${orderCount}" class="edit-date-assigned" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="edit-pages-${orderCount}">Pages</label>
                        <input type="number" id="edit-pages-${orderCount}" class="edit-pages" min="1" required>
                    </div>
                    <div class="form-group">
                        <label for="edit-amount-${orderCount}">Amount (KES)</label>
                        <input type="number" id="edit-amount-${orderCount}" class="edit-amount" min="0" step="0.01" required>
                    </div>
                </div>
                <button type="button" class="btn-secondary remove-order">Remove Order</button>
            `;
            ordersContainer.appendChild(orderItem);
            
            // Add event listener to remove button
            orderItem.querySelector('.remove-order').addEventListener('click', function() {
                this.parentElement.remove();
            });
        });
    }
});