import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');

const LocationReview = require('../../api/src/models/LocationReview.js');
const User = require('../../api/src/models/User.js');

import { jest } from '@jest/globals';

jest.setTimeout(60000);

describe('Map Discovery Flow Integration Tests', () => {
    let testUser;

    beforeAll(async () => {
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });

        const dotenv = require('../../api/node_modules/dotenv');
        dotenv.config({ path: '../../api/.env' });

        // Prefer TEST_MONGO_URI, then adapt MONGO_URI from .env, fallback to localhost
        let uri = process.env.TEST_MONGO_URI;

        if (!uri) {
            const baseUri = process.env.MONGO_URI;
            if (baseUri) {
                // regex to swap db name before the '?' or at the end
                if (baseUri.includes('?')) {
                    uri = baseUri.replace(/\/[^/?]+\?/, '/access-map-test?');
                } else {
                    uri = baseUri.replace(/\/$/, '') + '/access-map-test';
                }
            } else {
                uri = 'mongodb://localhost:27017/access-map-test';
            }
        }

        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(uri);
        }

        // Ensure indexes are created, especially 2dsphere for geo-queries
        await LocationReview.ensureIndexes();
    });

    beforeEach(async () => {
        await User.deleteMany({});
        await LocationReview.deleteMany({});

        testUser = await User.create({
            email: 'discovery@example.com',
            password: 'Password123!',
            firstName: 'Discovery',
            lastName: 'Tester',
            role: 'user'
        });

        // Seed some locations
        await LocationReview.create([
            {
                locationName: 'Nearby Cafe',
                category: 'restaurant',
                address: '123 Nearby St',
                osmId: 'osm-near-1',
                coordinates: {
                    type: 'Point',
                    coordinates: [79.9730, 6.9148]
                },
                addedBy: testUser._id,
                ratings: { overall: { average: 4.5, count: 1 } }
            },
            {
                locationName: 'Far Away Park',
                category: 'park',
                address: '456 Far Rd',
                osmId: 'osm-far-1',
                coordinates: {
                    type: 'Point',
                    coordinates: [80.5000, 7.5000]
                },
                addedBy: testUser._id,
                ratings: { overall: { average: 4.2, count: 1 } }
            },
            {
                locationName: 'Category Match University',
                category: 'university',
                address: '789 Uni Ave',
                osmId: 'osm-uni-1',
                coordinates: {
                    type: 'Point',
                    coordinates: [79.9000, 6.9000]
                },
                addedBy: testUser._id,
                ratings: { overall: { average: 4.8, count: 1 } }
            }
        ]);
    });

    afterAll(async () => {
        console.error.mockRestore();
        console.log.mockRestore();

        await User.deleteMany({});
        await LocationReview.deleteMany({});
        await mongoose.connection.close();
    });

    describe('GET /api/v1/locations/nearby', () => {
        test('Should return nearby locations within radius', async () => {
            // Searching near 'Nearby Cafe' coord
            const response = await request(app)
                .get('/api/v1/locations/nearby')
                .query({ lat: 6.9147, lng: 79.9729, radius: 5000 });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.count).toBeGreaterThanOrEqual(1);
            expect(response.body.data[0].locationName).toBe('Nearby Cafe');
        });

        test('Should reject if coordinates missing', async () => {
            const response = await request(app)
                .get('/api/v1/locations/nearby')
                .query({ radius: 5000 });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });

    describe('GET /api/v1/locations/category/:cat', () => {
        test('Should return locations matching category', async () => {
            const response = await request(app)
                .get('/api/v1/locations/category/university');

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.count).toBe(1);
            expect(response.body.data[0].locationName).toBe('Category Match University');
        });

        test('Should be case-insensitive', async () => {
            const response = await request(app)
                .get('/api/v1/locations/category/UNIVERSITY');

            expect(response.status).toBe(200);
            expect(response.body.count).toBe(1);
        });
    });

    describe('GET /api/v1/locations/:id', () => {
        test('Should fetch location by MongoDB ObjectId', async () => {
            const location = await LocationReview.findOne({ locationName: 'Nearby Cafe' });
            const response = await request(app)
                .get(`/api/v1/locations/${location._id}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.locationName).toBe('Nearby Cafe');
        });

        test('Should fetch location by osmId', async () => {
            const response = await request(app)
                .get('/api/v1/locations/osm-uni-1');

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.locationName).toBe('Category Match University');
        });

        test('Should return 404 for unknown location', async () => {
            const response = await request(app)
                .get('/api/v1/locations/non-existent-id');

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });
    });
});
