const express = require('express');
const router = express.Router();
const controller = require('./common.auth.controller');
const { authenticateToken } = require('../../middleware/auth');

router.post('/forgot-password', controller.forgotPassword);
router.post('/reset-password', controller.resetPassword);
router.get('/me', authenticateToken, controller.getMe);
router.put('/profile', authenticateToken, controller.updateProfile);
router.post('/logout', authenticateToken, controller.logout);

module.exports = router;
