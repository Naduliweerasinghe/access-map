import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const mongoose = require('mongoose');
const locationController = require('../../api/src/controllers/location.controller.js');
const LocationReview = require('../../api/src/models/LocationReview.js');

describe('Location Controller Unit Tests', () => {
    let req;
    let res;

    let next;

    beforeEach(() => {
        req = {
            query: {},
            params: {}
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
            set: jest.fn()
        };
        next = jest.fn();
        jest.clearAllMocks();
        jest.spyOn(console, 'error').mockImplementation(() => { });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('searchLocations', () => {
        it('should return 200 with generic search results', async () => {
            req.query = { q: 'Cafe' };
            const mockData = [{ locationName: 'Test Cafe' }];

            // Mock the chainable Mongoose find query
            const limitMock = jest.fn().mockResolvedValue(mockData);
            const sortMock = jest.fn().mockReturnValue({ limit: limitMock });

            LocationReview.find = jest.fn().mockReturnValue({ sort: sortMock });

            await locationController.searchLocations(req, res, next);

            expect(LocationReview.find).toHaveBeenCalledWith({ locationName: /Cafe/i });
            expect(sortMock).toHaveBeenCalledWith({ createdAt: -1 });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                count: 1,
                data: mockData
            });
        });

        it('should return all results when all=true', async () => {
            req.query = { all: 'true' };
            const mockData = [{ locationName: 'A' }, { locationName: 'B' }];

            const sortMock = jest.fn().mockResolvedValue(mockData);
            LocationReview.find = jest.fn().mockReturnValue({ sort: sortMock });

            await locationController.searchLocations(req, res, next);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                count: 2,
                data: mockData
            });
        });

        it('should handle 500 DB errors', async () => {
            const error = new Error('DB Down');
            LocationReview.find = jest.fn().mockImplementation(() => { throw error });

            await locationController.searchLocations(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });
    });

    describe('getNearbyLocations', () => {
        it('should return 400 if lat or lng is missing', async () => {
            req.query = { lat: '12.34' }; // missing lng
            await locationController.getNearbyLocations(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Latitude and Longitude are required for nearby search'
            }));
        });

        it('should return 200 and search with geo-spatial query', async () => {
            req.query = { lat: '40.7128', lng: '-74.0060', radius: '2000' };
            const mockData = [{ locationName: 'Nearby Spot' }];

            LocationReview.find = jest.fn().mockResolvedValue(mockData);

            await locationController.getNearbyLocations(req, res, next);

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

            LocationReview.find = jest.fn().mockResolvedValue(mockData);

            await locationController.getLocationsByCategory(req, res, next);

            expect(LocationReview.find).toHaveBeenCalledWith({
                category: /^Restaurant$/i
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

            LocationReview.findOne = jest.fn().mockResolvedValue(mockData);

            await locationController.getLocationById(req, res, next);

            expect(LocationReview.findOne).toHaveBeenCalledWith({
                $or: [
                    { _id: validId },
                    { osmId: validId }
                ]
            });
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

            LocationReview.findOne = jest.fn().mockResolvedValue(mockData);

            await locationController.getLocationById(req, res, next);

            expect(LocationReview.findOne).toHaveBeenCalledWith({
                $or: [
                    { osmId: stringId }
                ]
            });
            expect(res.status).toHaveBeenCalledWith(200);
        });

        it('should return 404 if no location found', async () => {
            req.params = { id: 'missing' };
            LocationReview.findOne = jest.fn().mockResolvedValue(null);

            await locationController.getLocationById(req, res, next);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                message: 'Location not found in database'
            });
        });
    });
});
