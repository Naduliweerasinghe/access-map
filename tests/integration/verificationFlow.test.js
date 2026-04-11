import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');

const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const User = require('../../api/src/models/User.js');
import { jest } from '@jest/globals';

jest.setTimeout(30000);

describe('Community Verification Flow', () => {
    let creatorToken;
    let verifier1Token, verifier2Token, verifier3Token, verifier4Token, verifier5Token;
    let creator, verifier1, verifier2, verifier3, verifier4, verifier5;
    let testProfile;

    beforeAll(async () => {
        const { generateAccessToken } = require('../../api/src/config/token.js');

        require('../../api/node_modules/dotenv').config({ path: '../../api/.env' });

        process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_for_ci_environment_only';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_for_ci_environment_only';
        process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
        process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

        const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/access-map-test';
        await mongoose.connect(uri);

        // Clean slate
        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});

        // Create 1 creator + 5 verifiers (6 unique users)
        creator = await User.create({
            email: 'verify_creator@test.com', password: 'Password123!',
            firstName: 'Profile', lastName: 'Creator', role: 'user',
        });

        const makeVerifier = (n) => User.create({
            email: `verifier${n}@test.com`, password: 'Password123!',
            firstName: `Verifier`, lastName: `${n}`, role: 'user',
        });

        [verifier1, verifier2, verifier3, verifier4, verifier5] = await Promise.all(
            [1, 2, 3, 4, 5].map(makeVerifier)
        );

        creatorToken = generateAccessToken(creator);
        verifier1Token = generateAccessToken(verifier1);
        verifier2Token = generateAccessToken(verifier2);
        verifier3Token = generateAccessToken(verifier3);
        verifier4Token = generateAccessToken(verifier4);
        verifier5Token = generateAccessToken(verifier5);

        // Seed the accessibility profile (added by creator)
        testProfile = await AccessibilityProfile.create({
            locationName: 'Verification Test Cafe',
            category: 'cafe',
            osmId: 'verify-test-osm-001',
            coordinates: { type: 'Point', coordinates: [79.86, 6.92] },
            addedBy: creator._id,
        });
    });

    afterAll(async () => {
        await User.deleteMany({});
        await AccessibilityProfile.deleteMany({});
        await mongoose.connection.close();
    });

    // ----------------------------------------------------------------
    // GET /:id/verification  — initial state
    // ----------------------------------------------------------------
    it('Step 0: Anyone can check verification status without logging in', async () => {
        const res = await request(app)
            .get(`/api/v1/accessibility/${testProfile._id}/verification`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.verificationLevel).toBe('unverified');
        expect(res.body.data.communityVerificationCount).toBe(0);
        expect(res.body.data.remainingForCommunityVerification).toBe(5);
        expect(res.body.data.verifiedBy).toHaveLength(0);
    });

    // ----------------------------------------------------------------
    // POST /:id/verify — auth guard
    // ----------------------------------------------------------------
    it('Step 1: Unauthenticated user cannot verify', async () => {
        const res = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`);

        expect(res.status).toBe(401);
    });

    // ----------------------------------------------------------------
    // POST /:id/verify — self-verify guard
    // ----------------------------------------------------------------
    it('Step 2: Creator cannot verify their own profile', async () => {
        const res = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`)
            .set('Authorization', `Bearer ${creatorToken}`);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe('You cannot verify a profile you created');
    });

    // ----------------------------------------------------------------
    // POST /:id/verify — first verification
    // ----------------------------------------------------------------
    it('Step 3: Verifier 1 verifies (1/5)', async () => {
        const res = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`)
            .set('Authorization', `Bearer ${verifier1Token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.communityVerificationCount).toBe(1);
        expect(res.body.data.isNowCommunityVerified).toBe(false);
        expect(res.body.data.verificationLevel).toBe('unverified');
    });

    // ----------------------------------------------------------------
    // POST /:id/verify — duplicate guard
    // ----------------------------------------------------------------
    it('Step 4: Verifier 1 cannot verify the same profile twice', async () => {
        const res = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`)
            .set('Authorization', `Bearer ${verifier1Token}`);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe('You have already verified this profile');
    });

    // ----------------------------------------------------------------
    // Progress: verifiers 2–4
    // ----------------------------------------------------------------
    it('Step 5: Verifiers 2, 3, 4 each submit a unique verification (4/5)', async () => {
        const v2 = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`)
            .set('Authorization', `Bearer ${verifier2Token}`);
        expect(v2.status).toBe(200);
        expect(v2.body.data.communityVerificationCount).toBe(2);

        const v3 = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`)
            .set('Authorization', `Bearer ${verifier3Token}`);
        expect(v3.status).toBe(200);
        expect(v3.body.data.communityVerificationCount).toBe(3);

        const v4 = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`)
            .set('Authorization', `Bearer ${verifier4Token}`);
        expect(v4.status).toBe(200);
        expect(v4.body.data.communityVerificationCount).toBe(4);
        expect(v4.body.data.isNowCommunityVerified).toBe(false);
    });

    // ----------------------------------------------------------------
    // 5th verification → community_verified + 20 pts each
    // ----------------------------------------------------------------
    it('Step 6: 5th verifier triggers community_verified status and 20pt reward', async () => {
        const res = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`)
            .set('Authorization', `Bearer ${verifier5Token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.isNowCommunityVerified).toBe(true);
        expect(res.body.data.verificationLevel).toBe('community_verified');
        expect(res.body.data.communityVerificationCount).toBe(5);
    });

    // ----------------------------------------------------------------
    // Verify profile record was persisted correctly
    // ----------------------------------------------------------------
    it('Step 7: Profile record shows community_verified in the database', async () => {
        const updated = await AccessibilityProfile.findById(testProfile._id);

        expect(updated.verification.level).toBe('community_verified');
        expect(updated.verification.communityVerificationCount).toBe(5);
        expect(updated.verification.verifiedBy).toHaveLength(5);
    });

    // ----------------------------------------------------------------
    // All 5 verifiers received reward points and leaderboard badge points
    // ----------------------------------------------------------------
    it('Step 8: All 5 verifiers each earned 160 points', async () => {
        const verifierIds = [
            verifier1._id, verifier2._id, verifier3._id,
            verifier4._id, verifier5._id,
        ];

        const users = await User.find({ _id: { $in: verifierIds } });

        users.forEach(u => {
            expect(u.stats.points).toBe(160);
        });
    });

    // ----------------------------------------------------------------
    // Creator did not verify, but top-10 leaderboard badge may still award points
    // ----------------------------------------------------------------
    it('Step 9: Creator did not earn verification points but may have leaderboard badge points', async () => {
        const creatorUser = await User.findById(creator._id);
        expect(creatorUser.stats.points).toBe(150);
    });

    // ----------------------------------------------------------------
    // GET /:id/verification — final status shows all verifiers
    // ----------------------------------------------------------------
    it('Step 10: GET /verification returns full community_verified status with verifier list', async () => {
        const res = await request(app)
            .get(`/api/v1/accessibility/${testProfile._id}/verification`);

        expect(res.status).toBe(200);
        expect(res.body.data.verificationLevel).toBe('community_verified');
        expect(res.body.data.communityVerificationCount).toBe(5);
        expect(res.body.data.remainingForCommunityVerification).toBe(0);
        expect(res.body.data.verifiedBy).toHaveLength(5);

        // Each entry should have a name and a verifiedAt timestamp
        res.body.data.verifiedBy.forEach(v => {
            expect(v).toHaveProperty('name');
            expect(v).toHaveProperty('verifiedAt');
        });
    });

    // ----------------------------------------------------------------
    // 6th user trying to verify after limit doesn't break anything
    // (6th attempt from a new token — verifier2 already done,
    //  so let a fresh user try on an already-community_verified profile)
    // ----------------------------------------------------------------
    it('Step 11: A 6th unique user can still add a verification on an already verified profile', async () => {
        const freshUser = await User.create({
            email: 'sixth_verifier@test.com', password: 'Password123!',
            firstName: 'Sixth', lastName: 'User', role: 'user',
        });
        const { generateAccessToken } = require('../../api/src/config/token.js');
        const freshToken = generateAccessToken(freshUser);

        const res = await request(app)
            .post(`/api/v1/accessibility/${testProfile._id}/verify`)
            .set('Authorization', `Bearer ${freshToken}`);

        // Should still succeed (count just goes to 6, level stays community_verified)
        expect(res.status).toBe(200);
        expect(res.body.data.verificationLevel).toBe('community_verified');
        expect(res.body.data.communityVerificationCount).toBe(6);
    });
});
