'use strict';

const LocationReview = require('../models/LocationReview');
const mongoose = require('mongoose');
const { uploadFile, downloadFile } = require('../config/gridfs');
const AppError = require('../utils/AppError');
const { analyzePhotoBuffer } = require('./photoAnalysis.service');

const streamToBuffer = (stream) =>
    new Promise((resolve, reject) => {
        const chunks = [];
        stream.on('data', (chunk) => chunks.push(chunk));
        stream.on('error', reject);
        stream.on('end', () => resolve(Buffer.concat(chunks)));
    });

/**
 * Upload a photo for a specific location.
 * @param {string} userId - Auth user ID 
 * @param {string} locationId - The ID of the LocationReview doc
 * @param {Object} file - The multer file object
 * @returns {Promise<Object>} The updated location doc
 */
const uploadLocationPhoto = async (userId, locationId, file) => {
    let location = null;

    // Try finding by ObjectId first, then by osmId
    if (mongoose.Types.ObjectId.isValid(locationId)) {
        location = await LocationReview.findById(locationId);
    }
    if (!location) {
        location = await LocationReview.findOne({ osmId: locationId });
    }
    if (!location) {
        // Fallback: Check if an AccessibilityProfile exists and auto-create the LocationReview
        let profile = null;
        if (mongoose.Types.ObjectId.isValid(locationId)) {
            profile = await mongoose.model('AccessibilityProfile').findById(locationId);
        }
        if (!profile) {
            profile = await mongoose.model('AccessibilityProfile').findOne({ osmId: locationId });
        }

        if (profile) {
            let addressStr = 'Address not provided';
            if (profile.address) {
                const parts = [profile.address.street, profile.address.city, profile.address.district, profile.address.province].filter(Boolean);
                if (parts.length > 0) addressStr = parts.join(', ');
            }

            location = await LocationReview.create({
                locationName: profile.locationName,
                category: profile.category,
                address: addressStr,
                osmId: profile.osmId,
                coordinates: profile.coordinates,
                addedBy: userId,
                detailedProfileId: profile._id
            });
        }
    }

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
    const analysis = await analyzePhotoBuffer(file.buffer, {
        filename,
        mimeType: file.mimetype
    });

    location.photos.push({
        url: photoUrl,
        uploadedBy: userId,
        uploadedAt: new Date(),
        aiTags: analysis.tags,
        analysis: {
            summary: analysis.summary,
            confidence: analysis.confidence,
            analyzedAt: analysis.analyzedAt
        }
    });

    await location.save();
    return location;
};

/**
 * Re-run AI photo analysis for an existing location photo.
 * @param {string} locationId
 * @param {string} fileId
 */
const analyzeLocationPhoto = async (locationId, fileId) => {
    if (!mongoose.Types.ObjectId.isValid(locationId)) {
        throw new AppError('Invalid Location ID', 400);
    }

    const location = await LocationReview.findById(locationId);
    if (!location) {
        throw new AppError('Location not found', 404);
    }

    const fileObj = await getPhoto(fileId);
    const buffer = await streamToBuffer(fileObj.stream);
    const analysis = await analyzePhotoBuffer(buffer, {
        filename: fileObj.filename,
        mimeType: fileObj.mimeType
    });

    const targetUrl = `/api/v1/locations/photos/${fileId}`;
    const photo = location.photos.find((item) => item.url === targetUrl);
    if (!photo) {
        throw new AppError('Photo is not linked to this location', 404);
    }

    photo.aiTags = analysis.tags;
    photo.analysis = {
        summary: analysis.summary,
        confidence: analysis.confidence,
        analyzedAt: analysis.analyzedAt
    };

    await location.save();
    return {
        location,
        analysis
    };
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

    const incomingQuickAccessibility = data.quickAccessibility || {};
    const sanitizedAdditionalFeatures = Array.isArray(incomingQuickAccessibility.additionalFeatures)
        ? [...new Set(
            incomingQuickAccessibility.additionalFeatures
                .map((item) => String(item || '').trim())
                .filter(Boolean)
        )]
        : [];

    const quickAccessibility = {
        hasRamp: Boolean(incomingQuickAccessibility.hasRamp),
        hasElevator: Boolean(incomingQuickAccessibility.hasElevator),
        hasAccessibleRestroom: Boolean(incomingQuickAccessibility.hasAccessibleRestroom),
        hasAccessibleParking: Boolean(incomingQuickAccessibility.hasAccessibleParking),
        hasWideEntrance: Boolean(incomingQuickAccessibility.hasWideEntrance),
        additionalFeatures: sanitizedAdditionalFeatures,
    };

    return await LocationReview.create({
        locationName,
        category,
        address: address || 'Address not provided',
        coordinates: {
            type: 'Point',
            coordinates: [coordinates.lng, coordinates.lat]
        },
        addedBy: userId,
        quickAccessibility
    });
};

module.exports = {
    uploadLocationPhoto,
    getPhoto,
    quickAddLocation,
    analyzeLocationPhoto
};
