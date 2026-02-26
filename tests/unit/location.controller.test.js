import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const mongoose = require('mongoose');
const locationController = require('../../api/src/controllers/location.controller.js');
const LocationReview = require('../../api/src/models/LocationReview.js');

describe('Location Controller Unit Tests', () => {
    let req;
    let res;

    beforeAll(() => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
    });

    afterAll(() => {
        console.error.mockRestore();
    });

    beforeEach(() => {
        req = {
            query: {},
            params: {}
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        jest.clearAllMocks();
    });

    describe('searchLocations', () => {
        it('should return 200 with generic search results', async () => {
            req.query = { q: 'Cafe' };
            const mockData = [{ locationName: 'Test Cafe' }];

            // Mock the chainable Mongoose find query
            const limitMock = jest.fn().mockReturnThis();
            const sortMock = jest.fn().mockReturnThis();
            const leanMock = jest.fn().mockResolvedValue(mockData);
            const selectMock = jest.fn().mockReturnValue({
                limit: limitMock,
                sort: sortMock,
                lean: leanMock
            });

            LocationReview.find = jest.fn().mockReturnValue({ select: selectMock });

            await locationController.searchLocations(req, res);

            expect(LocationReview.find).toHaveBeenCalledWith({ locationName: { $regex: 'Cafe', $options: 'i' } });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                count: 1,
                data: mockData
            });
        });

        it('should handle 500 DB errors', async () => {
            LocationReview.find = jest.fn().mockImplementation(() => { throw new Error('DB Down') });

            await locationController.searchLocations(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Server error while searching locations'
            }));
        });
    });

    describe('getNearbyLocations', () => {
        it('should return 400 if lat or lng is missing', async () => {
            req.query = { lat: '12.34' }; // missing lng
            await locationController.getNearbyLocations(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Please provide both lat and lng coordinates'
            }));
        });

        it('should return 200 and search with geo-spatial query', async () => {
            req.query = { lat: '40.7128', lng: '-74.0060', radius: '2000' };
            const mockData = [{ locationName: 'Nearby Spot' }];

            const leanMock = jest.fn().mockResolvedValue(mockData);
            const limitMock = jest.fn().mockReturnValue({ lean: leanMock });
            const selectMock = jest.fn().mockReturnValue({ limit: limitMock });

            LocationReview.find = jest.fn().mockReturnValue({ select: selectMock });

            await locationController.getNearbyLocations(req, res);

            expect(LocationReview.find).toHaveBeenCalledWith({
                coordinates: {
                    $near: {
                        $geometry: {
                            type: 'Point',
                            coordinates: [-74.0060, 40.7128]
                        },
                        $maxDistance: 2000
                    }
                }
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                count: 1,
                data: mockData
            });
        });
    });

    describe('getLocationsByCategory', () => {
        it('should return 200 and query via category regex', async () => {
            req.params = { cat: 'Restaurant' };
            const mockData = [{ category: 'restaurant' }];

            const leanMock = jest.fn().mockResolvedValue(mockData);
            const limitMock = jest.fn().mockReturnValue({ lean: leanMock });
            const sortMock = jest.fn().mockReturnValue({ limit: limitMock });
            const selectMock = jest.fn().mockReturnValue({ sort: sortMock });

            LocationReview.find = jest.fn().mockReturnValue({ select: selectMock });

            await locationController.getLocationsByCategory(req, res);

            expect(LocationReview.find).toHaveBeenCalledWith({
                category: { $regex: new RegExp('^Restaurant$', 'i') }
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                count: 1,
                data: mockData
            });
        });
    });

    describe('getLocationById', () => {
        it('should query by _id if valid MongoId', async () => {
            const validId = new mongoose.Types.ObjectId().toString();
            req.params = { id: validId };
            const mockData = { _id: validId };

            const leanMock = jest.fn().mockResolvedValue(mockData);
            const selectMock = jest.fn().mockReturnValue({ lean: leanMock });

            LocationReview.findOne = jest.fn().mockReturnValue({ select: selectMock });

            await locationController.getLocationById(req, res);

            expect(LocationReview.findOne).toHaveBeenCalledWith({ _id: validId });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: mockData
            });
        });

        it('should query by osmId if plain string given', async () => {
            const stringId = "osm-12345";
            req.params = { id: stringId };
            const mockData = { osmId: stringId };

            const leanMock = jest.fn().mockResolvedValue(mockData);
            const selectMock = jest.fn().mockReturnValue({ lean: leanMock });

            LocationReview.findOne = jest.fn().mockReturnValue({ select: selectMock });

            await locationController.getLocationById(req, res);

            expect(LocationReview.findOne).toHaveBeenCalledWith({ osmId: stringId });
            expect(res.status).toHaveBeenCalledWith(200);
        });

        it('should return 404 if no location found', async () => {
            req.params = { id: 'missing' };
            const leanMock = jest.fn().mockResolvedValue(null);
            const selectMock = jest.fn().mockReturnValue({ lean: leanMock });

            LocationReview.findOne = jest.fn().mockReturnValue({ select: selectMock });

            await locationController.getLocationById(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                message: 'Location not found'
            });
        });
    });
});
