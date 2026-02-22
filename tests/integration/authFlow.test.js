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

  beforeEach(async () => {
    // clear
    await User.deleteMany({});

    // reset html capture
    capturedHtml = null;

    jest.spyOn(emailUtil, 'sendEmail').mockImplementation(async ({ to, subject, html }) => {
      capturedHtml = html;
      return Promise.resolve({});
    });
  });

  afterEach(() => {
    emailUtil.sendEmail.mockRestore();
  });

  afterAll(async () => {
    console.error.mockRestore();
    console.log.mockRestore();
    await User.deleteMany({});
    await mongoose.connection.close();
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
});