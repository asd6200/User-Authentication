const express = require('express');
const { getDashboard, getAdminUsers } = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/dashboard', protect, getDashboard);
router.get('/admin/users', protect, authorize('admin'), getAdminUsers);

module.exports = router;
