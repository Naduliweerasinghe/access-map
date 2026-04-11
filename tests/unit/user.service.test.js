import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const User = require('../../api/src/models/User.js');
const userService = require('../../api/src/services/user.service.js');

const originalUserMethods = {
    findById: User.findById,
    find: User.find,
    findByIdAndUpdate: User.findByIdAndUpdate,
};

// ── helpers ─────────────────────────────────────────────────────────
const makeFakeUser = (overrides = {}) => ({
    _id: 'user123',
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    phone: '1234567890',
    role: 'user',
    stats: {
        points: 100,
        badges: [],
        streak: 0,
        level: 'Explorer',
        nextLevel: 'Contributor',
        nextLevelPoints: 300,
        pointsToNextLevel: 200,
        progress: 0,
        maxLevel: false,
    },
    profile: { profilePicture: 'pic.jpg' },
    accessibilityNeeds: [],
    lastLoginAt: new Date('2025-01-01'),
    ...overrides,
});

// chain builder: mimics mongoose .select().lean() / .select().sort().skip().limit().lean()
const makeSelectLeanChain = (resolvedValue) => ({
    select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue(resolvedValue),
    }),
});

const makeFindChain = (resolvedValue) => ({
    select: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                    lean: jest.fn().mockResolvedValue(resolvedValue),
                }),
            }),
        }),
    }),
});

// ═══════════════════════════════════════════════════════════════════════
describe('User Service Unit Tests', () => {
    beforeAll(() => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });
    });

    afterAll(() => {
        console.error.mockRestore();
        console.log.mockRestore();
    });

    beforeEach(() => jest.clearAllMocks());

    afterEach(() => {
        User.findById = originalUserMethods.findById;
        User.find = originalUserMethods.find;
        User.findByIdAndUpdate = originalUserMethods.findByIdAndUpdate;
    });

    // ================================================================
    // getUser
    // ================================================================
    describe('getUser', () => {
        it('throws 400 when id is not provided', async () => {
            await expect(userService.getUser(null))
                .rejects.toMatchObject({ statusCode: 400, message: 'User id is required' });
        });

        it('throws 400 with undefined id', async () => {
            await expect(userService.getUser(undefined))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 400 with empty string id', async () => {
            await expect(userService.getUser(''))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 404 when user is not found', async () => {
            User.findById = jest.fn().mockReturnValue(makeSelectLeanChain(null));

            await expect(userService.getUser('bad_id'))
                .rejects.toMatchObject({ statusCode: 404, message: 'User not found' });
        });

        it('returns the user when found', async () => {
            const fakeUser = makeFakeUser();
            User.findById = jest.fn().mockReturnValue(makeSelectLeanChain(fakeUser));

            const result = await userService.getUser('user123');

            expect(result).toEqual(fakeUser);
            expect(User.findById).toHaveBeenCalledWith('user123');
        });

        it('calls select with the correct fields', async () => {
            const fakeUser = makeFakeUser();
            const selectMock = jest.fn().mockReturnValue({
                lean: jest.fn().mockResolvedValue(fakeUser),
            });
            User.findById = jest.fn().mockReturnValue({ select: selectMock });

            await userService.getUser('user123');

            expect(selectMock).toHaveBeenCalledWith(
                'email firstName lastName phone role stats profile lastLoginAt accessibilityNeeds isEnable2FA'
            );
        });

        it('propagates unexpected database errors', async () => {
            User.findById = jest.fn().mockReturnValue({
                select: jest.fn().mockReturnValue({
                    lean: jest.fn().mockRejectedValue(new Error('DB crash')),
                }),
            });

            await expect(userService.getUser('user123')).rejects.toThrow('DB crash');
        });
    });

    // ================================================================
    // getAllUsers
    // ================================================================
    describe('getAllUsers', () => {
        it('returns an array of users with default pagination', async () => {
            const fakeUsers = [makeFakeUser(), makeFakeUser({ _id: 'user456', email: 'b@x.com' })];
            User.find = jest.fn().mockReturnValue(makeFindChain(fakeUsers));

            const result = await userService.getAllUsers();

            expect(result).toEqual(fakeUsers);
            expect(User.find).toHaveBeenCalled();
        });

        it('returns empty array when no users exist', async () => {
            User.find = jest.fn().mockReturnValue(makeFindChain([]));

            const result = await userService.getAllUsers();

            expect(result).toEqual([]);
        });

        it('uses correct skip/limit for page 1 (defaults)', async () => {
            const skipMock = jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                    lean: jest.fn().mockResolvedValue([]),
                }),
            });
            const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
            const selectMock = jest.fn().mockReturnValue({ sort: sortMock });
            User.find = jest.fn().mockReturnValue({ select: selectMock });

            await userService.getAllUsers(); // defaults: page=1, limit=10

            expect(skipMock).toHaveBeenCalledWith(0); // (1-1)*10 = 0
        });

        it('uses correct skip for page 2 with limit 5', async () => {
            const skipMock = jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                    lean: jest.fn().mockResolvedValue([]),
                }),
            });
            const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
            const selectMock = jest.fn().mockReturnValue({ sort: sortMock });
            User.find = jest.fn().mockReturnValue({ select: selectMock });

            await userService.getAllUsers(2, 5);

            expect(skipMock).toHaveBeenCalledWith(5); // (2-1)*5 = 5
        });

        it('uses correct limit value', async () => {
            const limitMock = jest.fn().mockReturnValue({
                lean: jest.fn().mockResolvedValue([]),
            });
            const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
            const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
            const selectMock = jest.fn().mockReturnValue({ sort: sortMock });
            User.find = jest.fn().mockReturnValue({ select: selectMock });

            await userService.getAllUsers(1, 25);

            expect(limitMock).toHaveBeenCalledWith(25);
        });

        it('uses correct skip for page 3 with limit 10', async () => {
            const skipMock = jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                    lean: jest.fn().mockResolvedValue([]),
                }),
            });
            const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
            const selectMock = jest.fn().mockReturnValue({ sort: sortMock });
            User.find = jest.fn().mockReturnValue({ select: selectMock });

            await userService.getAllUsers(3, 10);

            expect(skipMock).toHaveBeenCalledWith(20); // (3-1)*10 = 20
        });

        it('calls sort with createdAt descending', async () => {
            const sortMock = jest.fn().mockReturnValue({
                skip: jest.fn().mockReturnValue({
                    limit: jest.fn().mockReturnValue({
                        lean: jest.fn().mockResolvedValue([]),
                    }),
                }),
            });
            const selectMock = jest.fn().mockReturnValue({ sort: sortMock });
            User.find = jest.fn().mockReturnValue({ select: selectMock });

            await userService.getAllUsers();

            expect(sortMock).toHaveBeenCalledWith({ createdAt: -1 });
        });

        it('calls select with the correct fields', async () => {
            const selectMock = jest.fn().mockReturnValue({
                sort: jest.fn().mockReturnValue({
                    skip: jest.fn().mockReturnValue({
                        limit: jest.fn().mockReturnValue({
                            lean: jest.fn().mockResolvedValue([]),
                        }),
                    }),
                }),
            });
            User.find = jest.fn().mockReturnValue({ select: selectMock });

            await userService.getAllUsers();

            expect(selectMock).toHaveBeenCalledWith(
                'email firstName lastName phone role stats profile lastLoginAt accessibilityNeeds'
            );
        });

        it('propagates unexpected database errors', async () => {
            User.find = jest.fn().mockReturnValue({
                select: jest.fn().mockReturnValue({
                    sort: jest.fn().mockReturnValue({
                        skip: jest.fn().mockReturnValue({
                            limit: jest.fn().mockReturnValue({
                                lean: jest.fn().mockRejectedValue(new Error('Connection lost')),
                            }),
                        }),
                    }),
                }),
            });

            await expect(userService.getAllUsers()).rejects.toThrow('Connection lost');
        });
    });

    // ================================================================
    // updateProfile
    // ================================================================
    describe('updateProfile', () => {
        it('throws 400 when no fields provided', async () => {
            await expect(userService.updateProfile('user123', {}))
                .rejects.toMatchObject({ statusCode: 400, message: 'No fields to update' });
        });

        it('throws 400 when userId missing', async () => {
            await expect(userService.updateProfile(null, { firstName: 'New' }))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('throws 404 when user not found', async () => {
            User.findByIdAndUpdate = jest.fn().mockReturnValue(makeSelectLeanChain(null));
            await expect(userService.updateProfile('bad_id', { firstName: 'New' }))
                .rejects.toMatchObject({ statusCode: 404, message: 'User not found' });
        });

        it('returns updated user when valid fields supplied', async () => {
            const fake = makeFakeUser({ firstName: 'Old' });
            const updated = { ...fake, firstName: 'New' };
            const selectMock = jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(updated) });
            User.findByIdAndUpdate = jest.fn().mockReturnValue({ select: selectMock });

            const result = await userService.updateProfile('user123', { firstName: 'New' });
            expect(result).toEqual(updated);
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
                'user123',
                { firstName: 'New' },
                { new: true, runValidators: true }
            );
        });

        it('ignores extra properties and only updates allowed ones', async () => {
            const fake = makeFakeUser();
            const updated = { ...fake, lastName: 'Smith' };
            const selectMock = jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(updated) });
            User.findByIdAndUpdate = jest.fn().mockReturnValue({ select: selectMock });

            await userService.updateProfile('user123', { lastName: 'Smith', role: 'admin' });
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
                'user123',
                { lastName: 'Smith' },
                { new: true, runValidators: true }
            );
        });

        it('propagates database errors', async () => {
            User.findByIdAndUpdate = jest.fn().mockReturnValue({
                select: jest.fn().mockReturnValue({
                    lean: jest.fn().mockRejectedValue(new Error('db fail')),
                }),
            });
            await expect(userService.updateProfile('user123', { phone: '555' })).rejects.toThrow('db fail');
        });

        it('allows updating accessibilityNeeds array', async () => {
            const fake = makeFakeUser();
            const updated = { ...fake, accessibilityNeeds: ['wheelchair', 'hearing'] };
            const selectMock = jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(updated) });
            User.findByIdAndUpdate = jest.fn().mockReturnValue({ select: selectMock });

            const result = await userService.updateProfile('user123', { accessibilityNeeds: ['wheelchair', 'hearing'] });
            expect(result).toEqual(updated);
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
                'user123',
                { accessibilityNeeds: ['wheelchair', 'hearing'] },
                { new: true, runValidators: true }
            );
        });
    });
});
