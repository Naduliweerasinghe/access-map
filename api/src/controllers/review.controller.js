'use strict';

const reviewService = require('../services/review.service');

/**
 * @route   POST /api/v1/reviews
 * @desc    Submit a review for a location. Creates the location wrapper if it doesn't exist.
 * @access  Private
 */
exports.createReview = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const updatedLocation = await reviewService.addReview(userId, req.body);

        res.status(201).json({
            success: true,
            message: 'Review added successfully',
            data: updatedLocation
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   GET /api/v1/reviews
 * @desc    Get all reviews across all locations (Recent Feed)
 * @access  Public
 */
exports.getAllReviews = async (req, res, next) => {
    try {
        const reviews = await reviewService.getAllReviews();
        res.status(200).json({
            success: true,
            data: reviews
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   PUT /api/v1/reviews/:id
 * @desc    Update a specific review
 * @access  Private
 */
exports.updateReview = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const reviewId = req.params.id;

        const updatedLocation = await reviewService.updateReview(reviewId, userId, req.body);

        res.status(200).json({
            success: true,
            message: 'Review updated successfully',
            data: updatedLocation
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   DELETE /api/v1/reviews/:id
 * @desc    Delete a specific review
 * @access  Private
 */
exports.deleteReview = async (req, res, next) => {
    try {
        const reviewId = req.params.id;
        const userId = req.user.id;

        const updatedLocation = await reviewService.deleteReview(reviewId, userId);

        res.status(200).json({
            success: true,
            data: updatedLocation
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   GET /api/v1/reviews/location/:locationId
 * @desc    Get all reviews for a location
 * @access  Public
 */
exports.getLocationReviews = async (req, res, next) => {
    try {
        const locationId = req.params.locationId;
        const locationReviews = await reviewService.getLocationReviews(locationId);

        if (!locationReviews) {
            return res.status(200).json({ // Return 200 with empty/null if no reviews yet, or 404 if preferred. 
                success: true,           // Usually 200 with null is safer for frontend that expects an object.
                data: null,              // But original was 404. Let's stick to consistent 200 if not technical error.
                message: 'No reviews found for this location yet.'
            });
        }

        res.status(200).json({
            success: true,
            data: locationReviews
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   PATCH /api/v1/reviews/:id/helpful
 * @desc    Toggle helpful vote for a review
 * @access  Private
 */
exports.toggleHelpful = async (req, res, next) => {
    try {
        const result = await reviewService.toggleHelpful(req.params.id, req.user._id);
        res.status(200).json({
            success: true,
            message: 'Helpful vote recorded',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   POST /api/v1/reviews/:id/photos
 * @desc    Upload a photo for a specific review
 * @access  Private
 */
exports.uploadReviewPhoto = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please upload a file' });
        }

        const review = await reviewService.uploadReviewPhoto(req.params.id, req.user._id, req.file);

        res.status(200).json({
            success: true,
            message: 'Photo uploaded to review successfully',
            data: review
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   POST /api/v1/reviews/:id/photos/:fileId/analyze
 * @desc    Re-run AI analysis for a review photo
 * @access  Private
 */
exports.analyzeReviewPhoto = async (req, res, next) => {
    try {
        const result = await reviewService.analyzeReviewPhoto(req.params.id, req.user._id, req.params.fileId);

        res.status(200).json({
            success: true,
            message: 'Review photo analyzed successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @route   POST /api/v1/reviews/:id/report
 * @desc    Report a review
 * @access  Private
 */
exports.reportReview = async (req, res, next) => {
    try {
        const { reason } = req.body;
        const result = await reviewService.reportReview(req.params.id, req.user._id, reason);
        res.status(200).json({
            success: true,
            message: 'Review reported successfully',
            data: result
        });
    } catch (error) {
        next(error);
    }
};
