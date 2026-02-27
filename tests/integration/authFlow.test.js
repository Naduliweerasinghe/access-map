import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');
const User = require('../../api/src/models/User.js');
const emailUtil = require('../../api/src/utils/email.js');
const OTPAuth = require('../../api/node_modules/otpauth');

import { jest } from '@jest/globals';

jest.setTimeout(30000);

// ── helper: register, verify and login a user; returns { accessToken, userId, cookie } ──
const registerVerifyAndLogin = async (appRef, fakeUsersRef, capturedHtmlRef, overrides = {}) => {
  const email = overrides.email || 'helper@example.com';
  const password = overrides.password || 'Password123!';
  const firstName = overrides.firstName || 'Helper';
  const lastName = overrides.lastName || 'User';
  const role = overrides.role || 'user';

  const reg = await request(appRef)
    .post('/api/v1/auth/register')
    .send({ email, password, firstName, lastName });

  // assign role directly in fakeUsers so login picks it up
  const createdUser = fakeUsersRef.find((u) => u.email === email);
  if (createdUser && role !== 'user') createdUser.role = role;

  // verify email
  const m = capturedHtmlRef.value.match(/token=([a-zA-Z0-9]+)/);
  if (m) await request(appRef).get(`/api/v1/auth/verify-email?token=${m[1]}`);

  // login
  const login = await request(appRef)
    .post('/api/v1/auth/login')
    .send({ email, password });

  return {
    accessToken: login.body.data?.accessToken,
    userId: login.body.data?.user?.id,
    cookie: login.headers['set-cookie']?.[0],
  };
};

describe('Authentication, User management & Email verification flow', () => {
  const capturedHtmlRef = { value: null };
  let capturedHtml = null;
  const fakeUsers = [];

  beforeAll(async () => {
    // suppress logs
    jest.spyOn(console, 'error').mockImplementation(() => { });
    jest.spyOn(console, 'log').mockImplementation(() => { });

    require('../../api/node_modules/dotenv').config({ path: '../../api/.env' });

    process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_for_ci_environment_only';
    process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_for_ci_environment_only';
    process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
    process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
    process.env.BASE_URL = process.env.BASE_URL || 'http://localhost:10000';
    process.env.API_URL = process.env.API_URL;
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
            catch: (/*fn*/) => { },
          };
        },
        then: (resolve) => resolve(result),
        catch: (/*fn*/) => { },
      };
      return queryObj;
    });
    User.findById = jest.fn((id) => {
      const result = fakeUsers.find((u) => u._id === id) || null;
      // support both thenable (auth-style) and .select().lean() (user-service) chains
      const queryObj = {
        select: (fields) => ({
          lean: jest.fn().mockResolvedValue(result),
          then: (resolve) => resolve(result),
          catch: () => { },
        }),
        lean: jest.fn().mockResolvedValue(result),
        then: (resolve) => resolve(result),
        catch: () => { },
      };
      return queryObj;
    });
    User.findByIdAndUpdate = jest.fn((id, update) => {
      const user = fakeUsers.find((u) => u._id === id);
      if (user) {
        Object.assign(user, update);
      }
      const result = user || null;
      // Return a chainable query object that supports .select().lean()
      return {
        select: () => ({
          lean: jest.fn().mockResolvedValue(result),
          then: (resolve) => resolve(result),
          catch: () => { },
        }),
        then: (resolve) => resolve(result),
        catch: () => { },
      };
    });
    // User.find mock for getAllUsers: supports .select().sort().skip().limit().lean()
    User.find = jest.fn(() => {
      const snapshot = [...fakeUsers];
      return {
        select: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                lean: jest.fn().mockResolvedValue(snapshot),
              }),
            }),
          }),
        }),
      };
    });
    User.deleteMany = jest.fn(async () => {
      fakeUsers.length = 0;
      return { deletedCount: 0 };
    });

    // reset html capture
    capturedHtml = null;
    capturedHtmlRef.value = null;

    jest.spyOn(emailUtil, 'sendEmail').mockImplementation(async ({ to, subject, html }) => {
      capturedHtml = html;
      capturedHtmlRef.value = html;
      return Promise.resolve({});
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    capturedHtml = null;
    capturedHtmlRef.value = null;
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

  // begin 2FA tests
  it('should allow user to enable, verify and use 2FA', async () => {
    // create & verify a new account
    const ures = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: '2fatest@example.com',
        password: 'Password123!',
        firstName: 'Two',
        lastName: 'Factor',
      });
    expect(ures.status).toBe(201);

    const m = capturedHtml.match(/token=([a-zA-Z0-9]+)/);
    const vtoken = m && m[1];
    await request(app).get(`/api/v1/auth/verify-email?token=${vtoken}`);

    // login normally to obtain access token for protected routes
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: '2fatest@example.com', password: 'Password123!' });
    expect(login.status).toBe(200);
    expect(login.body.success).toBe(true);
    const accessToken = login.body.data.accessToken;
    const userId = login.body.data.user.id;

    // initiate 2FA setup
    const enableRes = await request(app)
      .post('/api/v1/auth/2fa/enable')
      .set('Authorization', `Bearer ${accessToken}`)
      .send();
    expect(enableRes.status).toBe(200);
    expect(enableRes.body.data).toHaveProperty('qr_code');
    expect(enableRes.body.data).toHaveProperty('secret');
    const secret = enableRes.body.data.secret;

    // generate current token using secret
    const totp = new OTPAuth.TOTP({
      issuer: process.env.APP_NAME || 'access-map',
      label: '2fatest@example.com',
      algorithm: 'SHA1',
      digits: 6,
      secret,
    });
    const token = totp.generate();

    // verify setup
    const verifySet = await request(app)
      .post('/api/v1/auth/2fa/verify')
      .send({ userId, token, fromSettings: true });
    expect(verifySet.status).toBe(200);
    expect(verifySet.body.status).toBe('success');

    // attempt login again - should require2fa
    const login2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: '2fatest@example.com', password: 'Password123!' });
    expect(login2.status).toBe(200);
    expect(login2.body.data).toBeDefined();
    expect(login2.body.data.require2fa).toBe(true);
    const pendingUserId = login2.body.data.userId;
    expect(pendingUserId).toEqual(userId);

    // compute new token (time may have advanced)
    const token2 = totp.generate();
    const verifyLogin = await request(app)
      .post('/api/v1/auth/2fa/verify')
      .send({ userId, token: token2 });
    expect(verifyLogin.status).toBe(200);
    expect(verifyLogin.body.data).toHaveProperty('token');
    expect(verifyLogin.body.data.user.id).toEqual(userId);

    // disable 2FA using password
    const disableRes = await request(app)
      .post('/api/v1/auth/2fa/disable')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ password: 'Password123!' });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.status).toBe('success');

    // now regular login should succeed without require2fa
    const login3 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: '2fatest@example.com', password: 'Password123!' });
    expect(login3.status).toBe(200);
    expect(login3.body.success).toBe(true);
  });

  // ================================================================
  // Change‑password flow (auth.service.changePassword)
  // ================================================================
  it('should allow a verified user to change their password', async () => {
    const { accessToken } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'changepw@example.com', password: 'OldPass123!' },
    );

    // change password
    const changeRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'OldPass123!', newPassword: 'NewPass456!' });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.success).toBe(true);

    // old password should fail
    const loginOld = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'changepw@example.com', password: 'OldPass123!' });
    expect(loginOld.status).toBe(401);

    // new password works
    const loginNew = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'changepw@example.com', password: 'NewPass456!' });
    expect(loginNew.status).toBe(200);
    expect(loginNew.body.success).toBe(true);
  });

  // ================================================================
  // Refresh‑token flow (auth.service.refreshToken)
  // ================================================================
  it('should refresh the access token using refresh‑token cookie', async () => {
    const { cookie } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'refresh@example.com', password: 'Password123!' },
    );
    expect(cookie).toBeDefined();

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh-token')
      .set('Cookie', cookie);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.success).toBe(true);
    expect(refreshRes.body.data).toHaveProperty('accessToken');
  });

  // ================================================================
  // Logout flow
  // ================================================================
  it('should logout and clear refresh‑token cookie', async () => {
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    // set-cookie header should clear the refreshToken
    const cookies = logoutRes.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const rtCookie = cookies.find((c) => c.startsWith('refreshToken='));
    expect(rtCookie).toBeDefined();
  });

  // ================================================================
  // Validation errors (auth routes with Joi)
  // ================================================================
  it('should reject registration with invalid payload', async () => {
    // missing required fields
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'bad' });
    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it('should reject login with missing password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'x@x.com' });
    expect(res.status).toBe(422);
  });

  // ================================================================
  // User service: GET /api/v1/users/:id  (user.service.getUser)
  // ================================================================
  it('should return a user by ID when authenticated', async () => {
    const { accessToken, userId } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'getuser@example.com', password: 'Password123!' },
    );

    const res = await request(app)
      .get(`/api/v1/users/${userId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe('getuser@example.com');
    expect(res.body.data.firstName).toBe('Helper');
  });

  it('should return 404 for a non‑existent user ID', async () => {
    const { accessToken } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'getuser404@example.com', password: 'Password123!' },
    );

    const res = await request(app)
      .get('/api/v1/users/nonexistent_id_999')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('should reject unauthenticated requests to get user', async () => {
    const res = await request(app)
      .get('/api/v1/users/any_id');
    expect(res.status).toBe(401);
  });

  // ================================================================
  // User service: GET /api/v1/users  (user.service.getAllUsers — admin)
  // ================================================================
  it('should return all users for an admin', async () => {
    const { accessToken } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'admin@example.com', password: 'Password123!', role: 'admin' },
    );

    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('should reject non‑admin from listing all users', async () => {
    const { accessToken } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'regular@example.com', password: 'Password123!' },
    );

    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('should support pagination query params for getAllUsers', async () => {
    const { accessToken } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'adminpage@example.com', password: 'Password123!', role: 'admin' },
    );

    const res = await request(app)
      .get('/api/v1/users?page=1&limit=5')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  // ================================================================
  // User service: PATCH /api/v1/users/me (update profile)
  // ================================================================
  it('allows authenticated user to update their profile', async () => {
    const { accessToken, userId } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'profile@example.com', password: 'Password123!' },
    );

    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ firstName: 'Alice', phone: '999111222' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.firstName).toBe('Alice');
    expect(res.body.data.phone).toBe('999111222');
  });

  it('returns 400 if payload is invalid or empty', async () => {
    const { accessToken } = await registerVerifyAndLogin(
      app, fakeUsers, capturedHtmlRef,
      { email: 'profilebad@example.com', password: 'Password123!' },
    );

    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({});

    expect(res.status).toBe(422); // validation middleware should catch
    expect(res.body.success).toBe(false);
  });

  it('rejects unauthenticated profile update attempts', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .send({ firstName: 'Nope' });

    expect(res.status).toBe(401);
  });
});