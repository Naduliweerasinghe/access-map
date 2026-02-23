const LocationReview = require('../models/LocationReview');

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
