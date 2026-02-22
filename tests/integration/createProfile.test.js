import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');
const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const User = require('../../api/src/models/User.js');


import { jest } from '@jest/globals';

jest.setTimeout(30000);

describe('POST /api/accessibility', () => {
    let authToken;
    let testUser;
    const openStreetMapService = require('../../api/src/services/openStreetMap.service.js');

    beforeAll(async () => {
        // Suppress expected intentional verbose console logging
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });

        // Mock OSM External Service entirely to prevent Network Errors in CI
        jest.spyOn(openStreetMapService, 'searchLocation').mockResolvedValue([]);
        jest.spyOn(openStreetMapService, 'getPlaceDetails').mockResolvedValue({ address: 'Mocked Address' });
        jest.spyOn(openStreetMapService, 'reverseGeocode').mockResolvedValue({ address: 'Mocked Address', osmId: 'mock-osm-123' });

        require('../../api/node_modules/dotenv').config({ path: '../../api/.env' });

        // Ensure JWT Secret exists strictly locally for tests in CI runner pipelines
        process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_for_ci_environment_only';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_for_ci_environment_only';
        process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
        process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

        const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/access-map-test';
        await mongoose.connect(uri);
    });

    beforeEach(async () => {
        // Clear collections
        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});

        // Create test user
        testUser = await User.create({
            email: 'test@example.com',
            password: 'Password123!',
            firstName: 'Test',
            lastName: 'User',
            role: 'user'
        });

        const { generateAccessToken } = require('../../api/src/config/token.js');
        authToken = generateAccessToken(testUser);
    });

    afterAll(async () => {
        console.error.mockRestore();
        console.log.mockRestore();

        // Clean up
        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});
        await mongoose.connection.close();
    });

    test('should create accessibility profile with valid data', async () => {
        const response = await request(app)
            .post('/api/v1/accessibility')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
                locationName: 'SLIIT Malabe Campus',
                category: 'university',
                coordinates: {
                    latitude: 6.9147,
                    longitude: 79.9729
                },
                address: {
                    street: 'New Kandy Road',
                    city: 'Malabe',
                    district: 'Colombo',
                    province: 'Western',
                    country: 'Sri Lanka'
                },
                entrances: [{
                    name: 'Main Entrance - Block A',
                    entranceType: 'main',
                    hasRamp: true,
                    doorWidth: 120,
                    hasAutomaticDoors: true
                }],
                parking: {
                    hasAccessibleSpots: true,
                    numberOfSpots: 5,
                    location: 'Near Block A entrance'
                }
            });

        if (response.status === 500) {
            console.log('500 Error body:', response.body);
        }
        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.locationName).toBe('SLIIT Malabe Campus');
        expect(response.body.data.entrances).toHaveLength(1);
        expect(response.body.data.scores.overallAccessibility).toBeGreaterThan(0);
    });

    test('should return 401 without authentication', async () => {
        const response = await request(app)
            .post('/api/v1/accessibility')
            .send({
                locationName: 'Test Location',
                category: 'cafe',
                coordinates: { latitude: 6.9, longitude: 79.9 }
            });

        expect(response.status).toBe(401);
    });

    test('should return 409 if profile already exists', async () => {
        // Create first profile
        await AccessibilityProfile.create({
            locationName: 'SLIIT Malabe Campus',
            category: 'university',
            osmId: 'mock-osm-123',
            coordinates: {
                type: 'Point',
                coordinates: [79.9729, 6.9147]
            },
            addedBy: testUser._id
        });

        // Try to create duplicate
        const response = await request(app)
            .post('/api/v1/accessibility')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
                locationName: 'SLIIT Malabe Campus',
                category: 'university',
                coordinates: {
                    latitude: 6.9147,
                    longitude: 79.9729
                }
            });

        expect(response.status).toBe(409);
        expect(response.body.message).toContain('already exists');
    });

    test('should return 400 for invalid location name (validation failure)', async () => {
        const response = await request(app)
            .post('/api/v1/accessibility')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
                locationName: '', // Invalid: empty string
                category: 'university',
                coordinates: {
                    latitude: 6.9147,
                    longitude: 79.9729
                }
            });

        expect(response.status).toBe(422); // Joi validation returns 422 Unprocessable Entity
        expect(response.body.success).toBe(false);
        expect(response.body).toHaveProperty('errors');
    });
});
