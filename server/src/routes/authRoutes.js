const express = require('express');
const {
  register,
  login,
  logout,
  refreshSession,
  getMe,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', protect, logout);
router.post('/refresh', protect, refreshSession);
router.get('/me', protect, getMe);

module.exports = router;
