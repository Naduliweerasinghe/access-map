import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const User = require('../../api/src/models/User.js');
const mongoose = require('mongoose');
const tokenConfig = require('../../api/src/config/token.js');
const emailUtil = require('../../api/src/utils/email.js');
const axios = require('../../api/node_modules/axios');
const OTPAuth = require('../../api/node_modules/otpauth');
const QRCode = require('../../api/node_modules/qrcode');
const authService = require('../../api/src/services/auth.service.js');

const originalUserMethods = {
    findById: User.findById,
    findOne: User.findOne,
    findByIdAndUpdate: User.findByIdAndUpdate,
    find: User.find,
    create: User.create,
};

// ── helpers ─────────────────────────────────────────────────────────
const makeFakeUser = (overrides = {}) => ({
    _id: '507f1f77bcf86cd799439011',
    email: 'test@example.com',
    password: 'hashedpassword',
    firstName: 'Test',
    lastName: 'User',
    role: 'user',
    isVerified: true,
    isEnable2FA: false,
    secrets2FA: null,
    is2faVerified: false,
    lastLoginAt: null,
    emailVerificationToken: undefined,
    emailVerificationExpires: undefined,
    passwordResetToken: undefined,
    passwordResetExpires: undefined,
    save: jest.fn().mockResolvedValue(true),
    matchPassword: jest.fn().mockResolvedValue(true),
    ...overrides,
});

// ═══════════════════════════════════════════════════════════════════════
describe('Auth Service Unit Tests', () => {
    beforeAll(() => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });

        // ensure env vars are set for token generation
        process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_access_secret';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_refresh_secret';
        process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
        process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
        process.env.API_URL = process.env.API_URL || 'http://localhost:10000/api/v1';
    });

    afterAll(() => {
        console.error.mockRestore();
        console.log.mockRestore();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        User.findById = jest.fn().mockReturnValue({
            select: jest.fn().mockResolvedValue({ stats: { lastActivityDate: null, badges: [] } }),
        });
        User.findByIdAndUpdate = jest.fn().mockResolvedValue({});
        User.find = jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnThis(),
            limit: jest.fn().mockReturnThis(),
            select: jest.fn().mockResolvedValue([]),
        });
        User.findOne = jest.fn();
        User.create = jest.fn();
    });

    afterEach(() => {
        User.findById = originalUserMethods.findById;
        User.findOne = originalUserMethods.findOne;
        User.findByIdAndUpdate = originalUserMethods.findByIdAndUpdate;
        User.find = originalUserMethods.find;
        User.create = originalUserMethods.create;
    });

    // ================================================================
    // refreshToken
    // ================================================================
    describe('refreshToken', () => {
        it('throws 400 when no refresh token is provided', async () => {
            await expect(authService.refreshToken(null))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 401 when the token is invalid', async () => {
            await expect(authService.refreshToken('invalid_token'))
                .rejects.toMatchObject({ statusCode: 401, message: 'Invalid or expired refresh token' });
        });

        it('returns new access and refresh tokens for a valid refresh token', async () => {
            const fakeUser = makeFakeUser();

            // generate a real refresh token so verifyRefreshToken succeeds
            const realRefresh = tokenConfig.generateRefreshToken(fakeUser);

            User.findById = jest.fn().mockResolvedValue(fakeUser);

            const result = await authService.refreshToken(realRefresh);

            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(User.findById).toHaveBeenCalledWith('507f1f77bcf86cd799439011');
        });

        it('throws 401 when user is not found for a valid token', async () => {
            const fakeUser = makeFakeUser();
            const realRefresh = tokenConfig.generateRefreshToken(fakeUser);
            User.findById = jest.fn().mockResolvedValue(null);

            await expect(authService.refreshToken(realRefresh))
                .rejects.toMatchObject({ statusCode: 401 });
        });
    });

    // ================================================================
    // verifyEmail
    // ================================================================
    describe('verifyEmail', () => {
        it('throws 400 when no token is provided', async () => {
            await expect(authService.verifyEmail(null))
                .rejects.toMatchObject({ statusCode: 400, message: 'Verification token is required' });
        });

        it('throws 400 when token does not match any user', async () => {
            User.findOne = jest.fn().mockResolvedValue(null);

            await expect(authService.verifyEmail('bad_token'))
                .rejects.toMatchObject({ statusCode: 400, message: 'Invalid or expired verification token' });
        });

        it('verifies the user and clears verification fields on success', async () => {
            const fakeUser = makeFakeUser({ isVerified: false });
            User.findOne = jest.fn().mockResolvedValue(fakeUser);

            const result = await authService.verifyEmail('valid_token');

            expect(result).toEqual({ success: true });
            expect(fakeUser.isVerified).toBe(true);
            expect(fakeUser.emailVerificationToken).toBeUndefined();
            expect(fakeUser.emailVerificationExpires).toBeUndefined();
            expect(fakeUser.save).toHaveBeenCalledWith({ validateBeforeSave: false });
        });
    });

    // ================================================================
    // verifyGoogleIdToken
    // ================================================================
    describe('verifyGoogleIdToken', () => {
        it('returns token payload on success', async () => {
            const mockPayload = { email: 'g@test.com', sub: 'google123', email_verified: true };
            jest.spyOn(axios, 'get').mockResolvedValue({ data: mockPayload });

            const result = await authService.verifyGoogleIdToken('valid_id_token');

            expect(result).toEqual(mockPayload);
            expect(axios.get).toHaveBeenCalledWith(
                'https://oauth2.googleapis.com/tokeninfo',
                { params: { id_token: 'valid_id_token' } }
            );
        });

        it('throws 401 when Google returns an error', async () => {
            jest.spyOn(axios, 'get').mockRejectedValue(new Error('bad token'));

            await expect(authService.verifyGoogleIdToken('bad_token'))
                .rejects.toMatchObject({ statusCode: 401, message: 'Invalid Google ID token' });
        });
    });

    // ================================================================
    // register
    // ================================================================
    describe('register', () => {
        it('throws 400 when required fields are missing', async () => {
            await expect(authService.register({ email: 'a@b.com' }))
                .rejects.toMatchObject({ statusCode: 400, message: 'All fields are required' });
        });

        it('throws 400 when email is missing', async () => {
            await expect(authService.register({ password: 'pw', firstName: 'A', lastName: 'B' }))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 409 when email is already in use', async () => {
            User.findOne = jest.fn().mockResolvedValue(makeFakeUser());

            await expect(authService.register({
                email: 'test@example.com', password: 'Password123!', firstName: 'A', lastName: 'B',
            })).rejects.toMatchObject({ statusCode: 409, message: 'Email already in use' });
        });

        it('registers a new user, sends verification email, and returns tokens', async () => {
            const newUser = makeFakeUser({ isVerified: false, _id: 'new_user_id' });
            User.findOne = jest.fn().mockResolvedValue(null);
            User.create = jest.fn().mockResolvedValue(newUser);
            jest.spyOn(emailUtil, 'sendEmail').mockResolvedValue({});

            const result = await authService.register({
                email: 'new@example.com', password: 'Password123!', firstName: 'New', lastName: 'User',
            });

            expect(User.create).toHaveBeenCalledWith({
                email: 'new@example.com', password: 'Password123!', firstName: 'New', lastName: 'User',
            });
            expect(newUser.save).toHaveBeenCalled();
            expect(emailUtil.sendEmail).toHaveBeenCalled();
            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(result.user.id).toBe('new_user_id');
            expect(result.user.isVerified).toBe(false);
        });

        it('still succeeds if sending verification email fails', async () => {
            const newUser = makeFakeUser({ isVerified: false });
            User.findOne = jest.fn().mockResolvedValue(null);
            User.create = jest.fn().mockResolvedValue(newUser);
            jest.spyOn(emailUtil, 'sendEmail').mockRejectedValue(new Error('SMTP down'));

            const result = await authService.register({
                email: 'x@x.com', password: 'Password123!', firstName: 'X', lastName: 'Y',
            });

            expect(result).toHaveProperty('accessToken');
            expect(console.error).toHaveBeenCalled();
        });
    });

    // ================================================================
    // login
    // ================================================================
    describe('login', () => {
        it('throws 400 when email or password is missing', async () => {
            await expect(authService.login(null, 'pw'))
                .rejects.toMatchObject({ statusCode: 400 });
            await expect(authService.login('a@b.com', null))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 401 when user is not found', async () => {
            const selectChain = { select: jest.fn().mockResolvedValue(null) };
            User.findOne = jest.fn().mockReturnValue(selectChain);

            await expect(authService.login('no@user.com', 'pw'))
                .rejects.toMatchObject({ statusCode: 401, message: 'Invalid email or password' });
        });

        it('throws 401 when password does not match', async () => {
            const fakeUser = makeFakeUser({ matchPassword: jest.fn().mockResolvedValue(false) });
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findOne = jest.fn().mockReturnValue(selectChain);

            await expect(authService.login('test@example.com', 'wrong'))
                .rejects.toMatchObject({ statusCode: 401, message: 'Invalid email or password' });
        });

        it('throws 403 when user is not verified', async () => {
            const fakeUser = makeFakeUser({ isVerified: false });
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findOne = jest.fn().mockReturnValue(selectChain);

            await expect(authService.login('test@example.com', 'pw'))
                .rejects.toMatchObject({ statusCode: 403 });
        });

        it('returns user data and tokens on successful login (no 2FA)', async () => {
            const fakeUser = makeFakeUser();
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findOne = jest.fn().mockReturnValue(selectChain);

            const result = await authService.login('test@example.com', 'Password123!');

            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(result.user.id).toBe('507f1f77bcf86cd799439011');
            expect(result.user.email).toBe('test@example.com');
            expect(fakeUser.save).toHaveBeenCalled();
        });

        it('returns require2fa response when 2FA is enabled and secret exists', async () => {
            const fakeUser = makeFakeUser({ isEnable2FA: true, secrets2FA: 'SOMESECRET1234567890AB' });
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findOne = jest.fn().mockReturnValue(selectChain);

            const result = await authService.login('test@example.com', 'pw');

            expect(result.data.require2fa).toBe(true);
            expect(result.data.userId).toBe('507f1f77bcf86cd799439011');
        });

        it('returns 2FA setup data when 2FA enabled but no secret', async () => {
            const fakeUser = makeFakeUser({ isEnable2FA: true, secrets2FA: null });
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findOne = jest.fn().mockReturnValue(selectChain);
            User.findByIdAndUpdate = jest.fn().mockResolvedValue(fakeUser);

            const result = await authService.login('test@example.com', 'pw');

            expect(result.data.requireSetup).toBe(true);
            expect(result.data).toHaveProperty('qr_code');
            expect(result.data).toHaveProperty('secret');
            expect(User.findByIdAndUpdate).toHaveBeenCalled();
        });
    });

    // ================================================================
    // googleLogin
    // ================================================================
    describe('googleLogin', () => {
        it('throws 400 when idToken is missing', async () => {
            await expect(authService.googleLogin(null))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 400 when Google email is not verified', async () => {
            jest.spyOn(axios, 'get').mockResolvedValue({
                data: { email: 'g@test.com', sub: 'g1', email_verified: false },
            });

            await expect(authService.googleLogin('token'))
                .rejects.toMatchObject({ statusCode: 400, message: 'Google account email not verified' });
        });

        it('throws 400 when Google email is missing', async () => {
            jest.spyOn(axios, 'get').mockResolvedValue({
                data: { sub: 'g1', email_verified: true },
            });

            await expect(authService.googleLogin('token'))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('creates a new user if none exists', async () => {
            const payload = {
                email: 'new@g.com', sub: 'g_new', email_verified: true,
                given_name: 'Google', family_name: 'User',
            };
            jest.spyOn(axios, 'get').mockResolvedValue({ data: payload });
            User.findOne = jest.fn().mockResolvedValue(null);
            const newUser = makeFakeUser({
                _id: 'g_user_id', email: 'new@g.com', googleId: 'g_new',
                firstName: 'Google', lastName: 'User', isVerified: true,
            });
            User.create = jest.fn().mockResolvedValue(newUser);

            const result = await authService.googleLogin('valid_token');

            expect(User.create).toHaveBeenCalledWith(expect.objectContaining({
                email: 'new@g.com', googleId: 'g_new', authProvider: 'google', isVerified: true,
            }));
            expect(result.user.id).toBe('g_user_id');
            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
        });

        it('updates existing user without googleId', async () => {
            const payload = {
                email: 'exist@g.com', sub: 'g_exist', email_verified: 'true',
                given_name: 'Existing', family_name: 'User',
            };
            jest.spyOn(axios, 'get').mockResolvedValue({ data: payload });
            const existingUser = makeFakeUser({
                email: 'exist@g.com', googleId: undefined, isVerified: false, authProvider: undefined,
            });
            User.findOne = jest.fn().mockResolvedValue(existingUser);

            const result = await authService.googleLogin('token');

            expect(existingUser.googleId).toBe('g_exist');
            expect(existingUser.isVerified).toBe(true);
            expect(existingUser.authProvider).toBe('google');
            expect(existingUser.save).toHaveBeenCalled();
            expect(result).toHaveProperty('accessToken');
        });

        it('does not overwrite existing googleId on returning user', async () => {
            const payload = {
                email: 'ret@g.com', sub: 'g_ret', email_verified: true,
                given_name: 'Ret', family_name: 'User',
            };
            jest.spyOn(axios, 'get').mockResolvedValue({ data: payload });
            const existingUser = makeFakeUser({
                email: 'ret@g.com', googleId: 'g_ret', isVerified: true, authProvider: 'google',
            });
            User.findOne = jest.fn().mockResolvedValue(existingUser);

            const result = await authService.googleLogin('token');

            // googleId should stay unchanged
            expect(existingUser.googleId).toBe('g_ret');
            expect(result).toHaveProperty('accessToken');
        });
    });

    // ================================================================
    // forgotPassword
    // ================================================================
    describe('forgotPassword', () => {
        it('throws 400 when email is missing', async () => {
            await expect(authService.forgotPassword(null))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('returns success silently when user is not found', async () => {
            User.findOne = jest.fn().mockResolvedValue(null);

            const result = await authService.forgotPassword('no@user.com');
            expect(result).toEqual({ success: true });
        });

        it('generates reset token, saves it, and sends email', async () => {
            const fakeUser = makeFakeUser();
            User.findOne = jest.fn().mockResolvedValue(fakeUser);
            jest.spyOn(emailUtil, 'sendEmail').mockResolvedValue({});

            const result = await authService.forgotPassword('test@example.com');

            expect(result).toEqual({ success: true });
            expect(fakeUser.passwordResetToken).toBeDefined();
            expect(fakeUser.passwordResetExpires).toBeDefined();
            expect(fakeUser.save).toHaveBeenCalledWith({ validateBeforeSave: false });
            expect(emailUtil.sendEmail).toHaveBeenCalledWith(expect.objectContaining({
                to: 'test@example.com',
                subject: 'Password Reset Request',
            }));
        });

        it('still succeeds if sending reset email fails', async () => {
            const fakeUser = makeFakeUser();
            User.findOne = jest.fn().mockResolvedValue(fakeUser);
            jest.spyOn(emailUtil, 'sendEmail').mockRejectedValue(new Error('SMTP fail'));

            const result = await authService.forgotPassword('test@example.com');

            expect(result).toEqual({ success: true });
            expect(console.error).toHaveBeenCalled();
        });
    });

    // ================================================================
    // resetPassword
    // ================================================================
    describe('resetPassword', () => {
        it('throws 400 when token is missing', async () => {
            await expect(authService.resetPassword(null, 'newpw'))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 400 when new password is missing', async () => {
            await expect(authService.resetPassword('token', null))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 400 when token does not match any user', async () => {
            const selectChain = { select: jest.fn().mockResolvedValue(null) };
            User.findOne = jest.fn().mockReturnValue(selectChain);

            await expect(authService.resetPassword('bad_token', 'NewPass1!'))
                .rejects.toMatchObject({ statusCode: 400, message: 'Invalid or expired password reset token' });
        });

        it('resets the password and clears reset fields on success', async () => {
            const fakeUser = makeFakeUser();
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findOne = jest.fn().mockReturnValue(selectChain);

            const result = await authService.resetPassword('valid_token', 'NewPass1!');

            expect(result).toEqual({ success: true });
            expect(fakeUser.password).toBe('NewPass1!');
            expect(fakeUser.passwordResetToken).toBeUndefined();
            expect(fakeUser.passwordResetExpires).toBeUndefined();
            expect(fakeUser.save).toHaveBeenCalled();
        });
    });

    // ================================================================
    // changePassword
    // ================================================================
    describe('changePassword', () => {
        it('throws 400 when any parameter is missing', async () => {
            await expect(authService.changePassword(null, 'old', 'new'))
                .rejects.toMatchObject({ statusCode: 400 });
            await expect(authService.changePassword('uid', null, 'new'))
                .rejects.toMatchObject({ statusCode: 400 });
            await expect(authService.changePassword('uid', 'old', null))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 404 when user is not found', async () => {
            const selectChain = { select: jest.fn().mockResolvedValue(null) };
            User.findById = jest.fn().mockReturnValue(selectChain);

            await expect(authService.changePassword('bad_id', 'old', 'new'))
                .rejects.toMatchObject({ statusCode: 404, message: 'User not found' });
        });

        it('throws 401 when current password is incorrect', async () => {
            const fakeUser = makeFakeUser({ matchPassword: jest.fn().mockResolvedValue(false) });
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findById = jest.fn().mockReturnValue(selectChain);

            await expect(authService.changePassword('507f1f77bcf86cd799439011', 'wrong', 'newpw'))
                .rejects.toMatchObject({ statusCode: 401, message: 'Current password is incorrect' });
        });

        it('throws 400 when new password is the same as old', async () => {
            const fakeUser = makeFakeUser();
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findById = jest.fn().mockReturnValue(selectChain);

            await expect(authService.changePassword('507f1f77bcf86cd799439011', 'SamePass!', 'SamePass!'))
                .rejects.toMatchObject({ statusCode: 400, message: 'New password cannot be the same as the old one' });
        });

        it('successfully changes the password', async () => {
            const fakeUser = makeFakeUser();
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findById = jest.fn().mockReturnValue(selectChain);

            const result = await authService.changePassword('507f1f77bcf86cd799439011', 'OldPass!', 'NewPass!');

            expect(result).toEqual({ success: true });
            expect(fakeUser.password).toBe('NewPass!');
            expect(fakeUser.save).toHaveBeenCalled();
        });
    });

    // ================================================================
    // enableTwoFA
    // ================================================================
    describe('enableTwoFA', () => {
        it('throws 404 when user is not found', async () => {
            User.findById = jest.fn().mockResolvedValue(null);

            await expect(authService.enableTwoFA('bad_id'))
                .rejects.toMatchObject({ statusCode: 404, message: 'User not found' });
        });

        it('generates QR code and secret, updates user', async () => {
            const fakeUser = makeFakeUser();
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            User.findByIdAndUpdate = jest.fn().mockResolvedValue(fakeUser);

            const result = await authService.enableTwoFA('507f1f77bcf86cd799439011');

            expect(result).toHaveProperty('qr_code');
            expect(result).toHaveProperty('secret');
            expect(result.secret).toHaveLength(24);
            expect(result.qr_code).toContain('data:image/png;base64');
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
                '507f1f77bcf86cd799439011',
                expect.objectContaining({ is2faVerified: false }),
            );
        });
    });

    // ================================================================
    // verifyTwoFA
    // ================================================================
    describe('verifyTwoFA', () => {
        it('throws 400 when userId is missing', async () => {
            await expect(authService.verifyTwoFA(null, '123456'))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 400 when token is missing', async () => {
            await expect(authService.verifyTwoFA('uid', null))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 400 when user has no 2FA secret', async () => {
            User.findById = jest.fn().mockResolvedValue(makeFakeUser({ secrets2FA: null }));

            await expect(authService.verifyTwoFA('507f1f77bcf86cd799439011', '123456'))
                .rejects.toMatchObject({ statusCode: 400, message: '2FA not set up for this user' });
        });

        it('throws 400 when user is not found', async () => {
            User.findById = jest.fn().mockResolvedValue(null);

            await expect(authService.verifyTwoFA('bad_id', '123456'))
                .rejects.toMatchObject({ statusCode: 400, message: '2FA not set up for this user' });
        });

        it('throws 401 when OTP token is invalid', async () => {
            const secret = 'JBSWY3DPEHPK3PXPJBSWY3DP';
            const fakeUser = makeFakeUser({ secrets2FA: secret });
            User.findById = jest.fn().mockResolvedValue(fakeUser);

            await expect(authService.verifyTwoFA('507f1f77bcf86cd799439011', '000000'))
                .rejects.toMatchObject({ statusCode: 401, message: 'Invalid or expired 2FA token' });
        });

        it('enables 2FA when fromSettings is true and token is valid', async () => {
            const secret = 'JBSWY3DPEHPK3PXPJBSWY3DP';
            const fakeUser = makeFakeUser({ secrets2FA: secret });
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            User.findByIdAndUpdate = jest.fn().mockResolvedValue(fakeUser);

            // generate a valid OTP
            const totp = new OTPAuth.TOTP({
                issuer: 'access-map', label: fakeUser.email,
                algorithm: 'SHA1', digits: 6, secret,
            });
            const validToken = totp.generate();

            const result = await authService.verifyTwoFA('507f1f77bcf86cd799439011', validToken, true);

            expect(result.status).toBe('success');
            expect(result.message).toContain('enabled');
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
                '507f1f77bcf86cd799439011', { isEnable2FA: true, is2faVerified: true },
            );
        });

        it('returns tokens when verifying for login (fromSettings false)', async () => {
            const secret = 'JBSWY3DPEHPK3PXPJBSWY3DP';
            const fakeUser = makeFakeUser({ secrets2FA: secret });
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            User.findByIdAndUpdate = jest.fn().mockResolvedValue(fakeUser);

            const totp = new OTPAuth.TOTP({
                issuer: 'access-map', label: fakeUser.email,
                algorithm: 'SHA1', digits: 6, secret,
            });
            const validToken = totp.generate();

            const result = await authService.verifyTwoFA('507f1f77bcf86cd799439011', validToken, false);

            expect(result.status).toBe('success');
            expect(result.data).toHaveProperty('token');
            expect(result.data).toHaveProperty('refreshToken');
            expect(result.data.user.id).toBe('507f1f77bcf86cd799439011');
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
                '507f1f77bcf86cd799439011', { is2faVerified: true },
            );
        });
    });

    // ================================================================
    // disableTwoFA
    // ================================================================
    describe('disableTwoFA', () => {
        it('throws 400 when userId is missing', async () => {
            await expect(authService.disableTwoFA(null, 'pw'))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 400 when password is missing', async () => {
            await expect(authService.disableTwoFA('uid', null))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 404 when user is not found', async () => {
            const selectChain = { select: jest.fn().mockResolvedValue(null) };
            User.findById = jest.fn().mockReturnValue(selectChain);

            await expect(authService.disableTwoFA('bad_id', 'pw'))
                .rejects.toMatchObject({ statusCode: 404, message: 'User not found' });
        });

        it('throws 401 when password is wrong', async () => {
            const fakeUser = makeFakeUser({ matchPassword: jest.fn().mockResolvedValue(false) });
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findById = jest.fn().mockReturnValue(selectChain);

            await expect(authService.disableTwoFA('user123', 'wrongpw'))
                .rejects.toMatchObject({ statusCode: 401, message: 'Invalid password' });
        });

        it('disables 2FA and saves on success', async () => {
            const fakeUser = makeFakeUser({ isEnable2FA: true, secrets2FA: 'secret', is2faVerified: true });
            const selectChain = { select: jest.fn().mockResolvedValue(fakeUser) };
            User.findById = jest.fn().mockReturnValue(selectChain);

            const result = await authService.disableTwoFA('user123', 'correct_pw');

            expect(result).toEqual({ status: 'success' });
            expect(fakeUser.isEnable2FA).toBe(false);
            expect(fakeUser.secrets2FA).toBeNull();
            expect(fakeUser.is2faVerified).toBe(false);
            expect(fakeUser.save).toHaveBeenCalledWith({ validateBeforeSave: false });
        });
    });
});
