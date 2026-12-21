const crypto = require('crypto');
const jwt = require('jsonwebtoken');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev_fallback_secret_change_me';
}

function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || '15m';
}

function signAccessToken(user, expiresInOverride) {
  const jti = crypto.randomUUID();
  const expiresIn = expiresInOverride || getJwtExpiresIn();

  const payload = {
    sub: user._id ? user._id.toString() : user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    jti,
  };

  const token = jwt.sign(payload, getJwtSecret(), { expiresIn });
  const decoded = jwt.decode(token);

  return {
    token,
    jti,
    issuedAt: decoded?.iat ? decoded.iat * 1000 : Date.now(),
    expiresAt: decoded?.exp ? decoded.exp * 1000 : null,
    expiresIn,
  };
}

function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret());
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  getJwtExpiresIn,
};
