import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');

const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const User = require('../../api/src/models/User.js');
import { jest } from '@jest/globals';

jest.setTimeout(30000);

describe('Admin Places Administration Flow', () => {
    let adminToken, userToken;
    let testAdmin, testRegularUser;
    let testProfile1, testProfile2;

    beforeAll(async () => {
        const { generateAccessToken } = require('../../api/src/config/token.js');

        require('../../api/node_modules/dotenv').config({ path: '../../api/.env' });

        process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_for_ci_environment_only';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_for_ci_environment_only';
        process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';

        const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/access-map-test';
        await mongoose.connect(uri);

        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});

        testAdmin = await User.create({
            email: 'admin_test_flow@example.com',
            password: 'Password123!',
            firstName: 'Super',
            lastName: 'Admin',
            role: 'admin',
            isVerified: true
        });

        testRegularUser = await User.create({
            email: 'user_test_flow@example.com',
            password: 'Password123!',
            firstName: 'Normal',
            lastName: 'User',
            role: 'user',
            isVerified: true
        });

        adminToken = generateAccessToken(testAdmin);
        userToken = generateAccessToken(testRegularUser);

        testProfile1 = await AccessibilityProfile.create({
            locationName: 'Admin Flow Test Cafe',
            category: 'cafe',
            osmId: 'mock-osm-admin-flow-1000',
            coordinates: { type: 'Point', coordinates: [79.0, 6.0] },
            addedBy: testRegularUser._id
        });

        testProfile2 = await AccessibilityProfile.create({
            locationName: 'Admin Flow Test Park',
            category: 'park',
            osmId: 'mock-osm-admin-flow-1001',
            coordinates: { type: 'Point', coordinates: [79.1, 6.1] },
            addedBy: testRegularUser._id
        });
    });

    afterAll(async () => {
        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});
        await mongoose.connection.close();
    });

    it('Scenario 1: Regular user is blocked from viewing all places via admin endpoint', async () => {
        const response = await request(app)
            .get('/api/v1/accessibility/admin/places')
            .set('Authorization', `Bearer ${userToken}`);

        expect(response.status).toBe(403);
    });

    it('Scenario 2: Admin can successfully fetch paginated places list', async () => {
        const response = await request(app)
            .get('/api/v1/accessibility/admin/places?page=1&limit=10')
            .set('Authorization', `Bearer ${adminToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.count).toBe(2);
        expect(response.body.total).toBe(2);

        const locNames = response.body.data.map(p => p.locationName);
        expect(locNames).toContain('Admin Flow Test Cafe');
        expect(locNames).toContain('Admin Flow Test Park');
    });

    it('Scenario 3: Regular user is blocked from deleting a place', async () => {
        const response = await request(app)
            .delete(`/api/v1/accessibility/admin/places/${testProfile1._id}`)
            .set('Authorization', `Bearer ${userToken}`);

        expect(response.status).toBe(403);
    });

    it('Scenario 4: Admin fails when deleting a non-existent profile', async () => {
        const fakeId = new mongoose.Types.ObjectId();
        const response = await request(app)
            .delete(`/api/v1/accessibility/admin/places/${fakeId}`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(response.status).toBe(404);
        expect(response.body.message).toBe('Accessibility profile not found');
    });

    it('Scenario 5: Admin can delete an existing place successfully', async () => {
        const response = await request(app)
            .delete(`/api/v1/accessibility/admin/places/${testProfile1._id}`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Profile deleted successfully');

        // Verify it was deleted from db
        const checkDb = await AccessibilityProfile.findById(testProfile1._id);
        expect(checkDb).toBeNull();
    });
});
