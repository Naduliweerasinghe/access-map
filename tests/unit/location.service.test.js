import { jest } from '@jest/globals';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const mongoose = require('mongoose');
const LocationReview = require('../../api/src/models/LocationReview.js');
const fileUpload = require('../../api/src/config/gridfs.js');

// MOCK BEFORE REQUIRING SERVICE
jest.spyOn(fileUpload, 'uploadFile').mockResolvedValue({ fileId: 'mock456' });

const LocationService = require('../../api/src/services/location.service.js');

describe('Location Service Unit Tests', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // Mock mongoose connection state
        Object.defineProperty(mongoose.connection, 'readyState', {
            get: jest.fn(() => 1),
            configurable: true
        });
    });

    describe('quickAddLocation', () => {
        it('should throw 400 if location already exists in database', async () => {
            LocationReview.findOne = jest.fn().mockResolvedValue({ _id: new mongoose.Types.ObjectId() });

            await expect(LocationService.quickAddLocation('user123', { locationName: 'Existing' }))
                .rejects.toMatchObject({ statusCode: 400 });
        });

        it('should create and save a new location', async () => {
            LocationReview.findOne = jest.fn().mockResolvedValue(null);
            LocationReview.create = jest.fn().mockResolvedValue({
                _id: 'new123',
                locationName: 'New Spot'
            });

            const result = await LocationService.quickAddLocation('user123', {
                locationName: 'New Spot',
                category: 'Test',
                coordinates: { lat: 0, lng: 0 }
            });
            expect(LocationReview.create).toHaveBeenCalled();
            expect(result.locationName).toBe('New Spot');
        });
    });

    describe('uploadLocationPhoto', () => {
        it('should throw 404 if location not found', async () => {
            LocationReview.findById = jest.fn().mockResolvedValue(null);
            const validId = new mongoose.Types.ObjectId().toString();

            await expect(LocationService.uploadLocationPhoto('user123', validId, {}))
                .rejects.toMatchObject({ statusCode: 404, message: 'Location not found' });
        });

        it('should upload file and add photo object to location', async () => {
            const validId = new mongoose.Types.ObjectId();
            const mockLocation = {
                _id: validId,
                photos: [],
                save: jest.fn().mockResolvedValue(true)
            };
            LocationReview.findById = jest.fn().mockResolvedValue(mockLocation);

            // Should now use the mock
            fileUpload.uploadFile.mockResolvedValue({ fileId: 'file456' });

            const mockFile = {
                mimetype: 'image/png',
                buffer: Buffer.from('png-data')
            };

            const result = await LocationService.uploadLocationPhoto('user123', validId.toString(), mockFile);

            expect(fileUpload.uploadFile).toHaveBeenCalled();
            expect(mockLocation.photos.length).toBe(1);
            expect(mockLocation.photos[0].url).toBe('/api/v1/locations/photos/file456');
            expect(mockLocation.save).toHaveBeenCalled();
        });
    });
});
