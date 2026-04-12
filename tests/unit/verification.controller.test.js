import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const accessibilityService = require('../../api/src/services/accessibility.service.js');
const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const User = require('../../api/src/models/User.js');

const originalUserMethods = {
    findById: User.findById,
    updateMany: User.updateMany,
};

// ── helpers ────────────────────────────────────────────────────────
const makeMockProfile = (overrides = {}) => ({
    _id: 'prof_abc',
    locationName: 'Test Location',
    addedBy: { toString: () => 'creator_user' },
    verification: {
        level: 'unverified',
        communityVerificationCount: 0,
        lastCommunityVerification: null,
        verifiedBy: [],
    },
    addCommunityVerification: jest.fn().mockResolvedValue(true),
    ...overrides,
});

const mockSelectPopulate = (resolvedValue) => ({
    select: jest.fn().mockReturnThis(),
    populate: jest.fn().mockResolvedValue(resolvedValue),
});

// ═══════════════════════════════════════════════════════════════════════
describe('Verification Service Unit Tests', () => {

    beforeAll(() => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });
    });

    afterAll(() => {
        console.error.mockRestore();
        console.log.mockRestore();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        User.findById = jest.fn().mockReturnValue({
            select: jest.fn().mockResolvedValue({ stats: { badges: [], streak: 0, reviewCount: 0, photoCount: 0, helpfulVotes: 0, communityPosts: 0 } }),
        });
        User.find = jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnThis(),
            limit: jest.fn().mockReturnThis(),
            select: jest.fn().mockResolvedValue([]),
        });
        User.updateMany = jest.fn().mockResolvedValue({ nModified: 0 });
    });

    afterEach(() => {
        User.findById = originalUserMethods.findById;
        User.updateMany = originalUserMethods.updateMany;
    });

    // ================================================================
    // verifyProfile
    // ================================================================
    describe('verifyProfile', () => {
        it('throws 404 when profile is not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(null);
            await expect(accessibilityService.verifyProfile('bad_id', 'user1'))
                .rejects.toMatchObject({ statusCode: 404, message: 'Profile not found' });
        });

        it('throws 400 when the creator tries to self-verify', async () => {
            const profile = makeMockProfile({ addedBy: { toString: () => 'same_user' } });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            await expect(accessibilityService.verifyProfile('prof_abc', 'same_user'))
                .rejects.toMatchObject({ message: 'You cannot verify a profile you created' });
        });

        it('throws 400 when user has already verified this profile', async () => {
            const profile = makeMockProfile({
                verification: {
                    level: 'unverified',
                    communityVerificationCount: 1,
                    verifiedBy: [{ userId: { toString: () => 'existing_verifier' } }],
                },
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            await expect(accessibilityService.verifyProfile('prof_abc', 'existing_verifier'))
                .rejects.toMatchObject({ message: 'You have already verified this profile' });
        });

        it('records a verification and returns a progress response (count < 5)', async () => {
            const profile = makeMockProfile({
                verification: { level: 'unverified', communityVerificationCount: 2, verifiedBy: [] },
            });
            profile.addCommunityVerification = jest.fn().mockImplementation(() => {
                profile.verification.communityVerificationCount = 3;
                return Promise.resolve(true);
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            const result = await accessibilityService.verifyProfile('prof_abc', 'new_verifier');

            expect(profile.addCommunityVerification).toHaveBeenCalledWith('new_verifier');
            expect(result.communityVerificationCount).toBe(3);
            expect(result.isNowCommunityVerified).toBe(false);
        });

        it('awards 20 points and sets community_verified on the 5th verification', async () => {
            const previousVerifiers = [{ userId: 'v1' }, { userId: 'v2' }, { userId: 'v3' }, { userId: 'v4' }];
            const profile = makeMockProfile({
                verification: { level: 'unverified', communityVerificationCount: 4, verifiedBy: previousVerifiers },
            });
            profile.addCommunityVerification = jest.fn().mockImplementation(() => {
                profile.verification.communityVerificationCount = 5;
                profile.verification.level = 'community_verified';
                return Promise.resolve(true);
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            // Mock gamification
            const gamification = require('../../api/src/utils/gamification.js');
            jest.spyOn(gamification, 'awardPoints').mockResolvedValue(true);
            jest.spyOn(gamification, 'awardBadge').mockResolvedValue(true);
            jest.spyOn(gamification, 'awardMilestoneBadges').mockResolvedValue(true);

            const result = await accessibilityService.verifyProfile('prof_abc', 'fifth_verifier');

            expect(User.updateMany).toHaveBeenCalledWith(
                { _id: { $in: ['v1', 'v2', 'v3', 'v4'] } },
                { $inc: { 'stats.points': 10 } }
            );
            expect(result.isNowCommunityVerified).toBe(true);
            expect(result.verificationLevel).toBe('community_verified');
            expect(result.communityVerificationCount).toBe(5);
            expect(result.message).toContain('20 points');
        });

        it('propagates unexpected errors', async () => {
            AccessibilityProfile.findById = jest.fn().mockRejectedValue(new Error('DB crash'));
            await expect(accessibilityService.verifyProfile('prof_abc', 'user1')).rejects.toThrow('DB crash');
        });
    });

    // ================================================================
    // getVerificationStatus
    // ================================================================
    describe('getVerificationStatus', () => {
        it('throws 404 when profile is not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockReturnValue(mockSelectPopulate(null));
            await expect(accessibilityService.getVerificationStatus('bad_id'))
                .rejects.toMatchObject({ statusCode: 404, message: 'Profile not found' });
        });

        it('returns full status for an unverified profile', async () => {
            const profile = {
                locationName: 'Test Location',
                verification: { level: 'unverified', communityVerificationCount: 0, lastCommunityVerification: null, verifiedBy: [] },
            };
            AccessibilityProfile.findById = jest.fn().mockReturnValue(mockSelectPopulate(profile));

            const result = await accessibilityService.getVerificationStatus('prof_abc');

            expect(result.verificationLevel).toBe('unverified');
            expect(result.communityVerificationCount).toBe(0);
            expect(result.remainingForCommunityVerification).toBe(5);
            expect(result.verifiedBy).toEqual([]);
        });

        it('returns remainingForCommunityVerification as 0 when already community_verified', async () => {
            const profile = {
                locationName: 'Verified Place',
                verification: {
                    level: 'community_verified',
                    communityVerificationCount: 5,
                    lastCommunityVerification: new Date(),
                    verifiedBy: [
                        { userId: { firstName: 'Alice', lastName: 'A' }, verifiedAt: new Date() },
                        { userId: { firstName: 'Bob', lastName: 'B' }, verifiedAt: new Date() },
                    ],
                },
            };
            AccessibilityProfile.findById = jest.fn().mockReturnValue(mockSelectPopulate(profile));

            const result = await accessibilityService.getVerificationStatus('prof_abc');

            expect(result.verificationLevel).toBe('community_verified');
            expect(result.remainingForCommunityVerification).toBe(0);
            expect(result.verifiedBy[0].name).toBe('Alice A');
        });

        it('handles null userId in verifiedBy gracefully', async () => {
            const profile = {
                locationName: 'Partial',
                verification: { level: 'unverified', communityVerificationCount: 1, lastCommunityVerification: null, verifiedBy: [{ userId: null, verifiedAt: new Date() }] },
            };
            AccessibilityProfile.findById = jest.fn().mockReturnValue(mockSelectPopulate(profile));

            const result = await accessibilityService.getVerificationStatus('prof_abc');
            expect(result.verifiedBy[0].name).toBe('Unknown User');
        });

        it('propagates unexpected errors', async () => {
            AccessibilityProfile.findById = jest.fn().mockReturnValue({
                select: jest.fn().mockReturnThis(),
                populate: jest.fn().mockRejectedValue(new Error('DB crash')),
            });
            await expect(accessibilityService.getVerificationStatus('prof_abc')).rejects.toThrow('DB crash');
        });
    });
});
