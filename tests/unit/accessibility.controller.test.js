import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Service under test
const accessibilityService = require('../../api/src/services/accessibility.service.js');
const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const BusinessClaim = require('../../api/src/models/BusinessClaim.js');
const User = require('../../api/src/models/User.js');
const openStreetMapService = require('../../api/src/services/openStreetMap.service.js');

const originalUserMethods = {
    findById: User.findById,
    findByIdAndUpdate: User.findByIdAndUpdate,
    updateMany: User.updateMany,
};

// ── helpers ────────────────────────────────────────────────────────
const makeProfile = (overrides = {}) => ({
    _id: '507f1f77bcf86cd799439012',
    locationName: 'Test Location',
    addedBy: { toString: () => 'creator_user' },
    isClaimed: false,
    verification: {
        level: 'unverified',
        communityVerificationCount: 0,
        lastCommunityVerification: null,
        verifiedBy: [],
    },
    addCommunityVerification: jest.fn().mockResolvedValue(true),
    calculateAccessibilityScore: jest.fn(),
    save: jest.fn().mockResolvedValue(true),
    ...overrides,
});

const makeChain = (resolved) => ({
    populate: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(resolved),
    then: (resolve) => resolve(resolved),
});

// ═══════════════════════════════════════════════════════════════════════
describe('Accessibility Service Unit Tests', () => {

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
        User.findByIdAndUpdate = jest.fn().mockResolvedValue(true);
        User.find = jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnThis(),
            limit: jest.fn().mockReturnThis(),
            select: jest.fn().mockResolvedValue([]),
        });
        User.updateMany = jest.fn().mockResolvedValue({ nModified: 0 });
    });

    afterEach(() => {
        User.findById = originalUserMethods.findById;
        User.findByIdAndUpdate = originalUserMethods.findByIdAndUpdate;
        User.updateMany = originalUserMethods.updateMany;
    });

    // ──────────────────────────────────────────────────────────────
    describe('searchOSMLocations', () => {
        it('throws 400 if query is shorter than 3 chars', async () => {
            await expect(accessibilityService.searchOSMLocations('ab')).rejects.toMatchObject({
                statusCode: 400,
                message: 'Search query must be at least 3 characters',
            });
        });

        it('returns enriched results with hasAccessibilityProfile flag', async () => {
            openStreetMapService.searchLocation = jest.fn().mockResolvedValue([{ osmId: 'osm1', name: 'Central Park' }]);
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue(null);

            const result = await accessibilityService.searchOSMLocations('park');

            expect(openStreetMapService.searchLocation).toHaveBeenCalledWith('park, Sri Lanka');
            expect(result.count).toBe(1);
            expect(result.results[0].hasAccessibilityProfile).toBe(false);
        });

        it('marks hasAccessibilityProfile true when a matching profile exists', async () => {
            openStreetMapService.searchLocation = jest.fn().mockResolvedValue([{ osmId: 'osm1', name: 'Cafe' }]);
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue({ _id: 'prof1' });

            const result = await accessibilityService.searchOSMLocations('cafe');

            expect(result.results[0].hasAccessibilityProfile).toBe(true);
            expect(result.results[0].accessibilityProfileId).toBe('prof1');
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('createAccessibilityProfile', () => {
        it('throws 409 when a profile already exists for the same osmId', async () => {
            openStreetMapService.getPlaceDetails = jest.fn().mockResolvedValue({ address: '123 St' });
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue({ _id: 'ex1', locationName: 'Existing', category: 'cafe' });

            await expect(
                accessibilityService.createAccessibilityProfile({ osmId: 'osm1', locationName: 'X', coordinates: { latitude: 6, longitude: 79 } }, '507f1f77bcf86cd799439011')
            ).rejects.toMatchObject({ statusCode: 409 });
        });

        it('calls reverseGeocode when only coordinates are provided', async () => {
            openStreetMapService.reverseGeocode = jest.fn().mockResolvedValue({ address: 'City', osmId: 'osm2' });
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue(null);
            const mockProfile = makeProfile();
            AccessibilityProfile.create = jest.fn().mockResolvedValue(mockProfile);
            User.findByIdAndUpdate = jest.fn().mockResolvedValue(true);

            const profile = await accessibilityService.createAccessibilityProfile(
                { locationName: 'New Place', coordinates: { latitude: 6.9, longitude: 79.9 }, category: 'cafe' },
                '507f1f77bcf86cd799439011'
            );

            expect(openStreetMapService.reverseGeocode).toHaveBeenCalledWith(6.9, 79.9);
            expect(AccessibilityProfile.create).toHaveBeenCalled();
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith('507f1f77bcf86cd799439011', expect.objectContaining({ $inc: { 'stats.points': 100 } }));
            expect(profile).toBeTruthy();
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('getAccessibilityProfile', () => {
        it('throws 404 when profile is not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockReturnValue(makeChain(null));

            await expect(accessibilityService.getAccessibilityProfile('bad_id')).rejects.toMatchObject({
                statusCode: 404,
                message: 'Accessibility profile not found',
            });
        });

        it('returns the profile when found', async () => {
            const mockProfile = makeProfile();
            AccessibilityProfile.findById = jest.fn().mockReturnValue(makeChain(mockProfile));

            const result = await accessibilityService.getAccessibilityProfile('507f1f77bcf86cd799439012');
            expect(result).toEqual(mockProfile);
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('updateAccessibilityInfo', () => {
        it('throws 404 if profile not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(null);
            await expect(accessibilityService.updateAccessibilityInfo('x', {}, { _id: 'u1', role: 'user' }))
                .rejects.toMatchObject({ statusCode: 404 });
        });

        it('throws 403 when user lacks permission', async () => {
            const profile = makeProfile({ addedBy: { toString: () => 'someone_else' } });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            await expect(
                accessibilityService.updateAccessibilityInfo('507f1f77bcf86cd799439012', {}, { _id: 'hacker', role: 'user' })
            ).rejects.toMatchObject({ statusCode: 403, message: 'You do not have permission to edit this profile' });
        });

        it('updates fields, recalculates score and awards 50 pts to editor', async () => {
            const profile = makeProfile({ addedBy: { toString: () => '507f1f77bcf86cd799439015' } });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);
            User.findByIdAndUpdate = jest.fn().mockResolvedValue(true);

            const result = await accessibilityService.updateAccessibilityInfo(
                '507f1f77bcf86cd799439012',
                { elevators: [{ location: 'Main' }] },
                { _id: '507f1f77bcf86cd799439015', role: 'user' }
            );

            expect(profile.elevators).toEqual([{ location: 'Main' }]);
            expect(profile.calculateAccessibilityScore).toHaveBeenCalled();
            expect(profile.save).toHaveBeenCalled();
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith('507f1f77bcf86cd799439015', expect.objectContaining({ $inc: { 'stats.points': 50 } }));
            expect(result).toEqual(profile);
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('verifyProfile', () => {
        it('throws 404 when profile is not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(null);
            await expect(accessibilityService.verifyProfile('bad', 'user1')).rejects.toMatchObject({ statusCode: 404 });
        });

        it('throws 400 when creator tries to self-verify', async () => {
            const profile = makeProfile({ addedBy: { toString: () => 'same_user' } });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);
            await expect(accessibilityService.verifyProfile('prof_abc', 'same_user'))
                .rejects.toMatchObject({ message: 'You cannot verify a profile you created' });
        });

        it('throws 400 on duplicate verification attempt', async () => {
            const profile = makeProfile({
                verification: { level: 'unverified', communityVerificationCount: 1, verifiedBy: [{ userId: { toString: () => 'existing_verifier' } }] },
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);
            await expect(accessibilityService.verifyProfile('prof_abc', 'existing_verifier'))
                .rejects.toMatchObject({ message: 'You have already verified this profile' });
        });

        it('returns an updated count and isNowCommunityVerified:false before threshold', async () => {
            const profile = makeProfile({
                verification: { level: 'unverified', communityVerificationCount: 2, verifiedBy: [] },
            });
            profile.addCommunityVerification = jest.fn().mockImplementation(() => {
                profile.verification.communityVerificationCount = 3;
                return Promise.resolve(true);
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            const result = await accessibilityService.verifyProfile('prof_abc', 'new_verifier');

            expect(result.communityVerificationCount).toBe(3);
            expect(result.isNowCommunityVerified).toBe(false);
        });

        it('awards 20 pts and sets isNowCommunityVerified:true when 5th vote arrives', async () => {
            const profile = makeProfile({
                verification: { level: 'unverified', communityVerificationCount: 4, verifiedBy: [{ userId: '507f1f77bcf86cd799439011' }, { userId: '507f1f77bcf86cd799439012' }, { userId: '507f1f77bcf86cd799439013' }, { userId: '507f1f77bcf86cd799439014' }] },
            });
            profile.addCommunityVerification = jest.fn().mockImplementation(() => {
                profile.verification.communityVerificationCount = 5;
                profile.verification.level = 'community_verified';
                return Promise.resolve(true);
            });
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(profile);

            const result = await accessibilityService.verifyProfile('prof_abc', 'fifth_verifier');

            expect(User.updateMany).toHaveBeenCalledWith(
                { _id: { $in: expect.any(Array) } },
                { $inc: { 'stats.points': 10 } }
            );
            expect(result.isNowCommunityVerified).toBe(true);
            expect(result.verificationLevel).toBe('community_verified');
            expect(result.message).toContain('20 points');
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('getVerificationStatus', () => {
        it('throws 404 when profile not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockReturnValue({
                select: jest.fn().mockReturnThis(),
                populate: jest.fn().mockResolvedValue(null),
            });
            await expect(accessibilityService.getVerificationStatus('bad')).rejects.toMatchObject({ statusCode: 404 });
        });

        it('returns full status with correct remainingForCommunityVerification', async () => {
            const profile = {
                locationName: 'Test Cafe',
                verification: {
                    level: 'community_verified',
                    communityVerificationCount: 5,
                    lastCommunityVerification: new Date(),
                    verifiedBy: [
                        { userId: { firstName: 'Alice', lastName: 'A' }, verifiedAt: new Date() },
                    ],
                },
            };
            AccessibilityProfile.findById = jest.fn().mockReturnValue({
                select: jest.fn().mockReturnThis(),
                populate: jest.fn().mockResolvedValue(profile),
            });

            const result = await accessibilityService.getVerificationStatus('prof_abc');

            expect(result.verificationLevel).toBe('community_verified');
            expect(result.remainingForCommunityVerification).toBe(0);
            expect(result.verifiedBy[0].name).toBe('Alice A');
        });

        it('returns Unknown User when userId is null', async () => {
            const profile = {
                locationName: 'Partial',
                verification: {
                    level: 'unverified', communityVerificationCount: 0,
                    lastCommunityVerification: null,
                    verifiedBy: [{ userId: null, verifiedAt: new Date() }],
                },
            };
            AccessibilityProfile.findById = jest.fn().mockReturnValue({
                select: jest.fn().mockReturnThis(),
                populate: jest.fn().mockResolvedValue(profile),
            });

            const result = await accessibilityService.getVerificationStatus('prof_abc');
            expect(result.verifiedBy[0].name).toBe('Unknown User');
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('claimBusiness', () => {
        it('throws 400 for an invalid ObjectId', async () => {
            await expect(accessibilityService.claimBusiness('not_valid', {}, 'user1'))
                .rejects.toMatchObject({ statusCode: 400, message: 'Invalid Profile ID format' });
        });

        it('throws 404 when profile not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(null);
            await expect(accessibilityService.claimBusiness('507f1f77bcf86cd799439011', {}, 'user1'))
                .rejects.toMatchObject({ statusCode: 404 });
        });

        it('throws 400 when location already claimed', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(makeProfile({ isClaimed: true }));
            await expect(accessibilityService.claimBusiness('507f1f77bcf86cd799439011', {}, 'user1'))
                .rejects.toMatchObject({ message: 'Location already claimed' });
        });

        it('throws 400 when a pending claim already exists', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(makeProfile());
            BusinessClaim.findOne = jest.fn().mockResolvedValue({ _id: 'claim1' });
            await expect(accessibilityService.claimBusiness('507f1f77bcf86cd799439011', {}, 'user1'))
                .rejects.toMatchObject({ message: 'Pending claim already exists' });
        });

        it('creates and returns a claim for a valid request', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(makeProfile());
            BusinessClaim.findOne = jest.fn().mockResolvedValue(null);
            BusinessClaim.create = jest.fn().mockResolvedValue({ _id: 'claim_new' });

            const result = await accessibilityService.claimBusiness('507f1f77bcf86cd799439011', { role: 'owner' }, 'user1');

            expect(BusinessClaim.create).toHaveBeenCalled();
            expect(result.claimId).toBe('claim_new');
            expect(result.status).toBe('pending_verification');
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('getPendingClaims', () => {
        it('throws 403 for non-admin role', async () => {
            await expect(accessibilityService.getPendingClaims('user')).rejects.toMatchObject({ statusCode: 403 });
        });

        it('returns pending claims for admin role', async () => {
            const mockClaims = [{ _id: 'c1', status: 'pending' }];
            const chain = {
                populate: jest.fn().mockReturnThis(),
            };
            // Second .populate() resolves to the array
            chain.populate
                .mockReturnValueOnce(chain)            // first .populate() → still chainable
                .mockResolvedValueOnce(mockClaims);    // second .populate() → resolves

            BusinessClaim.find = jest.fn().mockReturnValue(chain);

            const result = await accessibilityService.getPendingClaims('admin');
            expect(BusinessClaim.find).toHaveBeenCalledWith({ status: 'pending' });
            expect(result).toEqual(mockClaims);
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('reviewClaim', () => {
        it('throws 403 for non-admin', async () => {
            await expect(accessibilityService.reviewClaim('claimId', { status: 'approved' }, { role: 'user' }))
                .rejects.toMatchObject({ statusCode: 403 });
        });

        it('throws 400 for invalid status', async () => {
            await expect(accessibilityService.reviewClaim('claimId', { status: 'maybe' }, { role: 'admin', _id: 'a1' }))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('approves claim and marks profile as claimed', async () => {
            const mockClaim = { status: 'pending', profileId: 'prof1', claimedBy: 'u1', save: jest.fn().mockResolvedValue(true) };
            const mockProfile = makeProfile();
            BusinessClaim.findById = jest.fn().mockResolvedValue(mockClaim);
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(mockProfile);

            const result = await accessibilityService.reviewClaim(
                'claimId',
                { status: 'approved', reviewNotes: 'Looks good' },
                { role: 'admin', _id: 'admin1' }
            );

            expect(mockClaim.status).toBe('approved');
            expect(mockProfile.isClaimed).toBe(true);
            expect(mockProfile.claimedBy).toBe('u1');
            expect(mockProfile.save).toHaveBeenCalled();
            expect(mockClaim.save).toHaveBeenCalled();
            expect(result).toEqual(mockClaim);
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('getAllProfiles', () => {
        it('returns paginated profiles', async () => {
            const mockProfiles = [{ _id: '1', locationName: 'A' }, { _id: '2', locationName: 'B' }];

            const chain = {
                skip: jest.fn().mockReturnThis(),
                limit: jest.fn().mockReturnThis(),
                populate: jest.fn().mockReturnThis(),
                sort: jest.fn().mockResolvedValue(mockProfiles)
            };
            AccessibilityProfile.find = jest.fn().mockReturnValue(chain);
            AccessibilityProfile.countDocuments = jest.fn().mockResolvedValue(2);

            const result = await accessibilityService.getAllProfiles({ page: 1, limit: 10 });

            expect(AccessibilityProfile.find).toHaveBeenCalled();
            expect(chain.skip).toHaveBeenCalledWith(0);
            expect(chain.limit).toHaveBeenCalledWith(10);
            expect(result.count).toBe(2);
            expect(result.total).toBe(2);
            expect(result.data).toEqual(mockProfiles);
        });
    });

    // ──────────────────────────────────────────────────────────────
    describe('deleteProfile', () => {
        it('throws 404 if profile not found', async () => {
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(null);
            await expect(accessibilityService.deleteProfile('bad_id'))
                .rejects.toMatchObject({ statusCode: 404, message: 'Accessibility profile not found' });
        });

        it('deletes the profile when found', async () => {
            const mockProfile = { _id: 'good_id', locationName: 'To Be Deleted' };
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(mockProfile);
            AccessibilityProfile.findByIdAndDelete = jest.fn().mockResolvedValue(true);

            const result = await accessibilityService.deleteProfile('good_id');

            expect(AccessibilityProfile.findByIdAndDelete).toHaveBeenCalledWith('good_id');
            expect(result.message).toBe('Profile deleted successfully');
        });
    });

});
