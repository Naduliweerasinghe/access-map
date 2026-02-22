import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const accessibilityController = require('../../api/src/controllers/accessibility.controller.js');
const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const User = require('../../api/src/models/User.js');

// Helper: build a mock profile with the verification sub-document shape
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

// Helper: mock a chainable .select().populate() query
const mockSelectPopulate = (resolvedValue) => ({
    select: jest.fn().mockReturnThis(),
    populate: jest.fn().mockResolvedValue(resolvedValue),
});

describe('Verification Controller Unit Tests', () => {
    let req, res;

    beforeAll(() => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });
    });

    afterAll(() => {
        console.error.mockRestore();
        console.log.mockRestore();
    });

    beforeEach(() => {
        req = {
            params: { id: 'prof_abc' },
            user: { _id: 'verifier_user', role: 'user' },
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        };
        jest.clearAllMocks();
    });

    // ================================================================
    // POST /:id/verify  —  verifyProfile
    // ================================================================
    describe('verifyProfile', () => {
        it('should return 404 when profile is not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(null);

            await accessibilityController.verifyProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Profile not found',
            }));
        });

        it('should return 400 when the creator tries to self-verify', async () => {
            // creator user == req.user
            req.user._id = 'same_user';
            const profile = makeMockProfile({
                addedBy: { toString: () => 'same_user' },
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            await accessibilityController.verifyProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                message: 'You cannot verify a profile you created',
            }));
        });

        it('should return 400 when user has already verified this profile', async () => {
            req.user._id = 'existing_verifier';
            const profile = makeMockProfile({
                verification: {
                    level: 'unverified',
                    communityVerificationCount: 1,
                    verifiedBy: [{ userId: { toString: () => 'existing_verifier' } }],
                },
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            await accessibilityController.verifyProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                message: 'You have already verified this profile',
            }));
        });

        it('should record a verification and return a progress message (count < 5)', async () => {
            req.user._id = 'new_verifier';
            const profile = makeMockProfile({
                verification: {
                    level: 'unverified',
                    communityVerificationCount: 2,   // will become 3 after mock
                    verifiedBy: [],
                },
                addCommunityVerification: jest.fn().mockImplementation(function () {
                    // Simulate the model method updating the count
                    this.verification.communityVerificationCount = 3;
                    return Promise.resolve(true);
                }),
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            await accessibilityController.verifyProfile(req, res);

            expect(profile.addCommunityVerification).toHaveBeenCalledWith('new_verifier');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: true,
                data: expect.objectContaining({ isNowCommunityVerified: false }),
            }));
        });

        it('should detect the 5th verification threshold and return isNowCommunityVerified:true', async () => {
            req.user._id = 'fifth_verifier';

            // Only the PREVIOUS 4 verifiers — current user is NOT in the list yet
            const previousVerifiers = ['v1', 'v2', 'v3', 'v4'];
            const profile = makeMockProfile({
                verification: {
                    level: 'unverified',
                    communityVerificationCount: 4,
                    verifiedBy: previousVerifiers.map(id => ({ userId: id })),
                },
            });

            // addCommunityVerification simulates the model mutating count AND level to match real behaviour
            profile.addCommunityVerification = jest.fn().mockImplementation(() => {
                profile.verification.communityVerificationCount = 5;
                profile.verification.level = 'community_verified';
                return Promise.resolve(true);
            });

            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            // Stub updateMany so the real Mongoose method isn't called (no DB in unit tests)
            const originalUpdateMany = User.updateMany;
            User.updateMany = jest.fn().mockResolvedValue({ nModified: 5 });

            await accessibilityController.verifyProfile(req, res);

            // Restore immediately after
            User.updateMany = originalUpdateMany;

            // The threshold was hit — response must flag it
            expect(res.status).toHaveBeenCalledWith(200);
            const responseBody = res.json.mock.calls[0][0];
            expect(responseBody.success).toBe(true);
            expect(responseBody.data.isNowCommunityVerified).toBe(true);
            expect(responseBody.data.verificationLevel).toBe('community_verified');
            expect(responseBody.data.communityVerificationCount).toBe(5);
            // The congratulations message confirms the points path was taken
            expect(responseBody.message).toContain('20 points');
        });

        it('should return 500 when an unexpected error is thrown', async () => {
            AccessibilityProfile.findById = jest.fn().mockRejectedValue(new Error('DB crash'));

            await accessibilityController.verifyProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Error submitting verification',
            }));
        });
    });

    // ================================================================
    // GET /:id/verification  —  getVerificationStatus
    // ================================================================
    describe('getVerificationStatus', () => {
        it('should return 404 when profile is not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockReturnValue(
                mockSelectPopulate(null)
            );

            await accessibilityController.getVerificationStatus(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Profile not found',
            }));
        });

        it('should return the full verification status for an unverified profile', async () => {
            const profile = {
                locationName: 'Test Location',
                verification: {
                    level: 'unverified',
                    communityVerificationCount: 0,
                    lastCommunityVerification: null,
                    verifiedBy: [],
                },
            };
            AccessibilityProfile.findById = jest.fn().mockReturnValue(
                mockSelectPopulate(profile)
            );

            await accessibilityController.getVerificationStatus(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            const responseData = res.json.mock.calls[0][0].data;
            expect(responseData.verificationLevel).toBe('unverified');
            expect(responseData.communityVerificationCount).toBe(0);
            expect(responseData.remainingForCommunityVerification).toBe(5);
            expect(responseData.verifiedBy).toEqual([]);
        });

        it('should return remainingForCommunityVerification as 0 when already community_verified', async () => {
            const profile = {
                locationName: 'Verified Place',
                verification: {
                    level: 'community_verified',
                    communityVerificationCount: 5,
                    lastCommunityVerification: new Date(),
                    verifiedBy: [
                        { userId: { firstName: 'Alice', lastName: 'A' }, verifiedAt: new Date() },
                        { userId: { firstName: 'Bob', lastName: 'B' }, verifiedAt: new Date() },
                        { userId: { firstName: 'Carl', lastName: 'C' }, verifiedAt: new Date() },
                        { userId: { firstName: 'Dana', lastName: 'D' }, verifiedAt: new Date() },
                        { userId: { firstName: 'Eve', lastName: 'E' }, verifiedAt: new Date() },
                    ],
                },
            };
            AccessibilityProfile.findById = jest.fn().mockReturnValue(
                mockSelectPopulate(profile)
            );

            await accessibilityController.getVerificationStatus(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            const responseData = res.json.mock.calls[0][0].data;
            expect(responseData.verificationLevel).toBe('community_verified');
            expect(responseData.remainingForCommunityVerification).toBe(0);
            expect(responseData.verifiedBy).toHaveLength(5);
            expect(responseData.verifiedBy[0].name).toBe('Alice A');
        });

        it('should handle null userId in verifiedBy gracefully', async () => {
            const profile = {
                locationName: 'Partial Verify',
                verification: {
                    level: 'unverified',
                    communityVerificationCount: 1,
                    lastCommunityVerification: null,
                    verifiedBy: [{ userId: null, verifiedAt: new Date() }],
                },
            };
            AccessibilityProfile.findById = jest.fn().mockReturnValue(
                mockSelectPopulate(profile)
            );

            await accessibilityController.getVerificationStatus(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            const responseData = res.json.mock.calls[0][0].data;
            expect(responseData.verifiedBy[0].name).toBe('Unknown User');
        });

        it('should return 500 when an unexpected error is thrown', async () => {
            AccessibilityProfile.findById = jest.fn().mockReturnValue({
                select: jest.fn().mockReturnThis(),
                populate: jest.fn().mockRejectedValue(new Error('DB crash')),
            });

            await accessibilityController.getVerificationStatus(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Error retrieving verification status',
            }));
        });
    });
});
