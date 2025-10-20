const express = require('express');
const router = express.Router();
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const dataPath = path.join(__dirname, '../data');

// M-Pesa API credentials (replace with actual values)
const MPESA_CONFIG = {
    consumerKey: 'YOUR_CONSUMER_KEY',
    consumerSecret: 'YOUR_CONSUMER_SECRET',
    shortCode: 'YOUR_PAYBILL_NUMBER',
    passkey: 'YOUR_PASSKEY',
    callbackURL: 'YOUR_CALLBACK_URL'
};

// Helper function to read/write data (same as in invoices.js)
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

// Get M-Pesa access token
async function getAccessToken() {
    try {
        const auth = Buffer.from(`${MPESA_CONFIG.consumerKey}:${MPESA_CONFIG.consumerSecret}`).toString('base64');
        
        const response = await axios.get('https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials', {
            headers: {
                Authorization: `Basic ${auth}`
            }
        });
        
        return response.data.access_token;
    } catch (error) {
        console.error('Error getting access token:', error);
        throw error;
    }
}

// Initiate STK push (M-Pesa payment request)
router.post('/stkpush', async (req, res) => {
    try {
        const { phoneNumber, amount, accountReference } = req.body;
        
        const accessToken = await getAccessToken();
        
        const timestamp = new Date().toISOString().replace(/[-:.]/g, '').slice(0, -4);
        const password = Buffer.from(`${MPESA_CONFIG.shortCode}${MPESA_CONFIG.passkey}${timestamp}`).toString('base64');
        
        const requestData = {
            BusinessShortCode: MPESA_CONFIG.shortCode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: 'CustomerPayBillOnline',
            Amount: amount,
            PartyA: phoneNumber,
            PartyB: MPESA_CONFIG.shortCode,
            PhoneNumber: phoneNumber,
            CallBackURL: MPESA_CONFIG.callbackURL,
            AccountReference: accountReference,
            TransactionDesc: 'Payment for invoice'
        };
        
        const response = await axios.post('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', requestData, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        });
        
        res.json(response.data);
    } catch (error) {
        console.error('Error initiating STK push:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to initiate payment' 
        });
    }
});

// M-Pesa callback handler (for payment notifications)
router.post('/callback', (req, res) => {
    try {
        const callbackData = req.body;
        
        // Process the callback data
        if (callbackData.Body.stkCallback.ResultCode === 0) {
            // Payment was successful
            const metadata = callbackData.Body.stkCallback.CallbackMetadata;
            const amount = metadata.Item.find(item => item.Name === 'Amount').Value;
            const mpesaReceiptNumber = metadata.Item.find(item => item.Name === 'MpesaReceiptNumber').Value;
            const phoneNumber = metadata.Item.find(item => item.Name === 'PhoneNumber').Value;
            
            // Update invoice status and wallet balance
            const invoices = readData('invoices.json');
            const wallet = readData('wallet.json') || { balance: 0 };
            
            const invoice = invoices.find(inv => inv.id === callbackData.Body.stkCallback.MerchantRequestID);
            if (invoice) {
                invoice.status = 'paid';
                invoice.lastUpdated = new Date().toISOString();
                
                // Update wallet balance
                wallet.balance += amount;
                
                // Save changes
                writeData('invoices.json', invoices);
                writeData('wallet.json', wallet);
                
                // Add transaction record
                const transactions = readData('transactions.json');
                transactions.push({
                    id: 'TXN-' + Date.now().toString().slice(-6),
                    description: `Payment received for invoice ${invoice.id}`,
                    amount,
                    type: 'payment_received',
                    date: new Date().toISOString(),
                    status: 'completed'
                });
                writeData('transactions.json', transactions);
            }
        }
        
        // Always acknowledge receipt of callback
        res.json({ ResultCode: 0, ResultDesc: 'Success' });
    } catch (error) {
        console.error('Error processing callback:', error);
        res.status(500).json({ ResultCode: 1, ResultDesc: 'Failed' });
    }
});

// Withdraw funds via M-Pesa
router.post('/withdraw', async (req, res) => {
    try {
        const { phoneNumber, amount } = req.body;
        
        const accessToken = await getAccessToken();
        
        const timestamp = new Date().toISOString().replace(/[-:.]/g, '').slice(0, -4);
        const password = Buffer.from(`${MPESA_CONFIG.shortCode}${MPESA_CONFIG.passkey}${timestamp}`).toString('base64');
        
        const requestData = {
            BusinessShortCode: MPESA_CONFIG.shortCode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: 'BusinessPayment',
            Amount: amount,
            PartyA: MPESA_CONFIG.shortCode,
            PartyB: phoneNumber,
            Remarks: 'Withdrawal from wallet',
            QueueTimeOutURL: MPESA_CONFIG.callbackURL,
            ResultURL: MPESA_CONFIG.callbackURL,
            Occasion: 'Withdrawal'
        };
        
        const response = await axios.post('https://sandbox.safaricom.co.ke/mpesa/b2c/v1/paymentrequest', requestData, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        });
        
        res.json(response.data);
    } catch (error) {
        console.error('Error initiating withdrawal:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to initiate withdrawal' 
        });
    }
});

module.exports = router;