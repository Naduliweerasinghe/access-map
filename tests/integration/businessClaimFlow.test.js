import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');

const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const BusinessClaim = require('../../api/src/models/BusinessClaim.js');
const User = require('../../api/src/models/User.js');
import { jest } from '@jest/globals';

jest.setTimeout(30000);

describe('Business Claim & Administration Flow', () => {
    let adminToken, userToken;
    let testAdmin, testOwnerUser;
    let testProfile;
    let businessClaimId;

    beforeAll(async () => {
        const { generateAccessToken } = require('../../api/src/config/token.js');

        // Suppress expected intentional verbose console logging
        // jest.spyOn(console, 'error').mockImplementation(() => { });
        // jest.spyOn(console, 'log').mockImplementation(() => { });

        require('../../api/node_modules/dotenv').config({ path: '../../api/.env' });

        // Ensure JWT Secret exists strictly locally for tests in CI runner pipelines
        process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_for_ci_environment_only';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_for_ci_environment_only';
        process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
        process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

        // Set test db mapping explicitly to test database namespace isolated from primary
        const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/access-map-test';
        await mongoose.connect(uri);

        // Initial clean wipes
        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});
        await BusinessClaim.deleteMany({});

        // 1. Create robust test users
        testAdmin = await User.create({
            email: 'admin_test@example.com',
            password: 'Password123!',
            firstName: 'Super',
            lastName: 'Admin',
            role: 'admin', // CRITICAL: Set to admin
            isVerified: true
        });

        testOwnerUser = await User.create({
            email: 'owner_test@example.com',
            password: 'Password123!',
            firstName: 'Business',
            lastName: 'Owner',
            role: 'user',
            isVerified: true
        });

        adminToken = generateAccessToken(testAdmin);
        userToken = generateAccessToken(testOwnerUser);

        // 2. Create the baseline accessibility profile standardizing mapping parameters
        testProfile = await AccessibilityProfile.create({
            locationName: 'Test Cafe Central',
            category: 'restaurant',
            osmId: 'mock-osm-999',
            coordinates: {
                type: 'Point',
                coordinates: [79.0, 6.0]
            },
            addedBy: testOwnerUser._id, // Add by same person
            isClaimed: false
        });
    });

    afterAll(async () => {
        // console.error.mockRestore();
        // console.log.mockRestore();

        // Standard cleanup drops
        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});
        await BusinessClaim.deleteMany({});
        await mongoose.connection.close();
    });

    it('Step 1: Ordinary user claims a business location', async () => {
        const response = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/claim`)
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                role: 'owner',
                documents: [{ type: 'business_license', url: 'test.pdf' }]
            });

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.claimId).toBeDefined();

        businessClaimId = response.body.claimId;
    });

    it('Step 1b: User cannot claim the SAME business location twice while pending', async () => {
        const response = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/claim`)
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                role: 'manager'
            });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Pending claim already exists');
    });

    it('Step 2: Admin queries pending business claims', async () => {
        const response = await request(app)
            .get('/api/v1/accessibility/admin/claims/pending')
            .set('Authorization', `Bearer ${adminToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.count).toBeGreaterThanOrEqual(1);

        const claim = response.body.data.find(c => c._id === businessClaimId);
        expect(claim).toBeDefined();
        expect(claim.status).toBe('pending');
    });

    it('Step 3: User tries to access admin query & is blocked', async () => {
        const response = await request(app)
            .get('/api/v1/accessibility/admin/claims/pending')
            .set('Authorization', `Bearer ${userToken}`); // Standard token, not admin

        expect(response.status).toBe(403);
    });

    it('Step 4: Admin specifically approves the claim', async () => {
        const response = await request(app)
            .post(`/api/v1/accessibility/admin/claims/${businessClaimId}/review`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                status: 'approved',
                reviewNotes: 'Looks legit'
            });

        if (response.status === 500) {
            console.warn('500 Error body on specific review step:', response.body);
        }

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.status).toBe('approved');
    });

    it('Step 5: Processed claims should NOT be in the pending list anymore', async () => {
        const response = await request(app)
            .get('/api/v1/accessibility/admin/claims/pending')
            .set('Authorization', `Bearer ${adminToken}`);

        expect(response.status).toBe(200);

        const claim = response.body.data.find(c => c._id === businessClaimId);
        expect(claim).toBeUndefined(); // Should have dropped out of 'pending'
    });

    it('Step 6: User queries their own businesses and sees newly claimed one', async () => {
        const response = await request(app)
            .get('/api/v1/accessibility/business/mine')
            .set('Authorization', `Bearer ${userToken}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.count).toBeGreaterThanOrEqual(1);

        const business = response.body.data.find(b => b._id.toString() === testProfile._id.toString());
        expect(business).toBeDefined();
        // The admin route correctly updated the true mapping
        expect(business.isClaimed).toBe(true);
        expect(business.claimedBy.toString()).toBe(testOwnerUser._id.toString());
    });
});
