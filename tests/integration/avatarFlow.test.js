import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const gridfs = require('../../api/src/config/gridfs.js');
const _origUpload = gridfs.uploadFile;
const _origDownload = gridfs.downloadFile;
const _origDelete = gridfs.deleteFile;
const _origGetMeta = gridfs.getFileMetadata;

import { jest } from '@jest/globals';

// Replace with jest.fn stubs
gridfs.uploadFile = jest.fn();
gridfs.downloadFile = jest.fn();
gridfs.deleteFile = jest.fn();
gridfs.getFileMetadata = jest.fn();

// Clear cached user.service so it re-imports the patched gridfs fns
delete require.cache[require.resolve('../../api/src/services/user.service.js')];
// Also clear user.controller since it requires user.service
delete require.cache[require.resolve('../../api/src/controllers/user.controller.js')];
// Clear the routes and server so they rebuild with patched controller
delete require.cache[require.resolve('../../api/src/routes/user.routes.js')];
delete require.cache[require.resolve('../../api/src/routes/index.js')];
delete require.cache[require.resolve('../../api/src/server.js')];

const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');
const User = require('../../api/src/models/User.js');
const emailUtil = require('../../api/src/utils/email.js');

jest.setTimeout(30000);

// ── Helper: register, verify and login a user ──
const registerVerifyAndLogin = async (appRef, fakeUsersRef, capturedHtmlRef, overrides = {}) => {
    const email = overrides.email || 'avataruser@example.com';
    const password = overrides.password || 'Password123!';
    const firstName = overrides.firstName || 'Avatar';
    const lastName = overrides.lastName || 'Tester';

    const reg = await request(appRef)
        .post('/api/v1/auth/register')
        .send({ email, password, firstName, lastName });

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

// ═══════════════════════════════════════════════════════════════════════
describe('Avatar Upload, Delete & Retrieval – Integration Tests', () => {
    const capturedHtmlRef = { value: null };
    let capturedHtml = null;
    const fakeUsers = [];

    beforeAll(async () => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });

        require('../../api/node_modules/dotenv').config({ path: '../../api/.env' });

        process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_for_ci_environment_only';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_for_ci_environment_only';
        process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
        process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
        process.env.BASE_URL = process.env.BASE_URL || 'http://localhost:10000';
        process.env.API_URL = process.env.API_URL || 'http://localhost:10000/api/v1';
        const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/access-map-test';
        await mongoose.connect(uri);
    });

    beforeEach(() => {
        fakeUsers.length = 0;

        // Reset the gridfs stubs for each test
        gridfs.uploadFile.mockReset();
        gridfs.downloadFile.mockReset();
        gridfs.deleteFile.mockReset();
        gridfs.getFileMetadata.mockReset();

        // ── User model mocks ──
        User.create = jest.fn(async (data) => {
            const doc = {
                ...data,
                _id: (fakeUsers.length + 1).toString(),
                isVerified: data.isVerified || false,
                profile: data.profile || { avatar: null, avatarFileId: null },
                save: async function () {
                    const idx = fakeUsers.findIndex((u) => u._id === this._id);
                    if (idx >= 0) fakeUsers[idx] = this;
                    return this;
                },
                matchPassword: async function (pw) {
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
            const queryObj = {
                select: () => ({
                    then: (resolve) => resolve(result),
                    catch: () => { },
                }),
                then: (resolve) => resolve(result),
                catch: () => { },
            };
            return queryObj;
        });

        User.findById = jest.fn((id) => {
            const result = fakeUsers.find((u) => u._id === id) || null;
            const queryObj = {
                select: () => ({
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

        User.findByIdAndUpdate = jest.fn(async (id, update) => {
            const user = fakeUsers.find((u) => u._id === id);
            if (user) Object.assign(user, update);
            return user || null;
        });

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
        jest.restoreAllMocks();
        // Restore originals
        gridfs.uploadFile = _origUpload;
        gridfs.downloadFile = _origDownload;
        gridfs.deleteFile = _origDelete;
        gridfs.getFileMetadata = _origGetMeta;
    });

    // ================================================================
    // POST /api/v1/users/me/avatar – Upload Avatar
    // ================================================================
    describe('POST /api/v1/users/me/avatar', () => {
        it('should upload an avatar for an authenticated user', async () => {
            gridfs.uploadFile.mockResolvedValue({
                fileId: 'gridfs_new_file_id',
                filename: 'avatar-1-123456.png',
                size: 1024,
            });
            gridfs.deleteFile.mockResolvedValue();

            const { accessToken } = await registerVerifyAndLogin(
                app, fakeUsers, capturedHtmlRef,
                { email: 'uploadavatar@example.com', password: 'Password123!' },
            );

            const res = await request(app)
                .post('/api/v1/users/me/avatar')
                .set('Authorization', `Bearer ${accessToken}`)
                .attach('avatar', Buffer.from('fake-png-data'), {
                    filename: 'test-avatar.png',
                    contentType: 'image/png',
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data).toHaveProperty('avatar');
            expect(res.body.data).toHaveProperty('avatarFileId');
        });

        it('should reject upload without authentication', async () => {
            const res = await request(app)
                .post('/api/v1/users/me/avatar')
                .attach('avatar', Buffer.from('fake-data'), {
                    filename: 'test.png',
                    contentType: 'image/png',
                });

            expect(res.status).toBe(401);
        });

        it('should reject upload with invalid file type', async () => {
            const { accessToken } = await registerVerifyAndLogin(
                app, fakeUsers, capturedHtmlRef,
                { email: 'badfile@example.com', password: 'Password123!' },
            );

            const res = await request(app)
                .post('/api/v1/users/me/avatar')
                .set('Authorization', `Bearer ${accessToken}`)
                .attach('avatar', Buffer.from('not-an-image'), {
                    filename: 'malware.exe',
                    contentType: 'application/x-msdownload',
                });

            // Multer should reject the file type
            expect(res.status).toBeGreaterThanOrEqual(400);
        });

        it('should replace old avatar with new one', async () => {
            gridfs.deleteFile.mockResolvedValue();
            gridfs.uploadFile.mockResolvedValue({
                fileId: 'new_avatar_id',
                filename: 'avatar-1-999.png',
                size: 2048,
            });

            const { accessToken, userId } = await registerVerifyAndLogin(
                app, fakeUsers, capturedHtmlRef,
                { email: 'replaceavatar@example.com', password: 'Password123!' },
            );

            // Simulate existing avatar on the user
            const user = fakeUsers.find((u) => u._id === userId);
            if (user) {
                user.profile = { avatar: 'http://old-url', avatarFileId: 'old_avatar_id' };
            }

            const res = await request(app)
                .post('/api/v1/users/me/avatar')
                .set('Authorization', `Bearer ${accessToken}`)
                .attach('avatar', Buffer.from('new-image-data'), {
                    filename: 'new-avatar.png',
                    contentType: 'image/png',
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(gridfs.deleteFile).toHaveBeenCalledWith('old_avatar_id');
        });
    });

    // ================================================================
    // DELETE /api/v1/users/me/avatar – Delete Avatar
    // ================================================================
    describe('DELETE /api/v1/users/me/avatar', () => {
        it('should delete avatar for an authenticated user', async () => {
            gridfs.deleteFile.mockResolvedValue();

            const { accessToken, userId } = await registerVerifyAndLogin(
                app, fakeUsers, capturedHtmlRef,
                { email: 'deleteavatar@example.com', password: 'Password123!' },
            );

            // Give the user an avatar
            const user = fakeUsers.find((u) => u._id === userId);
            if (user) {
                user.profile = { avatar: 'http://avatar-url', avatarFileId: 'file_to_delete' };
            }

            const res = await request(app)
                .delete('/api/v1/users/me/avatar')
                .set('Authorization', `Bearer ${accessToken}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.message).toBe('Avatar deleted successfully');
        });

        it('should reject avatar deletion without authentication', async () => {
            const res = await request(app)
                .delete('/api/v1/users/me/avatar');

            expect(res.status).toBe(401);
        });

        it('should return error when no avatar exists to delete', async () => {
            const { accessToken, userId } = await registerVerifyAndLogin(
                app, fakeUsers, capturedHtmlRef,
                { email: 'noavatar@example.com', password: 'Password123!' },
            );

            // Ensure user has no avatar
            const user = fakeUsers.find((u) => u._id === userId);
            if (user) {
                user.profile = { avatar: null, avatarFileId: null };
            }

            const res = await request(app)
                .delete('/api/v1/users/me/avatar')
                .set('Authorization', `Bearer ${accessToken}`);

            expect(res.status).toBeGreaterThanOrEqual(400);
            expect(res.body.success).toBe(false);
        });
    });

    // ================================================================
    // GET /api/v1/users/avatar/:fileId – Get Avatar
    // ================================================================
    describe('GET /api/v1/users/avatar/:fileId', () => {
        it('should retrieve an avatar file stream by fileId', async () => {
            const { Readable } = require('stream');
            const fakeStream = new Readable({
                read() {
                    this.push(Buffer.from('fake-image-content'));
                    this.push(null);
                },
            });

            gridfs.getFileMetadata.mockResolvedValue({
                _id: 'file123',
                filename: 'avatar.png',
                contentType: 'image/png',
                metadata: { userId: 'user1' },
            });
            gridfs.downloadFile.mockResolvedValue({
                stream: fakeStream,
                filename: 'avatar.png',
                mimeType: 'image/png',
            });

            const res = await request(app)
                .get('/api/v1/users/avatar/file123');

            expect(res.status).toBe(200);
            expect(res.headers['content-type']).toContain('image/png');
            expect(res.headers['cache-control']).toContain('public');
            expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
        });

        it('should return error when file metadata is not found', async () => {
            gridfs.getFileMetadata.mockResolvedValue(null);

            const res = await request(app)
                .get('/api/v1/users/avatar/nonexistent_file');

            expect(res.status).toBeGreaterThanOrEqual(400);
            expect(res.body.success).toBe(false);
        });

        it('should return error when downloadFile returns null', async () => {
            gridfs.getFileMetadata.mockResolvedValue({
                _id: 'file123',
                contentType: 'image/png',
            });
            gridfs.downloadFile.mockResolvedValue(null);

            const res = await request(app)
                .get('/api/v1/users/avatar/file123');

            expect(res.status).toBeGreaterThanOrEqual(400);
            expect(res.body.success).toBe(false);
        });

        it('should not require authentication (public route)', async () => {
            const { Readable } = require('stream');
            const fakeStream = new Readable({
                read() {
                    this.push(Buffer.from('avatar-bytes'));
                    this.push(null);
                },
            });

            gridfs.getFileMetadata.mockResolvedValue({
                _id: 'public_file',
                contentType: 'image/jpeg',
            });
            gridfs.downloadFile.mockResolvedValue({
                stream: fakeStream,
                filename: 'avatar.jpg',
                mimeType: 'image/jpeg',
            });

            const res = await request(app)
                .get('/api/v1/users/avatar/public_file');

            // No auth header sent – should still succeed
            expect(res.status).toBe(200);
        });

        it('should set CORS headers on avatar response', async () => {
            const { Readable } = require('stream');
            const fakeStream = new Readable({
                read() {
                    this.push(Buffer.from('data'));
                    this.push(null);
                },
            });

            gridfs.getFileMetadata.mockResolvedValue({
                _id: 'cors_test',
                contentType: 'image/png',
            });
            gridfs.downloadFile.mockResolvedValue({
                stream: fakeStream,
                filename: 'avatar.png',
                mimeType: 'image/png',
            });

            const res = await request(app)
                .get('/api/v1/users/avatar/cors_test');

            expect(res.status).toBe(200);
            expect(res.headers['access-control-allow-origin']).toBe('*');
            expect(res.headers['access-control-allow-methods']).toBe('GET');
        });
    });
});
