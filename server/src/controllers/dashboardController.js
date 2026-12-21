const User = require('../models/User');
const { ROLE_PERMISSIONS } = require('../controllers/authController');

async function getDashboard(req, res) {
  const now = Date.now();
  const expiresAt = req.auth?.expiresAt || null;

  return res.status(200).json({
    message: `Welcome back, ${req.user.name}.`,
    user: req.user.toPublicJSON(),
    authorization: {
      role: req.user.role,
      permissions: ROLE_PERMISSIONS[req.user.role] || ROLE_PERMISSIONS.user,
      canAccessAdminPanel: req.user.role === 'admin',
    },
    session: {
      jti: req.auth?.jti,
      issuedAt: req.auth?.issuedAt,
      expiresAt,
      remainingSeconds: expiresAt ? Math.max(0, Math.floor((expiresAt - now) / 1000)) : null,
    },
  });
}

async function getAdminUsers(req, res, next) {
  try {
    const users = await User.find({}, '-password').sort({ createdAt: -1 }).lean();
    return res.status(200).json({
      message: 'Admin authorization verified.',
      totalUsers: users.length,
      users: users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        role: u.role,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDashboard,
  getAdminUsers,
};
