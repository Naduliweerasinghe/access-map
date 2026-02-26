const LocationReview = require('../models/LocationReview');
const mongoose = require('mongoose');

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
