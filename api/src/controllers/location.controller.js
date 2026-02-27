const LocationReview = require('../models/LocationReview');
const mongoose = require('mongoose');
const locationService = require('../services/location.service');

/**
 * @route   GET /api/v1/locations
 * @desc    Search existing locations by name or category
 * @access  Public
 */
exports.searchLocations = async (req, res) => {
    try {
        const { q } = req.query;
        let dbQuery = {};

        if (q) {
            // Partial regex match for search-as-you-type friendliness
            dbQuery = { locationName: { $regex: q, $options: 'i' } };
        }

        // Limit to 50 results to avoid massive over-fetching
        const locations = await LocationReview.find(dbQuery)
            .select('-userReviews') // Don't fetch potentially thousands of embedded reviews for a simple search map
            .limit(50)
            .sort({ 'ratings.overall.average': -1 }) // Sort by highest rated
            .lean();

        res.status(200).json({
            success: true,
            count: locations.length,
            data: locations
        });

    } catch (error) {
        console.error('Error searching locations:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while searching locations',
            error: error.message
        });
    }
};

/**
 * @route   GET /api/v1/locations/nearby
 * @desc    Get nearby locations based on coordinates
 * @access  Public
 */
exports.getNearbyLocations = async (req, res) => {
    try {
        const { lat, lng, radius = 5000 } = req.query; // Default radius: 5km

        if (!lat || !lng) {
            return res.status(400).json({
                success: false,
                message: 'Please provide both lat and lng coordinates'
            });
        }

        const locations = await LocationReview.find({
            coordinates: {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: [parseFloat(lng), parseFloat(lat)]
                    },
                    $maxDistance: parseInt(radius)
                }
            }
        })
            .select('-userReviews')
            .limit(50)
            .lean();

        res.status(200).json({
            success: true,
            count: locations.length,
            data: locations
        });

    } catch (error) {
        console.error('Error fetching nearby locations:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching nearby locations',
            error: error.message
        });
    }
};

/**
 * @route   GET /api/v1/locations/category/:cat
 * @desc    Browse locations by category
 * @access  Public
 */
exports.getLocationsByCategory = async (req, res) => {
    try {
        const { cat } = req.params;

        const locations = await LocationReview.find({
            category: { $regex: new RegExp(`^${cat}$`, 'i') }
        })
            .select('-userReviews')
            .sort({ 'ratings.overall.average': -1 })
            .limit(50)
            .lean();

        res.status(200).json({
            success: true,
            count: locations.length,
            data: locations
        });

    } catch (error) {
        console.error('Error fetching locations by category:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching locations by category',
            error: error.message
        });
    }
};

/**
 * @route   GET /api/v1/locations/:id
 * @desc    Get basic info for a specific location
 * @access  Public
 */
exports.getLocationById = async (req, res) => {
    try {
        const { id } = req.params;
        let query = {};

        if (mongoose.Types.ObjectId.isValid(id)) {
            query = { _id: id };
        } else {
            query = { osmId: id };
        }

        const location = await LocationReview.findOne(query).select('-userReviews').lean();

        if (!location) {
            return res.status(404).json({
                success: false,
                message: 'Location not found'
            });
        }

        res.status(200).json({
            success: true,
            data: location
        });

    } catch (error) {
        console.error('Error fetching location by ID:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching location',
            error: error.message
        });
    }
};

/**
 * @route   POST /api/v1/locations/:id/photos
 * @desc    Upload a photo for a location
 * @access  Private
 */
exports.uploadLocationPhoto = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please upload a file' });
        }

        const location = await locationService.uploadLocationPhoto(req.user._id, req.params.id, req.file);

        res.status(200).json({
            success: true,
            message: 'Photo uploaded successfully',
            data: location
        });

    } catch (error) {
        console.error('Error uploading location photo:', error);
        res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Server error while uploading photo'
        });
    }
};

/**
 * @route   GET /api/v1/locations/photos/:fileId
 * @desc    Retrieve a location photo stream
 * @access  Public
 */
exports.getPhoto = async (req, res, next) => {
    try {
        const fileObj = await locationService.getPhoto(req.params.fileId);

        res.set("Access-Control-Allow-Origin", "*");
        res.set("Access-Control-Allow-Methods", "GET");
        res.set("Content-Type", fileObj.mimeType || "image/jpeg");
        res.set("Cache-Control", "public, max-age=31536000"); // 1 year

        fileObj.stream.pipe(res).on("error", (err) => {
            console.error("Stream pipe error:", err);
            next(err);
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   POST /api/v1/locations/quick-add
 * @desc    Quick add a location with minimal info
 * @access  Private
 */
exports.quickAddLocation = async (req, res) => {
    try {
        const location = await locationService.quickAddLocation(req.user._id, req.body);

        res.status(201).json({
            success: true,
            message: 'Location added successfully',
            data: location
        });

    } catch (error) {
        console.error('Error quick-adding location:', error);
        res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Server error while adding location'
        });
    }
};
