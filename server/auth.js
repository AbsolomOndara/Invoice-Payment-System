const express = require('express');
const router = express.Router();

const DEFAULT_USER = {
    email: 'absolomjayson46@gmail.com',
    password: '@AbsolomOndara@2321'
};

// Login endpoint
router.post('/login', (req, res) => {
    const { email, password } = req.body;
    
    if (email === DEFAULT_USER.email && password === DEFAULT_USER.password) {
        res.json({ 
            success: true, 
            message: 'Login successful',
            user: DEFAULT_USER
        });
    } else {
        res.status(401).json({ 
            success: false, 
            message: 'Invalid email or password' 
        });
    }
});

module.exports = router;