import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const reviewController = require('../../api/src/controllers/review.controller.js');
const reviewService = require('../../api/src/services/review.service.js');

describe('Review Controller Unit Tests', () => {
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
            user: { _id: 'user123', id: 'user123' },
            body: {},
            params: {}
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        jest.clearAllMocks();
    });

    describe('createReview', () => {
        it('should return 201 on success', async () => {
            req.body = { locationId: 'osm1', overallRating: 5 };
            const mockLocation = { _id: 'loc1', totalReviews: 1 };
            reviewService.addReview = jest.fn().mockResolvedValue(mockLocation);

            await reviewController.createReview(req, res);

            expect(reviewService.addReview).toHaveBeenCalledWith('user123', req.body);
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Review added successfully',
                data: mockLocation
            });
        });

        it('should return 403 if Accessibility Profile constraint is thrown', async () => {
            reviewService.addReview = jest.fn().mockRejectedValue(new Error('Location has no Accessibility Profile yet. Please add it as an accessibility location first.'));

            await reviewController.createReview(req, res);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Review application failed'
            }));
        });

        it('should return 500 on generic error', async () => {
            reviewService.addReview = jest.fn().mockRejectedValue(new Error('Database explosion'));

            await reviewController.createReview(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: 'Error creating review'
            }));
        });
    });

    describe('updateReview', () => {
        it('should return 200 on success', async () => {
            req.params.id = 'rev1';
            req.body = { overallRating: 4 };
            const mockLocation = { _id: 'loc1' };
            reviewService.updateReview = jest.fn().mockResolvedValue(mockLocation);

            await reviewController.updateReview(req, res);

            expect(reviewService.updateReview).toHaveBeenCalledWith('rev1', 'user123', req.body);
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                message: 'Review updated successfully',
                data: mockLocation
            });
        });

        it('should return 404 if review not found', async () => {
            req.params.id = 'rev1';
            reviewService.updateReview = jest.fn().mockRejectedValue(new Error('Review not found'));

            await reviewController.updateReview(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Review not found' });
        });

        it('should return 403 if not authorized', async () => {
            req.params.id = 'rev1';
            reviewService.updateReview = jest.fn().mockRejectedValue(new Error('Not authorized to update this review'));

            await reviewController.updateReview(req, res);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Not authorized to update this review' });
        });
    });

    describe('deleteReview', () => {
        it('should return 200 on success', async () => {
            req.params.id = 'rev1';
            const mockLocation = { _id: 'loc1' };
            reviewService.deleteReview = jest.fn().mockResolvedValue(mockLocation);

            await reviewController.deleteReview(req, res);

            expect(reviewService.deleteReview).toHaveBeenCalledWith('rev1', 'user123');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: mockLocation
            });
        });

        it('should return 404 if not found', async () => {
            req.params.id = 'rev1';
            reviewService.deleteReview = jest.fn().mockRejectedValue(new Error('Review not found'));

            await reviewController.deleteReview(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
        });

        it('should return 500 on server error', async () => {
            req.params.id = 'rev1';
            reviewService.deleteReview = jest.fn().mockRejectedValue(new Error('DB connection failed'));

            await reviewController.deleteReview(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
        });
    });

    describe('getLocationReviews', () => {
        it('should return 200 with review data', async () => {
            req.params.locationId = 'osm1';
            const mockLocation = { _id: 'loc1', userReviews: [] };
            reviewService.getLocationReviews = jest.fn().mockResolvedValue(mockLocation);

            await reviewController.getLocationReviews(req, res);

            expect(reviewService.getLocationReviews).toHaveBeenCalledWith('osm1');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: mockLocation
            });
        });

        it('should return 404 if no location wrapper found', async () => {
            req.params.locationId = 'osm1';
            reviewService.getLocationReviews = jest.fn().mockResolvedValue(null);

            await reviewController.getLocationReviews(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ success: false, message: 'No reviews found for this location yet.' });
        });

        it('should return 500 on server error', async () => {
            req.params.locationId = 'osm1';
            reviewService.getLocationReviews = jest.fn().mockRejectedValue(new Error('Fail'));

            await reviewController.getLocationReviews(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
        });
    });
});
