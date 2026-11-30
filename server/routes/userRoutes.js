const express = require('express');
const router = express.Router();
const {
  sendLoginOtp,
  verifyLoginOtp,
  sendRegisterOtp,
  verifyRegisterOtp,
  registerUser,
  loginUser,
  getMe,
  clearUserData,
  deleteUserAccount,
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

// OTP Authentication Routes
router.post('/login/send-otp', sendLoginOtp);
router.post('/login/verify-otp', verifyLoginOtp);
router.post('/register/send-otp', sendRegisterOtp);
router.post('/register/verify-otp', verifyRegisterOtp);

// Direct / Fallback Password Authentication Routes
router.post('/', registerUser);
router.post('/login', loginUser);

// Profile & Data Management
router.get('/me', protect, getMe);
router.delete('/clear-data', protect, clearUserData);
router.delete('/account', protect, deleteUserAccount);

module.exports = router;
