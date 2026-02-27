'use strict';

const LocationReview = require('../models/LocationReview');
const mongoose = require('mongoose');
const { uploadFile, getFileMetadata, downloadFile } = require('../config/gridfs');
const AppError = require('../utils/AppError');

class LocationService {
    /**
     * Upload a photo for a specific location.
     * @param {string} userId - Auth user ID 
     * @param {string} locationId - The ID of the LocationReview doc
     * @param {Object} file - The multer file object
     * @returns {Promise<Object>} The updated location doc
     */
    async uploadLocationPhoto(userId, locationId, file) {
        if (!mongoose.Types.ObjectId.isValid(locationId)) {
            throw new AppError('Invalid Location ID', 400);
        }

        const location = await LocationReview.findById(locationId);
        if (!location) {
            throw new AppError('Location not found', 404);
        }

        // Upload to GridFS
        const filename = `location-${locationId}-${Date.now()}.${file.mimetype.split('/')[1]}`;
        const result = await uploadFile(filename, file.buffer, {
            mimeType: file.mimetype,
            uploadedBy: userId.toString(),
            locationId: locationId.toString(),
            type: 'location_photo'
        });

        // Add to location photos array
        const photoUrl = `/api/v1/locations/photos/${result.fileId}`;
        location.photos.push({
            url: photoUrl,
            uploadedBy: userId,
            uploadedAt: new Date(),
            aiTags: [] // Future: AI analysis could populate this
        });

        await location.save();
        return location;
    }

    /**
     * Retrieve photo metadata and stream from GridFS
     */
    async getPhoto(fileId) {
        const fileObj = await downloadFile(fileId);
        if (!fileObj) {
            throw new AppError('Photo not found', 404);
        }
        return fileObj;
    }

    /**
     * Quick add a location with minimal info.
     * Often used when a user finds a place on the map but doesn't want to review yet.
     */
    async quickAddLocation(userId, data) {
        const { locationName, category, address, coordinates, osmId } = data;

        if (!locationName || !category || !coordinates) {
            throw new AppError('Location name, category and coordinates are required', 400);
        }

        // Duplicate check
        let existing = null;
        if (osmId) {
            existing = await LocationReview.findOne({ osmId });
        } else {
            existing = await LocationReview.findOne({
                locationName: new RegExp(`^${locationName}$`, 'i'),
                coordinates: {
                    $near: {
                        $geometry: { type: 'Point', coordinates: [coordinates.lng, coordinates.lat] },
                        $maxDistance: 50 // 50 meters
                    }
                }
            });
        }

        if (existing) {
            throw new AppError('Location already exists in our system', 400);
        }

        const location = await LocationReview.create({
            locationName,
            category,
            address: address || 'Address not provided',
            coordinates: {
                type: 'Point',
                coordinates: [coordinates.lng, coordinates.lat]
            },
            addedBy: userId,
            quickAccessibility: {} // Empty flags for now
        });

        return location;
    }
}

module.exports = new LocationService();
