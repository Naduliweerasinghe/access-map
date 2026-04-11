'use strict';

const mongoose = require('mongoose');
const LocationReview = require('../models/LocationReview');
const locationService = require('../services/location.service');

/**
 * @route   GET /api/v1/locations
 * @desc    Search existing locations by name or category
 * @access  Public
 */
exports.searchLocations = async (req, res, next) => {
    try {
        const { q, all, limit } = req.query;
        let query = {};
        if (q) {
            query.locationName = new RegExp(q, 'i');
        }

        const locationsQuery = LocationReview.find(query).sort({ createdAt: -1 });
        const fetchAll = all === 'true' || all === '1';
        const maxResults = Math.min(parseInt(limit, 10) || 20, 1000);
        const locations = fetchAll ? await locationsQuery : await locationsQuery.limit(maxResults);
        res.status(200).json({
            success: true,
            count: locations.length,
            data: locations
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   GET /api/v1/locations/nearby
 * @desc    Find locations within a radius of lat/lng coordinates.
 */
exports.getNearbyLocations = async (req, res, next) => {
    try {
        const { lat, lng, radius } = req.query;

        if (!lat || !lng) {
            return res.status(400).json({
                success: false,
                message: 'Latitude and Longitude are required for nearby search'
            });
        }

        const rad = parseInt(radius) || 5000; // Default 5km

        const locations = await LocationReview.find({
            coordinates: {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: [parseFloat(lng), parseFloat(lat)]
                    },
                    $maxDistance: rad
                }
            }
        });

        res.status(200).json({
            success: true,
            count: locations.length,
            data: locations
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   GET /api/v1/locations/category/:cat
 */
exports.getLocationsByCategory = async (req, res, next) => {
    try {
        const category = req.params.cat;
        const locations = await LocationReview.find({
            category: new RegExp(`^${category}$`, 'i')
        });

        res.status(200).json({
            success: true,
            count: locations.length,
            data: locations
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   GET /api/v1/locations/:id
 * @desc    Get details for a location by Mongo ID or OSM ID.
 */
exports.getLocationById = async (req, res, next) => {
    try {
        const id = req.params.id;
        let location = await LocationReview.findOne({
            $or: [
                mongoose.Types.ObjectId.isValid(id) ? { _id: id } : null,
                { osmId: id }
            ].filter(v => v !== null)
        });

        if (!location) {
            return res.status(404).json({
                success: false,
                message: 'Location not found in database'
            });
        }

        res.status(200).json({
            success: true,
            data: location
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   POST /api/v1/locations/:id/photos
 */
exports.uploadLocationPhoto = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please upload a photo' });
        }

        const location = await locationService.uploadLocationPhoto(
            req.user._id,
            req.params.id,
            req.file
        );

        res.status(200).json({
            success: true,
            message: 'Photo uploaded successfully',
            data: location
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   GET /api/v1/locations/photos/:fileId
 */
exports.getPhoto = async (req, res, next) => {
    try {
        const fileObj = await locationService.getPhoto(req.params.fileId);
        res.set('Content-Type', fileObj.mimeType);
        fileObj.stream.pipe(res);
    } catch (error) {
        next(error);
    }
};

/**
 * @route   POST /api/v1/locations/quick-add
 */
exports.quickAddLocation = async (req, res, next) => {
    try {
        const location = await locationService.quickAddLocation(req.user._id, req.body);
        res.status(201).json({
            success: true,
            message: 'Location quick-added',
            data: location
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   POST /api/v1/locations/:id/photos/:fileId/analyze
 */
exports.analyzeLocationPhoto = async (req, res, next) => {
    try {
        const result = await locationService.analyzeLocationPhoto(req.params.id, req.params.fileId);
        res.status(200).json({
            success: true,
            message: 'Photo analyzed successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};
