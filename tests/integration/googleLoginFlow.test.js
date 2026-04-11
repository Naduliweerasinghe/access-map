import { createRequire } from 'module';
const require = createRequire(import.meta.url);
import { jest } from '@jest/globals';
// this unit test validates authService.googleLogin logic; mongoose operations are mocked
const axios = require('../../api/node_modules/axios');
const User = require('../../api/src/models/User.js');
const authService = require('../../api/src/services/auth.service');


jest.setTimeout(30000);

describe('authService.googleLogin', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    // ensure User methods are jest functions so we can stub them
    User.findOne = jest.fn();
    User.create = jest.fn();
    User.findById = jest.fn().mockReturnValue({
      select: jest.fn().mockResolvedValue({ stats: { lastActivityDate: null, badges: [] } }),
    });
    User.findByIdAndUpdate = jest.fn().mockResolvedValue({});
    User.find = jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      select: jest.fn().mockResolvedValue([]),
    });
    // mock axios get call
    axios.get = jest.fn();
  });
  it('throws when no idToken is provided', async () => {
    await expect(authService.googleLogin()).rejects.toThrow('Google ID token is required');
  });

  it('throws when google token payload has unverified email', async () => {
    axios.get.mockResolvedValue({ data: { email: 'test', email_verified: 'false', sub: 'z' } });
    await expect(authService.googleLogin('token')).rejects.toThrow('Google account email not verified');
  });

  it('creates a new user if one does not exist', async () => {
    const fakePayload = {
      email: 'googleuser@example.com',
      email_verified: 'true',
      given_name: 'Google',
      family_name: 'User',
      sub: 'google123',
    };
    axios.get.mockResolvedValue({ data: fakePayload });
    User.findOne.mockResolvedValue(null);
    const savedUser = { _id: 'u1', email: fakePayload.email, googleId: fakePayload.sub, authProvider: 'google', firstName: fakePayload.given_name, lastName: fakePayload.family_name, role: 'user', isVerified: true, save: jest.fn() };
    User.create.mockResolvedValue(savedUser);

    const { user, accessToken, refreshToken } = await authService.googleLogin('token');

    expect(User.create).toHaveBeenCalledWith(expect.objectContaining({
      email: fakePayload.email,
      googleId: fakePayload.sub,
      authProvider: 'google',
    }));
    expect(user.email).toBe(fakePayload.email);
    expect(accessToken).toBeDefined();
    expect(refreshToken).toBeDefined();
  });

  it('logs in an existing user by email and updates missing googleId/authProvider', async () => {
    const fakePayload = {
      email: 'existing@example.com',
      email_verified: 'true',
      given_name: 'Ex',
      family_name: 'User',
      sub: 'g-555',
    };
    const existing = { _id: 'u2', email: fakePayload.email, firstName: fakePayload.given_name, lastName: fakePayload.family_name, role: 'user', isVerified: true, save: jest.fn() };
    axios.get.mockResolvedValue({ data: fakePayload });
    User.findOne.mockResolvedValue(existing);

    const { user } = await authService.googleLogin('token2');

    expect(User.create).not.toHaveBeenCalled();
    expect(existing.googleId).toBe(fakePayload.sub);
    expect(existing.authProvider).toBe('google');
    expect(existing.save).toHaveBeenCalled();
    expect(user.email).toBe(existing.email);
  });

  it('logs in a user found by googleId when email changes', async () => {
    const fakePayload = {
      email: 'newemail@example.com',
      email_verified: 'true',
      given_name: 'Ex',
      family_name: 'User',
      sub: 'g-555',
    };
    const existing = { _id: 'u3', email: 'old@example.com', googleId: 'g-555', authProvider: 'google', firstName: 'Ex', lastName: 'User', role: 'user', isVerified: true, save: jest.fn() };
    axios.get.mockResolvedValue({ data: fakePayload });
    User.findOne.mockResolvedValue(existing);

    const { user } = await authService.googleLogin('token3');

    expect(User.create).not.toHaveBeenCalled();
    expect(user.email).toBe(existing.email); // should not overwrite email
    expect(existing.save).toHaveBeenCalled();
  });
});