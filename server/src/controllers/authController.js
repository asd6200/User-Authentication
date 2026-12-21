const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const { signAccessToken } = require('../utils/jwt');

const ROLE_PERMISSIONS = {
  user: ['dashboard:read', 'profile:read', 'session:refresh'],
  admin: ['dashboard:read', 'profile:read', 'session:refresh', 'users:list', 'admin:panel'],
};

function buildAuthResponse(user, tokenMeta) {
  return {
    token: tokenMeta.token,
    issuedAt: tokenMeta.issuedAt,
    expiresAt: tokenMeta.expiresAt,
    expiresIn: tokenMeta.expiresIn,
    user: user.toPublicJSON(),
    permissions: ROLE_PERMISSIONS[user.role] || ROLE_PERMISSIONS.user,
  };
}

async function revokeCurrentToken(auth) {
  if (!auth?.jti || !auth?.expiresAt) {
    return;
  }
  await RevokedToken.updateOne(
    { jti: auth.jti },
    { $setOnInsert: { jti: auth.jti, expiresAt: new Date(auth.expiresAt) } },
    { upsert: true }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({
        message: 'Name, email, and password are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: String(password),
      role: 'user',
      lastLoginAt: new Date(),
    });

    const tokenMeta = signAccessToken(user);
    return res.status(201).json({
      message: 'Account registered successfully.',
      ...buildAuthResponse(user, tokenMeta),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstError = Object.values(error.errors)[0]?.message || 'Validation failed.';
      return res.status(400).json({ message: firstError });
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password, expiresIn } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    const isPasswordValid = await user.comparePassword(String(password));
    if (!isPasswordValid) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    // Allow bounded short-TTL testing from UI if valid preset is requested
    const allowedPresets = ['10s', '1m', '5m', '15m', '1h'];
    const tokenTtl = allowedPresets.includes(expiresIn) ? expiresIn : undefined;

    const tokenMeta = signAccessToken(user, tokenTtl);
    return res.status(200).json({
      message: 'Logged in successfully.',
      ...buildAuthResponse(user, tokenMeta),
    });
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    await revokeCurrentToken(req.auth);
    return res.status(200).json({
      message: 'Logged out successfully. Token has been revoked.',
    });
  } catch (error) {
    return next(error);
  }
}

async function refreshSession(req, res, next) {
  try {
    await revokeCurrentToken(req.auth);
    const tokenMeta = signAccessToken(req.user);
    return res.status(200).json({
      message: 'Session refreshed.',
      ...buildAuthResponse(req.user, tokenMeta),
    });
  } catch (error) {
    return next(error);
  }
}

async function getMe(req, res) {
  const now = Date.now();
  const expiresAt = req.auth?.expiresAt || null;
  const remainingSeconds = expiresAt ? Math.max(0, Math.floor((expiresAt - now) / 1000)) : null;

  return res.status(200).json({
    user: req.user.toPublicJSON(),
    permissions: ROLE_PERMISSIONS[req.user.role] || ROLE_PERMISSIONS.user,
    session: {
      jti: req.auth?.jti,
      issuedAt: req.auth?.issuedAt,
      expiresAt,
      remainingSeconds,
    },
  });
}

module.exports = {
  register,
  login,
  logout,
  refreshSession,
  getMe,
  ROLE_PERMISSIONS,
};
