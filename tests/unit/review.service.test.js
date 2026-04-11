import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const mongoose = require('mongoose');
const LocationReview = require('../../api/src/models/LocationReview.js');
const fileUpload = require('../../api/src/config/gridfs.js');
const gamification = require('../../api/src/utils/gamification.js');

// MOCK BEFORE REQUIRING SERVICE
jest.spyOn(fileUpload, 'uploadFile').mockResolvedValue({ fileId: 'mock456' });

const ReviewService = require('../../api/src/services/review.service.js');

describe('Review Service Unit Tests', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(gamification, 'awardPoints').mockResolvedValue(5);
        // Mock mongoose connection state
        Object.defineProperty(mongoose.connection, 'readyState', {
            get: jest.fn(() => 1),
            configurable: true
        });
    });

    afterEach(() => {
        if (gamification.awardPoints.mockRestore) {
            gamification.awardPoints.mockRestore();
        }
    });

    describe('toggleHelpful', () => {
        it('should throw 404 if review not found', async () => {
            LocationReview.findOne = jest.fn().mockResolvedValue(null);
            const validId = new mongoose.Types.ObjectId().toString();

            await expect(ReviewService.toggleHelpful(validId))
                .rejects.toMatchObject({ statusCode: 404, message: 'Review not found' });
        });

        it('should increment helpfulVotes and return new count', async () => {
            const validId = new mongoose.Types.ObjectId().toString();
            const mockLocation = {
                userReviews: {
                    id: jest.fn().mockReturnValue({ _id: validId, helpfulVotes: 5 }),
                },
                save: jest.fn().mockResolvedValue(true)
            };
            LocationReview.findOne = jest.fn().mockResolvedValue(mockLocation);

            const result = await ReviewService.toggleHelpful(validId);

            expect(result.helpfulVotes).toBe(6);
            expect(mockLocation.save).toHaveBeenCalled();
        });
    });

    describe('uploadReviewPhoto', () => {
        it('should throw 404 if review not found', async () => {
            LocationReview.findOne = jest.fn().mockResolvedValue(null);
            const validId = new mongoose.Types.ObjectId().toString();

            await expect(ReviewService.uploadReviewPhoto(validId, 'user123', {}))
                .rejects.toMatchObject({ statusCode: 404, message: 'Review not found' });
        });

        it('should throw 403 if user is not the author', async () => {
            const mockReview = { userId: new mongoose.Types.ObjectId() };
            const validId = new mongoose.Types.ObjectId().toString();
            const mockLocation = {
                userReviews: {
                    id: jest.fn().mockReturnValue(mockReview),
                }
            };
            LocationReview.findOne = jest.fn().mockResolvedValue(mockLocation);

            await expect(ReviewService.uploadReviewPhoto(validId, new mongoose.Types.ObjectId(), {}))
                .rejects.toMatchObject({ statusCode: 403, message: 'You are not authorized to add photos to this review' });
        });

        it('should upload file and add photo URL to review', async () => {
            const userId = new mongoose.Types.ObjectId();
            const mockReview = {
                userId: userId,
                review: { photos: [] }
            };
            const mockLocation = {
                userReviews: {
                    id: jest.fn().mockReturnValue(mockReview),
                },
                save: jest.fn().mockResolvedValue(true)
            };
            LocationReview.findOne = jest.fn().mockResolvedValue(mockLocation);

            // Should now use the mock because we spied on it before requiring the service
            fileUpload.uploadFile.mockResolvedValue({ fileId: 'file456' });

            const mockFile = {
                mimetype: 'image/jpeg',
                buffer: Buffer.from('test')
            };

            const result = await ReviewService.uploadReviewPhoto(new mongoose.Types.ObjectId().toString(), userId, mockFile);

            expect(fileUpload.uploadFile).toHaveBeenCalled();
            expect(mockReview.review.photos).toContain('/api/v1/locations/photos/file456');
            expect(mockLocation.save).toHaveBeenCalled();
        });
    });
});
