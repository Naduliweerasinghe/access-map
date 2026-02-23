const reviewService = require('../services/review.service');

/**
 * @route   POST /api/v1/reviews
 * @desc    Submit a review for a location. Creates the location via OpenStreetMap if it doesn't exist yet.
 * @access  Private
 */
exports.createReview = async (req, res) => {
    try {
        const userId = req.user._id;

        // The middleware wrapper validated the body types, handle the service call
        const updatedLocation = await reviewService.addReview(userId, req.body);

        res.status(201).json({
            success: true,
            message: 'Review added successfully',
            data: updatedLocation
        });

    } catch (error) {
        // Identify if it's our thrown custom profile error
        if (error.message.includes('Accessibility Profile')) {
            return res.status(403).json({
                success: false,
                message: 'Review application failed',
                error: error.message
            });
        }

        res.status(500).json({
            success: false,
            message: 'Error creating review',
            error: error.message
        });
    }
};

/**
 * @route   PUT /api/v1/reviews/:id
 * @desc    Update a specific review
 * @access  Private
 */
exports.updateReview = async (req, res) => {
    try {
        const userId = req.user._id;
        const reviewId = req.params.id;

        const updatedLocation = await reviewService.updateReview(reviewId, userId, req.body);

        res.status(200).json({
            success: true,
            message: 'Review updated successfully',
            data: updatedLocation // Can return location or specific review
        });

    } catch (error) {
        if (error.message === 'Review not found') {
            return res.status(404).json({ success: false, message: error.message });
        }
        if (error.message.includes('Not authorized')) {
            return res.status(403).json({ success: false, message: error.message });
        }

        res.status(500).json({
            success: false,
            message: 'Error updating review',
            error: error.message
        });
    }
};

/**
 * @route   DELETE /api/v1/reviews/:id
 * @desc    Delete a specific review
 * @access  Private
 */
exports.deleteReview = async (req, res) => {
    try {
        const reviewId = req.params.id;
        const userId = req.user.id;

        const updatedLocation = await reviewService.deleteReview(reviewId, userId);

        res.status(200).json({
            success: true,
            data: updatedLocation
        });

    } catch (error) {
        if (error.message === 'Review not found') {
            return res.status(404).json({ success: false, message: error.message });
        }
        if (error.message.includes('authorized')) {
            return res.status(403).json({ success: false, message: error.message });
        }
        console.error('Delete Review Controller Error:', error);
        res.status(500).json({ success: false, message: 'Server error while deleting review' });
    }
};

exports.getLocationReviews = async (req, res) => {
    try {
        const locationId = req.params.locationId;
        const locationReviews = await reviewService.getLocationReviews(locationId);

        if (!locationReviews) {
            return res.status(404).json({ success: false, message: 'No reviews found for this location yet.' });
        }

        res.status(200).json({
            success: true,
            data: locationReviews
        });
    } catch (error) {
        console.error('Get Location Reviews Controller Error:', error);
        res.status(500).json({ success: false, message: 'Server error while fetching reviews' });
    }
};
