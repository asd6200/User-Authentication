const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test_jwt_secret_for_integration';
process.env.JWT_EXPIRES_IN = '15m';

const { createApp } = require('../src/app');
const User = require('../src/models/User');
const RevokedToken = require('../src/models/RevokedToken');

let server;
let baseUrl;

async function jsonFetch(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

describe('User Authentication System API', () => {
  before(async () => {
    const testUri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/auth_system_test';
    await mongoose.connect(testUri);
    await User.deleteMany({});
    await RevokedToken.deleteMany({});

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await User.deleteMany({});
    await RevokedToken.deleteMany({});
    await mongoose.disconnect();
  });

  it('registers a user, hashes password with bcrypt, and rejects duplicate emails', async () => {
    const res = await jsonFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Alice Tester',
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });

    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'alice@example.com');
    assert.equal(res.body.user.role, 'user');
    assert.equal(res.body.user.password, undefined);

    const dbUser = await User.findOne({ email: 'alice@example.com' }).select('+password');
    assert.ok(dbUser);
    assert.notEqual(dbUser.password, 'Password123');
    assert.ok(dbUser.password.startsWith('$2'));

    const dupRes = await jsonFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Alice Dup',
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  it('logs in with valid credentials and rejects wrong passwords', async () => {
    const badRes = await jsonFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'WrongPassword',
      }),
    });
    assert.equal(badRes.status, 401);

    const okRes = await jsonFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });
    assert.equal(okRes.status, 200);
    assert.ok(okRes.body.token);
    assert.equal(okRes.body.user.email, 'alice@example.com');
  });

  it('protects dashboard route with JWT middleware and displays user info', async () => {
    const unauthRes = await jsonFetch('/api/dashboard');
    assert.equal(unauthRes.status, 401);
    assert.equal(unauthRes.body.code, 'NO_TOKEN');

    const loginRes = await jsonFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });

    const dashRes = await jsonFetch('/api/dashboard', {
      headers: { Authorization: `Bearer ${loginRes.body.token}` },
    });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.user.email, 'alice@example.com');
    assert.equal(dashRes.body.authorization.role, 'user');
  });

  it('rejects expired JWT tokens with TOKEN_EXPIRED', async () => {
    const user = await User.findOne({ email: 'alice@example.com' });
    const expiredToken = jwt.sign(
      { sub: user._id.toString(), email: user.email, role: user.role, jti: 'expired-jti' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );

    const res = await jsonFetch('/api/dashboard', {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(res.status, 401);
    assert.equal(res.body.code, 'TOKEN_EXPIRED');
  });

  it('enforces role-based authorization on admin routes', async () => {
    const userLogin = await jsonFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });

    const forbiddenRes = await jsonFetch('/api/admin/users', {
      headers: { Authorization: `Bearer ${userLogin.body.token}` },
    });
    assert.equal(forbiddenRes.status, 403);
    assert.equal(forbiddenRes.body.code, 'FORBIDDEN');

    await User.create({
      name: 'Admin Tester',
      email: 'admin-test@example.com',
      password: 'AdminPassword123',
      role: 'admin',
    });

    const adminLogin = await jsonFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin-test@example.com',
        password: 'AdminPassword123',
      }),
    });

    const allowedRes = await jsonFetch('/api/admin/users', {
      headers: { Authorization: `Bearer ${adminLogin.body.token}` },
    });
    assert.equal(allowedRes.status, 200);
    assert.ok(allowedRes.body.totalUsers >= 2);
  });

  it('revokes token on logout so it cannot be reused', async () => {
    const loginRes = await jsonFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });
    const token = loginRes.body.token;

    const logoutRes = await jsonFetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(logoutRes.status, 200);

    const reuseRes = await jsonFetch('/api/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(reuseRes.status, 401);
    assert.equal(reuseRes.body.code, 'TOKEN_REVOKED');
  });
});
