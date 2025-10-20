const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const dataPath = path.join(__dirname, '../data');

// Helper function to read data from JSON file
function readData(filename) {
    try {
        const filePath = path.join(dataPath, filename);
        if (fs.existsSync(filePath)) {
            const data = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(data);
        }
        return [];
    } catch (error) {
        console.error(`Error reading ${filename}:`, error);
        return [];
    }
}

// Helper function to write data to JSON file
function writeData(filename, data) {
    try {
        const filePath = path.join(dataPath, filename);
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error(`Error writing ${filename}:`, error);
        return false;
    }
}

// Get all invoices
router.get('/', (req, res) => {
    const invoices = readData('invoices.json');
    res.json(invoices);
});

// Get invoice by ID
router.get('/:id', (req, res) => {
    const invoices = readData('invoices.json');
    const invoice = invoices.find(inv => inv.id === req.params.id);
    
    if (invoice) {
        res.json(invoice);
    } else {
        res.status(404).json({ message: 'Invoice not found' });
    }
});

// Create new invoice
router.post('/', (req, res) => {
    const { clientName, orders } = req.body;
    const invoices = readData('invoices.json');
    
    const totalAmount = orders.reduce((sum, order) => sum + parseFloat(order.amount), 0);
    
    const invoice = {
        id: 'INV-' + Date.now().toString().slice(-6),
        clientName,
        orders,
        totalAmount,
        status: 'active',
        createdDate: new Date().toISOString(),
        lastUpdated: new Date().toISOString()
    };
    
    invoices.push(invoice);
    
    if (writeData('invoices.json', invoices)) {
        res.json({ success: true, invoice });
    } else {
        res.status(500).json({ success: false, message: 'Failed to save invoice' });
    }
});

// Update invoice
router.put('/:id', (req, res) => {
    const { clientName, orders } = req.body;
    const invoices = readData('invoices.json');
    const invoiceIndex = invoices.findIndex(inv => inv.id === req.params.id);
    
    if (invoiceIndex === -1) {
        return res.status(404).json({ message: 'Invoice not found' });
    }
    
    const totalAmount = orders.reduce((sum, order) => sum + parseFloat(order.amount), 0);
    
    invoices[invoiceIndex].clientName = clientName;
    invoices[invoiceIndex].orders = orders;
    invoices[invoiceIndex].totalAmount = totalAmount;
    invoices[invoiceIndex].lastUpdated = new Date().toISOString();
    
    if (writeData('invoices.json', invoices)) {
        res.json({ success: true, invoice: invoices[invoiceIndex] });
    } else {
        res.status(500).json({ success: false, message: 'Failed to update invoice' });
    }
});

// Update invoice status
router.patch('/:id/status', (req, res) => {
    const { status } = req.body;
    const invoices = readData('invoices.json');
    const invoiceIndex = invoices.findIndex(inv => inv.id === req.params.id);
    
    if (invoiceIndex === -1) {
        return res.status(404).json({ message: 'Invoice not found' });
    }
    
    invoices[invoiceIndex].status = status;
    invoices[invoiceIndex].lastUpdated = new Date().toISOString();
    
    if (writeData('invoices.json', invoices)) {
        res.json({ success: true, invoice: invoices[invoiceIndex] });
    } else {
        res.status(500).json({ success: false, message: 'Failed to update invoice status' });
    }
});

// Delete invoice
router.delete('/:id', (req, res) => {
    const invoices = readData('invoices.json');
    const invoiceIndex = invoices.findIndex(inv => inv.id === req.params.id);
    
    if (invoiceIndex === -1) {
        return res.status(404).json({ message: 'Invoice not found' });
    }
    
    invoices.splice(invoiceIndex, 1);
    
    if (writeData('invoices.json', invoices)) {
        res.json({ success: true, message: 'Invoice deleted successfully' });
    } else {
        res.status(500).json({ success: false, message: 'Failed to delete invoice' });
    }
});

module.exports = router;