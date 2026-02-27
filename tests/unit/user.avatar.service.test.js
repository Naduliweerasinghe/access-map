import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const gridfs = require('../../api/src/config/gridfs.js');

// Save originals
const _origUploadFile = gridfs.uploadFile;
const _origDownloadFile = gridfs.downloadFile;
const _origDeleteFile = gridfs.deleteFile;
const _origGetFileMetadata = gridfs.getFileMetadata;

gridfs.uploadFile = jest.fn();
gridfs.downloadFile = jest.fn();
gridfs.deleteFile = jest.fn();
gridfs.getFileMetadata = jest.fn();

delete require.cache[require.resolve('../../api/src/services/user.service.js')];

const User = require('../../api/src/models/User.js');
const userService = require('../../api/src/services/user.service.js');

// ── Helpers ─────────────────────────────────────────────────────────
const makeFakeUser = (overrides = {}) => ({
    _id: 'user123',
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    phone: '1234567890',
    role: 'user',
    stats: { points: 100 },
    profile: { avatar: null, avatarFileId: null },
    lastLoginAt: new Date('2025-01-01'),
    save: jest.fn().mockResolvedValue(true),
    ...overrides,
});

const makeFakeFile = (overrides = {}) => ({
    buffer: Buffer.from('fake-image-data'),
    mimetype: 'image/png',
    originalname: 'avatar.png',
    size: 1024,
    ...overrides,
});

// ═════════════════════════════════════════════════════════════════════
describe('User Avatar Service – Unit Tests', () => {
    const originalEnv = process.env.API_URL;

    beforeAll(() => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });
        process.env.API_URL = 'http://localhost:10000/api/v1';
    });

    afterAll(() => {
        console.error.mockRestore();
        console.log.mockRestore();
        process.env.API_URL = originalEnv;

        // Restore original gridfs exports
        gridfs.uploadFile = _origUploadFile;
        gridfs.downloadFile = _origDownloadFile;
        gridfs.deleteFile = _origDeleteFile;
        gridfs.getFileMetadata = _origGetFileMetadata;
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    // ================================================================
    // uploadAvatar
    // ================================================================
    describe('uploadAvatar', () => {
        it('uploads a new avatar for a user without an existing avatar', async () => {
            const fakeUser = makeFakeUser();
            const fakeFile = makeFakeFile();
            const fakeFileId = 'gridfs_file_001';

            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.uploadFile.mockResolvedValue({
                fileId: fakeFileId,
                filename: 'avatar-user123-123456.png',
                size: 1024,
            });

            const result = await userService.uploadAvatar('user123', fakeFile);

            expect(User.findById).toHaveBeenCalledWith('user123');
            expect(gridfs.deleteFile).not.toHaveBeenCalled();
            expect(gridfs.uploadFile).toHaveBeenCalledTimes(1);
            expect(fakeUser.save).toHaveBeenCalled();
            expect(result).toHaveProperty('avatar');
            expect(result).toHaveProperty('avatarFileId', fakeFileId);
            expect(result.avatar).toContain(fakeFileId);
        });

        it('deletes old avatar before uploading a new one', async () => {
            const oldFileId = 'old_file_id';
            const fakeUser = makeFakeUser({
                profile: { avatar: 'http://old-url', avatarFileId: oldFileId },
            });
            const fakeFile = makeFakeFile();
            const newFileId = 'new_file_id';

            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.deleteFile.mockResolvedValue();
            gridfs.uploadFile.mockResolvedValue({
                fileId: newFileId,
                filename: 'avatar-user123-999.png',
                size: 2048,
            });

            const result = await userService.uploadAvatar('user123', fakeFile);

            expect(gridfs.deleteFile).toHaveBeenCalledWith(oldFileId);
            expect(gridfs.uploadFile).toHaveBeenCalledTimes(1);
            expect(result.avatarFileId).toBe(newFileId);
        });

        it('continues upload even if old avatar deletion fails', async () => {
            const fakeUser = makeFakeUser({
                profile: { avatar: 'http://old-url', avatarFileId: 'old_id' },
            });
            const fakeFile = makeFakeFile();

            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.deleteFile.mockRejectedValue(new Error('GridFS delete error'));
            gridfs.uploadFile.mockResolvedValue({
                fileId: 'new_id',
                filename: 'avatar.png',
                size: 1024,
            });

            const result = await userService.uploadAvatar('user123', fakeFile);

            expect(gridfs.deleteFile).toHaveBeenCalled();
            expect(gridfs.uploadFile).toHaveBeenCalled();
            expect(result.avatarFileId).toBe('new_id');
        });

        it('throws AppError when user is not found', async () => {
            User.findById = jest.fn().mockResolvedValue(null);

            await expect(userService.uploadAvatar('nonexistent', makeFakeFile()))
                .rejects.toMatchObject({ statusCode: 500, message: 'Failed to upload avatar' });
        });

        it('throws AppError when GridFS upload fails', async () => {
            const fakeUser = makeFakeUser();
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.uploadFile.mockRejectedValue(new Error('GridFS upload error'));

            await expect(userService.uploadAvatar('user123', makeFakeFile()))
                .rejects.toMatchObject({ statusCode: 500, message: 'Failed to upload avatar' });
        });

        it('throws AppError when user.save fails', async () => {
            const fakeUser = makeFakeUser({
                save: jest.fn().mockRejectedValue(new Error('DB save error')),
            });
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.uploadFile.mockResolvedValue({
                fileId: 'file_id',
                filename: 'avatar.png',
                size: 1024,
            });

            await expect(userService.uploadAvatar('user123', makeFakeFile()))
                .rejects.toMatchObject({ statusCode: 500, message: 'Failed to upload avatar' });
        });

        it('passes correct filename pattern to uploadFile', async () => {
            const fakeUser = makeFakeUser();
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.uploadFile.mockResolvedValue({
                fileId: 'file_id',
                filename: 'avatar.png',
                size: 1024,
            });

            await userService.uploadAvatar('user123', makeFakeFile({ mimetype: 'image/jpeg' }));

            const filename = gridfs.uploadFile.mock.calls[0][0];
            expect(filename).toMatch(/^avatar-user123-\d+\.jpeg$/);
        });

        it('passes correct metadata to uploadFile', async () => {
            const fakeUser = makeFakeUser();
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.uploadFile.mockResolvedValue({
                fileId: 'file_id',
                filename: 'avatar.png',
                size: 1024,
            });

            const fakeFile = makeFakeFile({ mimetype: 'image/png' });
            await userService.uploadAvatar('user123', fakeFile);

            const metadata = gridfs.uploadFile.mock.calls[0][2];
            expect(metadata).toHaveProperty('contentType', 'image/png');
            expect(metadata).toHaveProperty('userId', 'user123');
            expect(metadata).toHaveProperty('uploadedAt');
        });
    });

    // ================================================================
    // deleteAvatar
    // ================================================================
    describe('deleteAvatar', () => {
        it('deletes the avatar and clears user profile fields', async () => {
            const avatarFileId = 'avatar_file_id';
            const fakeUser = makeFakeUser({
                profile: { avatar: 'http://avatar-url', avatarFileId },
            });

            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.deleteFile.mockResolvedValue();

            const result = await userService.deleteAvatar('user123');

            expect(User.findById).toHaveBeenCalledWith('user123');
            expect(gridfs.deleteFile).toHaveBeenCalledWith(avatarFileId);
            expect(fakeUser.profile.avatarFileId).toBeNull();
            expect(fakeUser.profile.avatar).toBeNull();
            expect(fakeUser.save).toHaveBeenCalled();
            expect(result).toEqual({ success: true });
        });

        it('throws AppError when user is not found', async () => {
            User.findById = jest.fn().mockResolvedValue(null);

            await expect(userService.deleteAvatar('nonexistent'))
                .rejects.toMatchObject({ message: 'User not found' });
        });

        it('throws AppError when no avatar exists to delete', async () => {
            const fakeUser = makeFakeUser({
                profile: { avatar: null, avatarFileId: null },
            });
            User.findById = jest.fn().mockResolvedValue(fakeUser);

            await expect(userService.deleteAvatar('user123'))
                .rejects.toMatchObject({ message: 'No avatar to delete' });
        });

        it('propagates GridFS delete errors', async () => {
            const fakeUser = makeFakeUser({
                profile: { avatar: 'http://url', avatarFileId: 'file_id' },
            });
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.deleteFile.mockRejectedValue(new Error('GridFS error'));

            await expect(userService.deleteAvatar('user123'))
                .rejects.toThrow('GridFS error');
        });

        it('propagates save errors', async () => {
            const fakeUser = makeFakeUser({
                profile: { avatar: 'http://url', avatarFileId: 'file_id' },
                save: jest.fn().mockRejectedValue(new Error('DB save fail')),
            });
            User.findById = jest.fn().mockResolvedValue(fakeUser);
            gridfs.deleteFile.mockResolvedValue();

            await expect(userService.deleteAvatar('user123'))
                .rejects.toThrow('DB save fail');
        });
    });

    // ================================================================
    // getAvatar
    // ================================================================
    describe('getAvatar', () => {
        it('returns file stream and metadata when avatar exists', async () => {
            const fakeMetadata = {
                _id: 'file_id',
                filename: 'avatar.png',
                contentType: 'image/png',
                metadata: { userId: 'user123' },
            };
            const fakeStream = { pipe: jest.fn() };
            const fakeDownload = {
                stream: fakeStream,
                filename: 'avatar.png',
                mimeType: 'image/png',
            };

            gridfs.getFileMetadata.mockResolvedValue(fakeMetadata);
            gridfs.downloadFile.mockResolvedValue(fakeDownload);

            const result = await userService.getAvatar('file_id');

            expect(gridfs.getFileMetadata).toHaveBeenCalledWith('file_id');
            expect(gridfs.downloadFile).toHaveBeenCalledWith('file_id');
            expect(result).toHaveProperty('fileId', fakeStream);
            expect(result).toHaveProperty('metadata', fakeMetadata);
            expect(result).toHaveProperty('filename', 'avatar.png');
            expect(result).toHaveProperty('mimeType', 'image/png');
        });

        it('throws AppError when file metadata is not found', async () => {
            gridfs.getFileMetadata.mockResolvedValue(null);

            await expect(userService.getAvatar('nonexistent_id'))
                .rejects.toMatchObject({ message: 'Avatar not found' });
        });

        it('throws AppError when downloadFile returns null', async () => {
            const fakeMetadata = { _id: 'file_id', contentType: 'image/png' };
            gridfs.getFileMetadata.mockResolvedValue(fakeMetadata);
            gridfs.downloadFile.mockResolvedValue(null);

            await expect(userService.getAvatar('file_id'))
                .rejects.toMatchObject({ message: 'Avatar not found' });
        });

        it('throws AppError when downloadFile returns object without stream', async () => {
            const fakeMetadata = { _id: 'file_id', contentType: 'image/png' };
            gridfs.getFileMetadata.mockResolvedValue(fakeMetadata);
            gridfs.downloadFile.mockResolvedValue({ filename: 'test.png' });

            await expect(userService.getAvatar('file_id'))
                .rejects.toMatchObject({ message: 'Avatar not found' });
        });

        it('propagates getFileMetadata errors', async () => {
            gridfs.getFileMetadata.mockRejectedValue(new Error('Metadata retrieval error'));

            await expect(userService.getAvatar('file_id'))
                .rejects.toThrow('Metadata retrieval error');
        });

        it('propagates downloadFile errors', async () => {
            const fakeMetadata = { _id: 'file_id', contentType: 'image/png' };
            gridfs.getFileMetadata.mockResolvedValue(fakeMetadata);
            gridfs.downloadFile.mockRejectedValue(new Error('Download error'));

            await expect(userService.getAvatar('file_id'))
                .rejects.toThrow('Download error');
        });
    });
});
