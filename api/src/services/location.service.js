'use strict';

const LocationReview = require('../models/LocationReview');
const mongoose = require('mongoose');
const { uploadFile, downloadFile } = require('../config/gridfs');
const AppError = require('../utils/AppError');

/**
 * Upload a photo for a specific location.
 * @param {string} userId - Auth user ID 
 * @param {string} locationId - The ID of the LocationReview doc
 * @param {Object} file - The multer file object
 * @returns {Promise<Object>} The updated location doc
 */
const uploadLocationPhoto = async (userId, locationId, file) => {
    if (!mongoose.Types.ObjectId.isValid(locationId)) {
        throw new AppError('Invalid Location ID', 400);
    }

    const location = await LocationReview.findById(locationId);
    if (!location) {
        throw new AppError('Location not found', 404);
    }

    const filename = `location-${locationId}-${Date.now()}.${file.mimetype.split('/')[1]}`;
    const result = await uploadFile(filename, file.buffer, {
        mimeType: file.mimetype,
        uploadedBy: userId.toString(),
        locationId: locationId.toString(),
        type: 'location_photo'
    });

    const photoUrl = `/api/v1/locations/photos/${result.fileId}`;
    location.photos.push({
        url: photoUrl,
        uploadedBy: userId,
        uploadedAt: new Date(),
        aiTags: []
    });

    await location.save();
    return location;
};

/**
 * Retrieve photo metadata and stream from GridFS
 * @param {string} fileId
 */
const getPhoto = async (fileId) => {
    const fileObj = await downloadFile(fileId);
    if (!fileObj) {
        throw new AppError('Photo not found', 404);
    }
    return fileObj;
};

/**
 * Quick add a location with minimal info.
 * @param {string} userId
 * @param {Object} data - Payload
 */
const quickAddLocation = async (userId, data) => {
    const { locationName, category, address, coordinates, osmId } = data;

    if (!locationName || !category || !coordinates) {
        throw new AppError('Location name, category and coordinates are required', 400);
    }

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

    return await LocationReview.create({
        locationName,
        category,
        address: address || 'Address not provided',
        coordinates: {
            type: 'Point',
            coordinates: [coordinates.lng, coordinates.lat]
        },
        addedBy: userId,
        quickAccessibility: {}
    });
};

module.exports = {
    uploadLocationPhoto,
    getPhoto,
    quickAddLocation
};
