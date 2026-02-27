import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');

const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const LocationReview = require('../../api/src/models/LocationReview.js');
const User = require('../../api/src/models/User.js');

import { jest } from '@jest/globals';

jest.setTimeout(30000);

describe('Review Flow API Integration Tests', () => {
    let authToken;
    let testUser;
    let targetProfile;

    const openStreetMapService = require('../../api/src/services/openStreetMap.service.js');

    beforeAll(async () => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });

        jest.spyOn(openStreetMapService, 'searchLocation').mockResolvedValue([]);
        jest.spyOn(openStreetMapService, 'getPlaceDetails').mockResolvedValue({ address: 'Mocked Street' });
        jest.spyOn(openStreetMapService, 'reverseGeocode').mockResolvedValue({ address: 'Mocked Street', osmId: 'mock-osm-999' });

        const dotenv = require('../../api/node_modules/dotenv');
        dotenv.config({ path: '../../api/.env' });

        process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret';
        process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';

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
    });

    beforeEach(async () => {
        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});
        await LocationReview.deleteMany({});

        testUser = await User.create({
            email: 'reviewer@example.com',
            password: 'Password123!',
            firstName: 'Review',
            lastName: 'Tester',
            role: 'user'
        });

        const { generateAccessToken } = require('../../api/src/config/token.js');
        authToken = generateAccessToken(testUser);

        // Pre-create the root accessibility profile constraint required for adding reviews
        targetProfile = await AccessibilityProfile.create({
            locationName: 'Test Review Cafe',
            category: 'cafe',
            osmId: 'mock-osm-999',
            coordinates: {
                type: 'Point',
                coordinates: [79.9729, 6.9147]
            },
            addedBy: testUser._id
        });
    });

    afterAll(async () => {
        console.error.mockRestore();
        console.log.mockRestore();

        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});
        await LocationReview.deleteMany({});
        await mongoose.connection.close();
    });

    let reviewIdToUpdate;

    test('1. [POST] /api/v1/reviews - Should create a new review for an existing profile', async () => {
        const response = await request(app)
            .post('/api/v1/reviews')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
                locationId: 'mock-osm-999', // Matches the profile osmId
                overallRating: 4,
                categoryRatings: {
                    wheelchair: 5,
                    visual: 3
                },
                review: {
                    title: 'Great Place',
                    text: 'Very accessible ramp.'
                }
            });

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.osmId).toBe('mock-osm-999');
        expect(response.body.data.userReviews).toHaveLength(1);
        expect(response.body.data.userReviews[0].overallRating).toBe(4);

        // Save review ID for sequential test usage
        reviewIdToUpdate = response.body.data.userReviews[0]._id;
    });

    test('2. [POST] /api/v1/reviews - Should reject review if target Location is completely unknown', async () => {
        const response = await request(app)
            .post('/api/v1/reviews')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
                locationId: 'ghost-osm-location',
                overallRating: 5
            });

        expect(response.status).toBe(404);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('Accessibility Profile');
    });

    test('3. [GET] /api/v1/reviews/location/:id - Should fetch the review array cleanly', async () => {
        // Pre-insert via API
        await request(app)
            .post('/api/v1/reviews')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
                locationId: 'mock-osm-999',
                overallRating: 2,
                review: { title: 'Terrible' }
            });

        const response = await request(app).get('/api/v1/reviews/location/mock-osm-999');

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.userReviews).toHaveLength(1);
        expect(response.body.data.userReviews[0].review.title).toBe('Terrible');
        expect(response.body.data.userReviews[0].userId.firstName).toBeDefined(); // Populated!

        // Save for the PUT step
        reviewIdToUpdate = response.body.data.userReviews[0]._id;
    });

    test('4. [PUT] /api/v1/reviews/:id - Should update the specific review subdocument natively', async () => {
        // Pre-insert Review manually into DB wrapper
        const testReviewWrapper = await LocationReview.create({
            osmId: 'mock-osm-999',
            locationName: 'Test Cafe',
            category: 'cafe',
            address: 'Unknown',
            coordinates: { type: 'Point', coordinates: [0, 0] },
            addedBy: testUser._id,
            userReviews: [{
                userId: testUser._id,
                overallRating: 1,
                review: { title: 'Old Title' }
            }]
        });

        const activeReviewId = testReviewWrapper.userReviews[0]._id;

        const response = await request(app)
            .put(`/api/v1/reviews/${activeReviewId}`)
            .set('Authorization', `Bearer ${authToken}`)
            .send({
                overallRating: 5,
                review: { title: 'New Improved Title' }
            });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);

        const checkDB = await LocationReview.findById(testReviewWrapper._id);
        expect(checkDB.userReviews[0].overallRating).toBe(5);
        expect(checkDB.userReviews[0].review.title).toBe('New Improved Title');
        // Averages should sync
        expect(checkDB.ratings.overall.average).toBe(5);
    });

    test('5. [DELETE] /api/v1/reviews/:id - Should delete the specific review and reset averages', async () => {
        // Pre-insert Review
        const testReviewWrapper = await LocationReview.create({
            osmId: 'mock-osm-999',
            locationName: 'Test Cafe Delete',
            category: 'cafe',
            address: 'Unknown',
            coordinates: { type: 'Point', coordinates: [0, 0] },
            addedBy: testUser._id,
            userReviews: [{
                userId: testUser._id,
                overallRating: 3
            }]
        });

        const activeReviewId = testReviewWrapper.userReviews[0]._id;

        const response = await request(app)
            .delete(`/api/v1/reviews/${activeReviewId}`)
            .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);

        const checkDB = await LocationReview.findById(testReviewWrapper._id);
        expect(checkDB.userReviews).toHaveLength(0);
        expect(checkDB.ratings.overall.count).toBe(0);
    });
});
