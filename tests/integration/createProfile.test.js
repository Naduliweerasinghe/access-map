import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const request = require('supertest');
const { app } = require('../../api/src/server.js');
const mongoose = require('mongoose');
const AccessibilityProfile = require('../../api/src/models/AccessibilityProfile.js');
const User = require('../../api/src/models/User.js');
const emailUtil = require('../../api/src/utils/email.js');

import { jest } from '@jest/globals';

jest.setTimeout(30000);

describe('POST /api/accessibility', () => {
    const capturedHtmlRef = { value: null };
    let capturedHtml = null;
    const fakeUsers = [];
    const fakeProfiles = [];
    const openStreetMapService = require('../../api/src/services/openStreetMap.service.js');

    // ── Helper: register, verify and login ──
    const registerVerifyAndLogin = async (appRef, overrides = {}) => {
        const email = overrides.email || 'testuser@example.com';
        const password = overrides.password || 'Password123!';
        const firstName = overrides.firstName || 'Test';
        const lastName = overrides.lastName || 'User';

        const reg = await request(appRef)
            .post('/api/v1/auth/register')
            .send({ email, password, firstName, lastName });

        // verify email
        const m = capturedHtmlRef.value.match(/token=([a-zA-Z0-9]+)/);
        if (m) await request(appRef).get(`/api/v1/auth/verify-email?token=${m[1]}`);

        // login
        const login = await request(appRef)
            .post('/api/v1/auth/login')
            .send({ email, password });

        return {
            accessToken: login.body.data?.accessToken,
            userId: login.body.data?.user?.id,
        };
    };

    beforeAll(async () => {
        // Suppress intentional verbose console logging
        jest.spyOn(console, 'error').mockImplementation(() => { });
        jest.spyOn(console, 'log').mockImplementation(() => { });

        // Mock OSM External Service entirely to prevent Network Errors
        jest.spyOn(openStreetMapService, 'searchLocation').mockResolvedValue([]);
        jest.spyOn(openStreetMapService, 'getPlaceDetails').mockResolvedValue({ address: 'Mocked Address' });
        jest.spyOn(openStreetMapService, 'reverseGeocode').mockResolvedValue({ address: 'Mocked Address', osmId: 'mock-osm-123' });

        require('../../api/node_modules/dotenv').config({ path: '../../api/.env' });

        // Ensure JWT Secret exists strictly locally for tests
        process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_jwt_access_secret_for_ci_environment_only';
        process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret_for_ci_environment_only';
        process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
        process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
        process.env.BASE_URL = process.env.BASE_URL || 'http://localhost:10000';
        process.env.API_URL = process.env.API_URL || 'http://localhost:10000/api/v1';

        const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/access-map-test';
        await mongoose.connect(uri);
    });

    beforeEach(() => {
        // reset in-memory stores
        fakeUsers.length = 0;
        fakeProfiles.length = 0;

        // ── User model mocks ──
        User.create = jest.fn(async (data) => {
            const doc = {
                ...data,
                _id: (fakeUsers.length + 1).toString(),
                isVerified: data.isVerified || false,
                profile: data.profile || { avatar: null, avatarFileId: null },
                stats: data.stats || { points: 0 },
                save: async function () {
                    const idx = fakeUsers.findIndex((u) => u._id === this._id);
                    if (idx >= 0) fakeUsers[idx] = this;
                    return this;
                },
                matchPassword: async function (pw) {
                    return pw === this.password;
                },
            };
            fakeUsers.push(doc);
            return doc;
        });

        User.findOne = jest.fn((query) => {
            const result = fakeUsers.find((u) => {
                if (query.email && u.email === query.email) return true;
                if (query.googleId && u.googleId === query.googleId) return true;
                if (query.$or) {
                    return query.$or.some((cond) => {
                        const key = Object.keys(cond)[0];
                        return u[key] === cond[key];
                    });
                }
                if (query.emailVerificationToken && u.emailVerificationToken === query.emailVerificationToken) return true;
                if (query.passwordResetToken && u.passwordResetToken === query.passwordResetToken) return true;
                return false;
            }) || null;
            const queryObj = {
                select: () => ({
                    then: (resolve) => resolve(result),
                    catch: () => { },
                }),
                then: (resolve) => resolve(result),
                catch: () => { },
            };
            return queryObj;
        });

        User.findById = jest.fn((id) => {
            const result = fakeUsers.find((u) => u._id === id) || null;
            const queryObj = {
                select: () => ({
                    lean: jest.fn().mockResolvedValue(result),
                    then: (resolve) => resolve(result),
                    catch: () => { },
                }),
                lean: jest.fn().mockResolvedValue(result),
                then: (resolve) => resolve(result),
                catch: () => { },
            };
            return queryObj;
        });

        User.findByIdAndUpdate = jest.fn((id, update) => {
            const user = fakeUsers.find((u) => u._id === id);
            if (user && update.$inc) {
                for (const key in update.$inc) {
                    const parts = key.split('.');
                    let obj = user;
                    for (let i = 0; i < parts.length - 1; i++) {
                        if (!obj[parts[i]]) obj[parts[i]] = {};
                        obj = obj[parts[i]];
                    }
                    const lastKey = parts[parts.length - 1];
                    obj[lastKey] = (obj[lastKey] || 0) + update.$inc[key];
                }
            } else if (user) {
                Object.assign(user, update);
            }
            const result = user || null;
            return {
                select: () => ({
                    lean: jest.fn().mockResolvedValue(result),
                    then: (resolve) => resolve(result),
                    catch: () => { },
                }),
                then: (resolve) => resolve(result),
                catch: () => { },
            };
        });

        User.deleteMany = jest.fn(async () => {
            fakeUsers.length = 0;
            return { deletedCount: 0 };
        });

        // ── AccessibilityProfile model mocks ──
        AccessibilityProfile.create = jest.fn(async (data) => {
            const doc = {
                ...data,
                _id: 'profile-' + (fakeProfiles.length + 1),
                scores: { overallAccessibility: 0 },
                verification: {
                    level: 'unverified',
                    communityVerificationCount: 0,
                    verifiedBy: [],
                },
                calculateAccessibilityScore: function () {
                    // simple scoring: give points based on features present
                    let score = 0;
                    if (this.entrances && this.entrances.length > 0) score += 30;
                    if (this.parking && this.parking.hasAccessibleSpots) score += 20;
                    if (this.elevators && this.elevators.length > 0) score += 15;
                    if (this.restrooms && this.restrooms.length > 0) score += 15;
                    if (this.ramps && this.ramps.length > 0) score += 10;
                    if (this.services) score += 10;
                    this.scores = { overallAccessibility: Math.min(score, 100) };
                },
                save: async function () {
                    const idx = fakeProfiles.findIndex((p) => p._id === this._id);
                    if (idx >= 0) fakeProfiles[idx] = this;
                    return this;
                },
                toObject: function () { return { ...this }; },
            };
            fakeProfiles.push(doc);
            return doc;
        });

        AccessibilityProfile.findOne = jest.fn(async (query) => {
            return fakeProfiles.find((p) => {
                if (query.osmId && p.osmId === query.osmId) return true;
                if (query.locationName && p.locationName) {
                    const regex = query.locationName instanceof RegExp
                        ? query.locationName
                        : new RegExp(query.locationName, 'i');
                    return regex.test(p.locationName);
                }
                return false;
            }) || null;
        });

        AccessibilityProfile.deleteMany = jest.fn(async () => {
            fakeProfiles.length = 0;
            return { deletedCount: 0 };
        });

        // reset html capture
        capturedHtml = null;
        capturedHtmlRef.value = null;

        jest.spyOn(emailUtil, 'sendEmail').mockImplementation(async ({ to, subject, html }) => {
            capturedHtml = html;
            capturedHtmlRef.value = html;
            return Promise.resolve({});
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
        capturedHtml = null;
        capturedHtmlRef.value = null;
    });

    afterAll(() => {
        jest.restoreAllMocks();
    });

    test('should create accessibility profile with valid data', async () => {
        const { accessToken } = await registerVerifyAndLogin(app, {
            email: 'test@example.com',
            password: 'Password123!',
        });

        const response = await request(app)
            .post('/api/v1/accessibility')
            .set('Authorization', `Bearer ${accessToken}`)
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
        const { accessToken } = await registerVerifyAndLogin(app, {
            email: 'duplicate@example.com',
            password: 'Password123!',
        });

        // Pre-populate a profile with matching osmId via the mock
        fakeProfiles.push({
            _id: 'existing-profile-1',
            locationName: 'SLIIT Malabe Campus',
            category: 'university',
            osmId: 'mock-osm-123',
            coordinates: {
                type: 'Point',
                coordinates: [79.9729, 6.9147]
            },
            addedBy: '999',
        });

        // Try to create duplicate (reverseGeocode returns osmId 'mock-osm-123')
        const response = await request(app)
            .post('/api/v1/accessibility')
            .set('Authorization', `Bearer ${accessToken}`)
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

    test('should return 422 for invalid location name (validation failure)', async () => {
        const { accessToken } = await registerVerifyAndLogin(app, {
            email: 'validation@example.com',
            password: 'Password123!',
        });

        const response = await request(app)
            .post('/api/v1/accessibility')
            .set('Authorization', `Bearer ${accessToken}`)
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
