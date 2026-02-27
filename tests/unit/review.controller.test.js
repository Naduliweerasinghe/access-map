import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const reviewController = require('../../api/src/controllers/review.controller.js');
const reviewService = require('../../api/src/services/review.service.js');

describe('Review Controller Unit Tests', () => {
    let req;
    let res;

    let next;

    beforeAll(() => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
    });

    afterAll(() => {
        console.error.mockRestore();
    });

    beforeEach(() => {
        req = {
            user: { _id: 'user123', id: 'user123' },
            body: {},
            params: {}
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        next = jest.fn();
        jest.clearAllMocks();
    });

    describe('createReview', () => {
        it('should return 201 on success', async () => {
            req.body = { locationId: 'osm1', overallRating: 5 };
            const mockLocation = { _id: 'loc1', totalReviews: 1 };
            reviewService.addReview = jest.fn().mockResolvedValue(mockLocation);

            await reviewController.createReview(req, res, next);

            expect(reviewService.addReview).toHaveBeenCalledWith('user123', req.body);
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Review added successfully',
                data: mockLocation
            });
        });

        it('should call next(error) if Accessibility Profile constraint is thrown', async () => {
            const error = new Error('Location has no Accessibility Profile yet. Please add it as an accessibility location first.');
            reviewService.addReview = jest.fn().mockRejectedValue(error);

            await reviewController.createReview(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });

        it('should call next(error) on generic error', async () => {
            const error = new Error('Database explosion');
            reviewService.addReview = jest.fn().mockRejectedValue(error);

            await reviewController.createReview(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });
    });

    describe('updateReview', () => {
        it('should return 200 on success', async () => {
            req.params.id = 'rev1';
            req.body = { overallRating: 4 };
            const mockLocation = { _id: 'loc1' };
            reviewService.updateReview = jest.fn().mockResolvedValue(mockLocation);

            await reviewController.updateReview(req, res, next);

            expect(reviewService.updateReview).toHaveBeenCalledWith('rev1', 'user123', req.body);
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Review updated successfully',
                data: mockLocation
            });
        });

        it('should call next(error) if review not found', async () => {
            req.params.id = 'rev1';
            const error = new Error('Review not found');
            reviewService.updateReview = jest.fn().mockRejectedValue(error);

            await reviewController.updateReview(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });

        it('should call next(error) if not authorized', async () => {
            req.params.id = 'rev1';
            const error = new Error('Not authorized to update this review');
            reviewService.updateReview = jest.fn().mockRejectedValue(error);

            await reviewController.updateReview(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });
    });

    describe('deleteReview', () => {
        it('should return 200 on success', async () => {
            req.params.id = 'rev1';
            const mockLocation = { _id: 'loc1' };
            reviewService.deleteReview = jest.fn().mockResolvedValue(mockLocation);

            await reviewController.deleteReview(req, res, next);

            expect(reviewService.deleteReview).toHaveBeenCalledWith('rev1', 'user123');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: mockLocation
            });
        });

        it('should call next(error) if not found', async () => {
            req.params.id = 'rev1';
            const error = new Error('Review not found');
            reviewService.deleteReview = jest.fn().mockRejectedValue(error);

            await reviewController.deleteReview(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });

        it('should call next(error) on server error', async () => {
            req.params.id = 'rev1';
            const error = new Error('DB connection failed');
            reviewService.deleteReview = jest.fn().mockRejectedValue(error);

            await reviewController.deleteReview(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });
    });

    describe('getLocationReviews', () => {
        it('should return 200 with review data', async () => {
            req.params.locationId = 'osm1';
            const mockLocation = { _id: 'loc1', userReviews: [] };
            reviewService.getLocationReviews = jest.fn().mockResolvedValue(mockLocation);

            await reviewController.getLocationReviews(req, res, next);

            expect(reviewService.getLocationReviews).toHaveBeenCalledWith('osm1');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: mockLocation
            });
        });

        it('should return 200 with message if no location wrapper found', async () => {
            req.params.locationId = 'osm1';
            reviewService.getLocationReviews = jest.fn().mockResolvedValue(null);

            await reviewController.getLocationReviews(req, res, next);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({ success: true, data: null, message: 'No reviews found for this location yet.' });
        });

        it('should call next(error) on server error', async () => {
            req.params.locationId = 'osm1';
            const error = new Error('Fail');
            reviewService.getLocationReviews = jest.fn().mockRejectedValue(error);

            await reviewController.getLocationReviews(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });
    });
});
