import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const accessibilityController = require('../../api/src/controllers/accessibility.controller.js');
const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const BusinessClaim = require('../../api/src/models/BusinessClaim.js');
const User = require('../../api/src/models/User.js');
const openStreetMapService = require('../../api/src/services/openStreetMap.service.js');

// Utility to mock Mongoose query chaining (like .populate)
const mockMongooseQuery = (resolvedValue) => ({
    populate: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(resolvedValue),
    then: function (resolve) { resolve(resolvedValue); }
});

describe('Accessibility Controller Unit Tests', () => {
    let req, res;

    beforeAll(() => {
        // Suppress intentional console logs and errors that confuse CI parsers
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });
    });

    afterAll(() => {
        console.error.mockRestore();
        console.log.mockRestore();
    });

    beforeEach(() => {
        req = {
            body: {},
            query: {},
            params: {},
            user: { _id: 'user_123', role: 'user' }
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };

        // Clear all mock implementations before each test
        jest.clearAllMocks();
    });

    describe('searchOSMLocations', () => {
        it('should return 400 if search query is missing or < 3 chars', async () => {
            req.query = { q: 'ab' };
            await accessibilityController.searchOSMLocations(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                error: 'Search query must be at least 3 characters'
            }));
        });

        it('should return 200 with search results', async () => {
            req.query = { q: 'park' };
            const mockOsmResults = [{ osmId: 'osm1', name: 'Central Park' }];
            openStreetMapService.searchLocation = jest.fn().mockResolvedValue(mockOsmResults);
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue(null);

            await accessibilityController.searchOSMLocations(req, res);

            expect(openStreetMapService.searchLocation).toHaveBeenCalledWith('park, Sri Lanka');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: true,
                data: expect.objectContaining({ count: 1 })
            }));
        });

        it('should set hasAccessibilityProfile to true if profile exists', async () => {
            req.query = { q: 'cafe' };
            const mockOsmResults = [{ osmId: 'osm1', name: 'Cool Cafe' }];
            openStreetMapService.searchLocation = jest.fn().mockResolvedValue(mockOsmResults);

            // Mock existing profile found
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue({ _id: 'prof1', osmId: 'osm1' });

            await accessibilityController.searchOSMLocations(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            const responseData = res.json.mock.calls[0][0].data;
            expect(responseData.results[0].hasAccessibilityProfile).toBe(true);
            expect(responseData.results[0].accessibilityProfileId).toBe('prof1');
        });

        it('should return 500 on internal service error', async () => {
            req.query = { q: 'hospital' };
            openStreetMapService.searchLocation = jest.fn().mockRejectedValue(new Error('Network Error'));

            await accessibilityController.searchOSMLocations(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Error searching locations'
            }));
        });
    });

    describe('createAccessibilityProfile', () => {
        it('should return 409 if profile exists by osmId', async () => {
            req.body = { osmId: 'osm1', locationName: 'Existing Place' };
            openStreetMapService.getPlaceDetails = jest.fn().mockResolvedValue({ address: '123 Street' });
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue({ _id: 'ex1' });

            await accessibilityController.createAccessibilityProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(409);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Accessibility profile already exists for this location'
            }));
        });

        it('should retrieve coordinates by reverse geocoding if only coordinates provided', async () => {
            req.body = { coordinates: { latitude: 6.9, longitude: 79.9 }, locationName: 'New Place' };
            openStreetMapService.reverseGeocode = jest.fn().mockResolvedValue({ address: 'City', osmId: 'osm2' });
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue(null);

            const mockNewProfile = {
                calculateAccessibilityScore: jest.fn(),
                save: jest.fn().mockResolvedValue(true)
            };
            AccessibilityProfile.create = jest.fn().mockResolvedValue(mockNewProfile);
            User.findByIdAndUpdate = jest.fn().mockResolvedValue(true);

            await accessibilityController.createAccessibilityProfile(req, res);

            expect(openStreetMapService.reverseGeocode).toHaveBeenCalledWith(6.9, 79.9);
            expect(AccessibilityProfile.create).toHaveBeenCalled();
            expect(User.findByIdAndUpdate).toHaveBeenCalledWith('user_123', expect.any(Object));
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });

        it('should handle MongoDB duplicate key error and format to 409 conflict', async () => {
            req.body = {
                address: 'Manual Address',
                locationName: 'Conflict Place',
                coordinates: { latitude: 6.9, longitude: 79.9 }
            };
            AccessibilityProfile.findOne = jest.fn().mockResolvedValue(null);

            const err = new Error('Duplicate');
            err.code = 11000;
            AccessibilityProfile.create = jest.fn().mockRejectedValue(err);

            await accessibilityController.createAccessibilityProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(409);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                error: 'A profile with this OSM ID already exists'
            }));
        });
    });

    describe('getAccessibilityProfile', () => {
        it('should return 404 if not found', async () => {
            req.params.id = 'invalid_id';
            AccessibilityProfile.findById = jest.fn().mockReturnValue(mockMongooseQuery(null));

            await accessibilityController.getAccessibilityProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
        });

        it('should return 200 with profile data if found', async () => {
            req.params.id = 'valid_id';
            const mockProfile = { _id: 'valid_id', locationName: 'Test Location' };
            AccessibilityProfile.findById = jest.fn().mockReturnValue(mockMongooseQuery(mockProfile));

            await accessibilityController.getAccessibilityProfile(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: true,
                data: mockProfile
            }));
        });
    });

    describe('updateAccessibilityInfo', () => {
        it('should return 404 if profile trying to update does not exist', async () => {
            req.params.id = 'unknown';
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(null);

            await accessibilityController.updateAccessibilityInfo(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
        });

        it('should return 403 if user lacks permission', async () => {
            req.params.id = 'valid';
            req.user = { _id: 'hacker_1', role: 'guest' };
            const mockProfile = { addedBy: 'owner_2' };

            AccessibilityProfile.findById = jest.fn().mockResolvedValue(mockProfile);

            await accessibilityController.updateAccessibilityInfo(req, res);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                error: 'You do not have permission to edit this profile'
            }));
        });

        it('should update specific fields if user is authorized', async () => {
            req.params.id = 'valid';
            req.user = { _id: 'owner', role: 'user' };
            req.body = {
                elevators: [{ location: 'Main' }],
                ramps: [{ location: 'Side' }]
            };

            const mockProfile = {
                addedBy: { toString: () => 'owner' }, // satisfies canEdit
                entrances: [],
                calculateAccessibilityScore: jest.fn(),
                save: jest.fn().mockResolvedValue(true)
            };
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(mockProfile);
            User.findByIdAndUpdate = jest.fn().mockResolvedValue(true);

            await accessibilityController.updateAccessibilityInfo(req, res);

            expect(mockProfile.elevators).toEqual([{ location: 'Main' }]);
            expect(mockProfile.ramps).toEqual([{ location: 'Side' }]);
            expect(mockProfile.calculateAccessibilityScore).toHaveBeenCalled();
            expect(mockProfile.save).toHaveBeenCalled();
            expect(User.findByIdAndUpdate).toHaveBeenCalled(); // giving points
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
        });
    });

    // --- BUSINESS CLAIM TESTS --- //

    describe('claimBusiness', () => {
        it('should return 400 if ID is not a valid ObjectId', async () => {
            req.params.id = 'not_a_valid_id';
            await accessibilityController.claimBusiness(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                message: 'Invalid Profile ID format'
            }));
        });

        it('should return 404 if profile not found', async () => {
            req.params.id = '507f1f77bcf86cd799439011'; // valid format
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(null);

            await accessibilityController.claimBusiness(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Profile not found' }));
        });

        it('should return 400 if profile is already claimed', async () => {
            req.params.id = '507f1f77bcf86cd799439011';
            AccessibilityProfile.findById = jest.fn().mockResolvedValue({ isClaimed: true });

            await accessibilityController.claimBusiness(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Location already claimed' }));
        });

        it('should claim business and return 201 when valid', async () => {
            req.params.id = '507f1f77bcf86cd799439011';
            req.body = { role: 'owner', documents: [] };

            AccessibilityProfile.findById = jest.fn().mockResolvedValue({ isClaimed: false });
            BusinessClaim.findOne = jest.fn().mockResolvedValue(null);

            BusinessClaim.create = jest.fn().mockResolvedValue({ _id: 'claim_1' });

            await accessibilityController.claimBusiness(req, res);

            expect(BusinessClaim.create).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: true,
                claimId: 'claim_1'
            }));
        });
    });

    describe('getBusinessDashboard', () => {
        it('should compute totals and return dashboard data', async () => {
            const mockBusinesses = [
                { totalReviews: 5 },
                { totalReviews: 2 }
            ];
            AccessibilityProfile.find = jest.fn().mockResolvedValue(mockBusinesses);

            await accessibilityController.getBusinessDashboard(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: true,
                data: expect.objectContaining({
                    totalLocations: 2,
                    totalReviews: 7
                })
            }));
        });
    });

    describe('getMyBusinesses', () => {
        it('should return user businesses', async () => {
            const mockBusinesses = [{ _id: 'biz1' }];
            AccessibilityProfile.find = jest.fn().mockReturnValue(mockMongooseQuery(mockBusinesses));

            await accessibilityController.getMyBusinesses(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: true,
                count: 1,
                data: mockBusinesses
            }));
        });
    });

    // --- ADMIN CLAIMS TESTS --- //

    describe('getPendingClaims', () => {
        it('should reject non-admin users with 403', async () => {
            req.user = { role: 'user' };
            await accessibilityController.getPendingClaims(req, res);
            expect(res.status).toHaveBeenCalledWith(403);
        });

        it('should return pending claims for admin users', async () => {
            req.user = { role: 'admin' };
            const mockClaims = [{ _id: 'claim_1' }];

            const populate2 = jest.fn().mockResolvedValue(mockClaims);
            const populate1 = jest.fn().mockReturnValue({ populate: populate2 });
            BusinessClaim.find = jest.fn().mockReturnValue({ populate: populate1 });

            await accessibilityController.getPendingClaims(req, res);

            expect(BusinessClaim.find).toHaveBeenCalledWith({ status: 'pending' });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ count: 1 }));
        });
    });

    describe('reviewClaim', () => {
        it('should reject non-admin users with 403', async () => {
            req.user = { role: 'user' };
            await accessibilityController.reviewClaim(req, res);
            expect(res.status).toHaveBeenCalledWith(403);
        });

        it('should approve claim and update profile', async () => {
            req.user = { role: 'admin', _id: 'admin_id' };
            req.params.claimId = 'claim_123';
            req.body = { status: 'approved' };

            const mockClaim = {
                status: 'pending',
                profileId: 'prof_1',
                claimedBy: 'user_1',
                save: jest.fn().mockResolvedValue(true)
            };
            const mockProfile = {
                isClaimed: false,
                claimedBy: null,
                save: jest.fn().mockResolvedValue(true)
            };

            BusinessClaim.findById = jest.fn().mockResolvedValue(mockClaim);
            AccessibilityProfile.findById = jest.fn().mockResolvedValue(mockProfile);

            await accessibilityController.reviewClaim(req, res);

            expect(mockClaim.status).toBe('approved');
            expect(mockProfile.isClaimed).toBe(true);
            expect(mockProfile.claimedBy).toBe('user_1');
            expect(mockProfile.save).toHaveBeenCalled();
            expect(mockClaim.save).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
        });
    });

});
