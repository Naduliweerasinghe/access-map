
import request from 'supertest';
import { app } from '../../api/src/server.js';
import mongoose from 'mongoose';

afterAll(async () => {
    await mongoose.disconnect();
}); // Ensure clean exit for tests

describe('API Endpoints', () => {
    it('GET /api/v1/health should return 200 OK', async () => {
        const res = await request(app).get('/api/v1/health');
        expect(res.statusCode).toEqual(200);
        expect(res.body).toHaveProperty('success', true);
        expect(res.body.data).toHaveProperty('status', 'OK');
    });
});
