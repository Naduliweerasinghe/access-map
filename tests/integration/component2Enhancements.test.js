import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');
const { jest } = require('@jest/globals');

const LocationReview = require('../../api/src/models/LocationReview.js');
const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const User = require('../../api/src/models/User.js');
const { generateAccessToken } = require('../../api/src/config/token.js');

jest.setTimeout(30000);

describe('Component 2 Enhancements Integration Tests', () => {
    let authToken;
    let testUser;
    let testLocation;

    beforeAll(async () => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });

        const dotenv = require('../../api/node_modules/dotenv');
        dotenv.config({ path: '../../api/.env' });

        let uri = process.env.TEST_MONGO_URI;
        if (!uri && process.env.MONGO_URI) {
            const baseUri = process.env.MONGO_URI;
            const parts = baseUri.split('/');
            const lastPart = parts[parts.length - 1];
            if (lastPart.includes('?')) {
                const subParts = lastPart.split('?');
                subParts[0] = subParts[0] + '-test';
                parts[parts.length - 1] = subParts.join('?');
            } else {
                parts[parts.length - 1] = lastPart + '-test';
            }
            uri = parts.join('/');
        }
        if (!uri) {
            uri = 'mongodb://127.0.0.1:27017/access-map-test';
        }

        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(uri);
        }

        // Ensure indexes are created, especially 2dsphere for geo-queries
        await LocationReview.ensureIndexes();
    });

    afterAll(async () => {
        await mongoose.connection.close();
    });

    beforeEach(async () => {
        await User.deleteMany({});
        await LocationReview.deleteMany({});
        await AccessibilityProfile.deleteMany({});

        testUser = await User.create({
            email: 'enhancer@example.com',
            password: 'Password123!',
            firstName: 'Enhance',
            lastName: 'Tester',
            role: 'user'
        });

        authToken = generateAccessToken(testUser);

        testLocation = await LocationReview.create({
            locationName: 'Existing Cafe',
            category: 'cafe',
            address: '123 Test St',
            coordinates: { type: 'Point', coordinates: [0, 0] },
            addedBy: testUser._id
        });
    });

    describe('POST /api/v1/locations/quick-add', () => {
        it('should quick add a new location', async () => {
            const res = await request(app)
                .post('/api/v1/locations/quick-add')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                    locationName: 'Quick Cafe',
                    category: 'cafe',
                    address: '456 Quick Rd',
                    coordinates: { lat: 1, lng: 1 }
                });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.locationName).toBe('Quick Cafe');

            const saved = await LocationReview.findOne({ locationName: 'Quick Cafe' });
            expect(saved).toBeTruthy();
        });

        // Redundant duplicate test removed to avoid contradiction.
        // Uniqueness is tested thoroughly in the dedicated duplicate test case.
    });

    describe('Photo Upload Flow', () => {
        it('should upload a photo for a location', async () => {
            const res = await request(app)
                .post(`/api/v1/locations/${testLocation._id}/photos`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('photo', Buffer.from('fake-image-data'), 'test.jpg');

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.photos.length).toBe(1);
            expect(res.body.data.photos[0].url).toContain('/api/v1/locations/photos/');

            const fileId = res.body.data.photos[0].url.split('/').pop();

            // Verify we can "get" it (stream it back)
            const getRes = await request(app).get(`/api/v1/locations/photos/${fileId}`);
            expect(getRes.status).toBe(200);
            expect(getRes.header['content-type']).toBe('image/jpeg');
        });
    });

    describe('PATCH /api/v1/reviews/:id/helpful', () => {
        it('should toggle helpful vote', async () => {
            // Add a review first
            testLocation.userReviews.push({
                userId: testUser._id,
                overallRating: 5,
                review: { text: 'Great place!' }
            });
            await testLocation.save();

            const reviewId = testLocation.userReviews[0]._id;

            const res = await request(app)
                .patch(`/api/v1/reviews/${reviewId}/helpful`)
                .set('Authorization', `Bearer ${authToken}`);

            expect(res.status).toBe(200);
            expect(res.body.data.helpfulVotes).toBe(1);

            const updated = await LocationReview.findById(testLocation._id);
            expect(updated.userReviews[0].helpfulVotes).toBe(1);
        });

        it('should upload a photo specific to a review', async () => {
            // Add a review first
            testLocation.userReviews.push({
                userId: testUser._id,
                overallRating: 5,
                review: { text: 'Photo review' }
            });
            await testLocation.save();

            const reviewId = testLocation.userReviews[0]._id;

            const res = await request(app)
                .post(`/api/v1/reviews/${reviewId}/photos`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('photo', Buffer.from('fake-review-image'), 'review.jpg');

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.review.photos.length).toBe(1);
            expect(res.body.data.review.photos[0]).toContain('/api/v1/locations/photos/');

            const updated = await LocationReview.findById(testLocation._id);
            expect(updated.userReviews[0].review.photos.length).toBe(1);
        });

        it('should fail to upload review photo if not authorized', async () => {
            // Add a review by ANOTHER user
            const otherUserId = new mongoose.Types.ObjectId();
            testLocation.userReviews.push({
                userId: otherUserId,
                overallRating: 3,
                review: { text: 'Not my review' }
            });
            await testLocation.save();
            const otherReviewId = testLocation.userReviews[testLocation.userReviews.length - 1]._id;

            const res = await request(app)
                .post(`/api/v1/reviews/${otherReviewId}/photos`)
                .set('Authorization', `Bearer ${authToken}`)
                .attach('photo', Buffer.from('fake'), 'test.jpg');

            expect(res.status).toBe(403);
            expect(res.body.message).toContain('authorized');
        });

        it('should fail to toggle helpful if unauthenticated', async () => {
            // Add a review first
            testLocation.userReviews.push({
                userId: testUser._id,
                overallRating: 5,
                review: { text: 'Helpful review' }
            });
            await testLocation.save();

            const reviewId = testLocation.userReviews[0]._id;
            const res = await request(app)
                .patch(`/api/v1/reviews/${reviewId}/helpful`);

            expect(res.status).toBe(401);
        });

        it('should fail to quick-add if location already exists', async () => {
            // First, add it once
            await request(app)
                .post('/api/v1/locations/quick-add')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                    locationName: 'Already There',
                    category: 'Test',
                    coordinates: { lat: 10, lng: 10 }
                });

            // Then try to add it again
            const res = await request(app)
                .post('/api/v1/locations/quick-add')
                .set('Authorization', `Bearer ${authToken}`)
                .send({
                    locationName: 'Already There',
                    category: 'Test',
                    coordinates: { lat: 10, lng: 10 }
                });

            expect(res.status).toBe(400);
            expect(res.body.message).toContain('exists');
        });
    });
});
