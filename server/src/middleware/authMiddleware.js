const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const { verifyAccessToken } = require('../utils/jwt');

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Authentication required. Please log in.',
        code: 'NO_TOKEN',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        message: 'Authentication token is empty.',
        code: 'NO_TOKEN',
      });
    }

    const decoded = verifyAccessToken(token);

    if (decoded.jti) {
      const revoked = await RevokedToken.exists({ jti: decoded.jti });
      if (revoked) {
        return res.status(401).json({
          message: 'Session has been logged out. Please log in again.',
          code: 'TOKEN_REVOKED',
        });
      }
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({
        message: 'Account associated with this token no longer exists.',
        code: 'USER_NOT_FOUND',
      });
    }

    req.user = user;
    req.auth = {
      jti: decoded.jti,
      issuedAt: decoded.iat ? decoded.iat * 1000 : null,
      expiresAt: decoded.exp ? decoded.exp * 1000 : null,
    };

    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Your session has expired. Please log in again.',
        code: 'TOKEN_EXPIRED',
        expiredAt: error.expiredAt,
      });
    }

    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      return res.status(401).json({
        message: 'Invalid authentication token.',
        code: 'INVALID_TOKEN',
      });
    }

    return next(error);
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: 'Authentication required.',
        code: 'NO_USER',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
        code: 'FORBIDDEN',
        requiredRoles: allowedRoles,
        currentRole: req.user.role,
      });
    }

    return next();
  };
}

module.exports = { protect, authorize };
