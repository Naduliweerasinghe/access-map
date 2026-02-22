import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');
const User = require('../../api/src/models/User.js');
const emailUtil = require('../../api/src/utils/email.js');

import { jest } from '@jest/globals';

jest.setTimeout(30000);

describe('Authentication & Email verification flow', () => {
  let capturedHtml = null;
  const fakeUsers = [];

  beforeAll(async () => {
    // suppress logs
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});

    require('../../api/node_modules/dotenv').config({ path: '../../api/.env' });

    process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_for_ci_environment_only';
    process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_for_ci_environment_only';
    process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
    process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
    process.env.BASE_URL = process.env.BASE_URL || 'http://localhost:10000';
    process.env.API_URL = process.env.API_URL ;
    const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/access-map-test';
    await mongoose.connect(uri);

  });

  beforeEach(() => {
    // reset in‑memory users
    fakeUsers.length = 0;

    // ensure our mocked methods behave like mongoose
    User.create = jest.fn(async (data) => {
      const doc = {
        ...data,
        _id: (fakeUsers.length + 1).toString(),
        isVerified: data.isVerified || false,
        save: async function () {
          const idx = fakeUsers.findIndex((u) => u._id === this._id);
          if (idx >= 0) {
            fakeUsers[idx] = this;
          }
          return this;
        },
        matchPassword: async function (pw) {
          // bcrypt is not applied here; raw comparison acceptable in tests
          return pw === this.password;
        },
      };
      fakeUsers.push(doc);
      return doc;
    });
    User.findOne = jest.fn((query) => {
      const result = fakeUsers.find((u) => {
        if (query.email && u.email === query.email) return true;
        if (query.googleId && u.googleId === query.googleId) return true;
        if (query.$or) {
          return query.$or.some((cond) => {
            const key = Object.keys(cond)[0];
            return u[key] === cond[key];
          });
        }
        if (query.emailVerificationToken && u.emailVerificationToken === query.emailVerificationToken) return true;
        if (query.passwordResetToken && u.passwordResetToken === query.passwordResetToken) return true;
        return false;
      }) || null;
      // create a thenable wrapper to mimic mongoose query
      const queryObj = {
        select: (fields) => {
          // ignoring fields argument
          return {
            then: (resolve) => resolve(result),
            catch: (/*fn*/) => {},
          };
        },
        then: (resolve) => resolve(result),
        catch: (/*fn*/) => {},
      };
      return queryObj;
    });
    User.findById = jest.fn(async (id) => fakeUsers.find((u) => u._id === id) || null);
    User.deleteMany = jest.fn(async () => {
      fakeUsers.length = 0;
      return { deletedCount: 0 };
    });

    // reset html capture
    capturedHtml = null;

    jest.spyOn(emailUtil, 'sendEmail').mockImplementation(async ({ to, subject, html }) => {
      capturedHtml = html;
      return Promise.resolve({});
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    capturedHtml = null;
  });

  afterAll(() => {
    // nothing to clean up when mocking, but reset spies anyway
    jest.restoreAllMocks();
  });
  it('should register user and send verification email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'verifytest@example.com',
        password: 'Password123!',
        firstName: 'Verify',
        lastName: 'User',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.isVerified).toBe(false);
    expect(capturedHtml).toBeTruthy();

    // token should appear in html
    const match = capturedHtml.match(/token=([a-zA-Z0-9]+)/);
    expect(match).not.toBeNull();
    const token = match[1];
    expect(token).toBeDefined();

    // login attempt should be blocked
    const loginFail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'verifytest@example.com', password: 'Password123!' });
    expect(loginFail.status).toBe(403);

    // verify using token
    const verifyRes = await request(app)
      .get(`/api/v1/auth/verify-email?token=${token}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.success).toBe(true);

    const updated = await User.findOne({ email: 'verifytest@example.com' });
    expect(updated.isVerified).toBe(true);

    // now login should succeed
    const loginSuccess = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'verifytest@example.com', password: 'Password123!' });

    expect(loginSuccess.status).toBe(200);
    expect(loginSuccess.body.success).toBe(true);
  });

  it('should handle password reset flow', async () => {
    // register new user
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'resettest@example.com',
        password: 'Password123!',
        firstName: 'Reset',
        lastName: 'User',
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    // verify email
    const match1 = capturedHtml.match(/token=([a-zA-Z0-9]+)/);
    expect(match1).not.toBeNull();
    const verifyToken = match1[1];
    await request(app).get(`/api/v1/auth/verify-email?token=${verifyToken}`);

    // now request password reset
    capturedHtml = null;
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'resettest@example.com' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.success).toBe(true);
    expect(capturedHtml).toBeTruthy();

    const match2 = capturedHtml.match(/token=([a-zA-Z0-9]+)/);
    expect(match2).not.toBeNull();
    const resetToken = match2[1];

    // attempt login with old password should still work prior to reset
    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'resettest@example.com', password: 'Password123!' });
    expect(oldLogin.status).toBe(200);

    // perform password reset
    const newPassword = 'NewPass456!';
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, password: newPassword });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);

    // old password should now fail
    const loginOldFail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'resettest@example.com', password: 'Password123!' });
    expect(loginOldFail.status).toBe(401);

    // new password works
    const loginNew = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'resettest@example.com', password: newPassword });
    expect(loginNew.status).toBe(200);
    expect(loginNew.body.success).toBe(true);
  });
});