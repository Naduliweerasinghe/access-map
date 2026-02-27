const LocationReview = require('../models/LocationReview');
const openStreetMapService = require('./openStreetMap.service');
const mongoose = require('mongoose');
const { uploadFile } = require('../config/gridfs');
const AppError = require('../utils/AppError');

class ReviewService {
    /**
     * Add a review to a location (creates the location if it doesn't exist via OSM)
     * @param {string} userId - The ID of the authenticated user
     * @param {Object} data - The review data payload
     * @returns {Promise<Object>} The updated LocationReview document
     */
    async addReview(userId, data) {
        const { locationId, overallRating, categoryRatings, review } = data;

        // 1. Check if the location already exists in our DB (by OSM ID or Mongo ID)
        let location = null;

        // Check if locationId is a valid Mongo ObjectId
        if (mongoose.Types.ObjectId.isValid(locationId)) {
            location = await LocationReview.findById(locationId);

            // First treat locationId as a potential Profile Mongo ID, and try finding an existing wrapper by detailedProfileId
            if (!location) {
                location = await LocationReview.findOne({ detailedProfileId: locationId });
            }
        } else {
            // Treat strictly as an OSM ID string
            location = await LocationReview.findOne({ osmId: locationId });
        }

        // If we still don't have a LocationReview wrapper, fetch the AccessibilityProfile to initiate one
        if (!location) {
            const AccessibilityProfile = require('../models/AccessibilityProfile');

            let profile = null;
            if (mongoose.Types.ObjectId.isValid(locationId)) {
                profile = await AccessibilityProfile.findById(locationId);
            }
            if (!profile) {
                profile = await AccessibilityProfile.findOne({ osmId: locationId });
            }

            if (!profile) {
                // Replaces OSM Quick-Add logic with the User Constraint: Must be an Accessibility Location first.
                throw new Error('Location has no Accessibility Profile yet. Please add it as an accessibility location first.');
            }

            // Initialize the LocationReview wrapper using reliable data from our AccessibilityProfile Collection
            location = await LocationReview.create({
                osmId: profile.osmId,
                locationName: profile.locationName,
                category: profile.category,
                address: [profile.address?.street, profile.address?.city, profile.address?.country].filter(Boolean).join(', ') || 'Unknown Address',
                coordinates: profile.coordinates,
                addedBy: userId,
                detailedProfileId: profile._id
            });
        }

        // 2. We now have a guaranteed `location` document. Add the review to the embedded array.
        const newReview = {
            userId,
            overallRating,
            categoryRatings: categoryRatings || {},
            review: review || {}
        };

        location.userReviews.push(newReview);
        location.totalReviews = location.userReviews.length;
        location.lastReviewDate = new Date();

        // 3. Recalculate Averages and sync to parent Profile
        await this.recalculateAverages(location);

        // 4. Save and return
        await location.save();
        return location;
    }

    /**
     * Recalculates the average stars across the LocationReview model based on embedded userReviews
     * and strictly synchronizes the caches back to the master AccessibilityProfile
     * @param {Object} location - The LocationReview mongoose document
     */
    async recalculateAverages(location) {
        if (!location.userReviews || location.userReviews.length === 0) {
            // Flatten ratings manually
            location.ratings = {
                overall: { average: 0, count: 0 },
                wheelchair: { average: 0, count: 0 },
                visual: { average: 0, count: 0 },
                hearing: { average: 0, count: 0 },
                cognitive: { average: 0, count: 0 }
            };
        } else {
            let counts = { overall: 0, wheelchair: 0, visual: 0, hearing: 0, cognitive: 0 };
            let sums = { overall: 0, wheelchair: 0, visual: 0, hearing: 0, cognitive: 0 };

            location.userReviews.forEach(rev => {
                // Overall
                if (rev.overallRating) {
                    sums.overall += rev.overallRating;
                    counts.overall++;
                }

                // Categories
                if (rev.categoryRatings) {
                    if (rev.categoryRatings.wheelchair) { sums.wheelchair += rev.categoryRatings.wheelchair; counts.wheelchair++; }
                    if (rev.categoryRatings.visual) { sums.visual += rev.categoryRatings.visual; counts.visual++; }
                    if (rev.categoryRatings.hearing) { sums.hearing += rev.categoryRatings.hearing; counts.hearing++; }
                    if (rev.categoryRatings.cognitive) { sums.cognitive += rev.categoryRatings.cognitive; counts.cognitive++; }
                }
            });

            location.ratings = {
                overall: {
                    average: counts.overall > 0 ? Number((sums.overall / counts.overall).toFixed(1)) : 0,
                    count: counts.overall
                },
                wheelchair: {
                    average: counts.wheelchair > 0 ? Number((sums.wheelchair / counts.wheelchair).toFixed(1)) : 0,
                    count: counts.wheelchair
                },
                visual: {
                    average: counts.visual > 0 ? Number((sums.visual / counts.visual).toFixed(1)) : 0,
                    count: counts.visual
                },
                hearing: {
                    average: counts.hearing > 0 ? Number((sums.hearing / counts.hearing).toFixed(1)) : 0,
                    count: counts.hearing
                },
                cognitive: {
                    average: counts.cognitive > 0 ? Number((sums.cognitive / counts.cognitive).toFixed(1)) : 0,
                    count: counts.cognitive
                }
            };
        }

        // --- HARD-SYNC CACHE TO PARENT PROFILE --- //
        const AccessibilityProfile = require('../models/AccessibilityProfile');
        if (location.detailedProfileId) {
            const profile = await AccessibilityProfile.findById(location.detailedProfileId);
            if (profile) {
                profile.communityRatings = location.ratings;
                profile.totalReviews = location.totalReviews || 0;
                await profile.save();
            }
        }
    }

    /**
     * Updates an existing review
     * @param {string} reviewId - The ID of the embedded userReview
     * @param {string} userId - Auth user ID for verification
     * @param {Object} data - Update payload
     */
    async updateReview(reviewId, userId, data) {
        const location = await LocationReview.findOne({
            'userReviews._id': reviewId
        });

        if (!location) {
            throw new Error('Review not found'); // 404
        }

        const review = location.userReviews.id(reviewId);

        if (review.userId.toString() !== userId.toString()) {
            throw new Error('Not authorized to update this review'); // 403
        }

        if (data.overallRating !== undefined) review.overallRating = data.overallRating;
        if (data.categoryRatings) {
            review.categoryRatings = { ...review.categoryRatings, ...data.categoryRatings };
        }
        if (data.review) {
            if (data.review.title !== undefined) review.review.title = data.review.title;
            if (data.review.text !== undefined) review.review.text = data.review.text;
        }

        // Must explicitly trigger sub-document updates in older Mongoose models if modifying nested paths occasionally, 
        // but id() returns a subdoc, so modifying it mutates the parent doc directly.
        await this.recalculateAverages(location);

        await location.save();
        return location;
    }

    /**
     * Deletes an existing review
     * @param {string} reviewId - The ID of the embedded userReview
     * @param {string} userId - Auth user ID for verification
     */
    async deleteReview(reviewId, userId) {
        const location = await LocationReview.findOne({
            'userReviews._id': reviewId
        });

        if (!location) {
            throw new Error('Review not found');
        }

        const review = location.userReviews.id(reviewId);

        if (review.userId.toString() !== userId.toString()) {
            throw new Error('Not authorized to delete this review');
        }

        // Safely remove subdocument and recalculate total
        location.userReviews.pull(reviewId);
        location.totalReviews = location.userReviews.length;

        // If no reviews left, fallback averages to 0 (already handled by recalculateAverages)
        if (location.userReviews.length === 0) {
            await this.recalculateAverages(location);
        } else {
            await this.recalculateAverages(location);
        }

        await location.save();
        return location;
    }

    /**
     * Get all reviews for an OpenStreetMap or Profile ID
     * @param {string} locationId 
     */
    async getLocationReviews(locationId) {
        let query = {};
        if (mongoose.Types.ObjectId.isValid(locationId)) {
            query = { $or: [{ _id: locationId }, { detailedProfileId: locationId }] };
        } else {
            query = { osmId: locationId };
        }

        const location = await LocationReview.findOne(query).populate('userReviews.userId', 'firstName lastName role');
        return location;
    }

    /**
     * Toggle helpful vote on a specific review
     * @param {string} reviewId - The sub-document review ID
     * @param {string} userId - The user toggling the vote
     */
    async toggleHelpful(reviewId, userId) {
        // In the current schema, helpfulVotes is just a Number in the subdocument.
        // For a robust system, we should track WHO voted to prevent duplicates,
        // but following the current simple 'helpfulVotes: Number' implementation for Component 2.

        const location = await LocationReview.findOne({ 'userReviews._id': reviewId });
        if (!location) throw new AppError('Review not found', 404);

        const review = location.userReviews.id(reviewId);

        // Simple increment logic for now
        review.helpfulVotes = (review.helpfulVotes || 0) + 1;

        await location.save();
        return { helpfulVotes: review.helpfulVotes };
    }

    /**
     * Upload a photo for a specific review
     * @param {string} reviewId - The sub-document review ID
     * @param {string} userId - The user uploading the photo
     * @param {Object} file - Multer file object
     */
    async uploadReviewPhoto(reviewId, userId, file) {
        const location = await LocationReview.findOne({ 'userReviews._id': reviewId });
        if (!location) throw new AppError('Review not found', 404);

        const review = location.userReviews.id(reviewId);

        // Authorization check
        if (review.userId.toString() !== userId.toString()) {
            throw new AppError('You are not authorized to add photos to this review', 403);
        }

        const filename = `review-${reviewId}-${Date.now()}.${file.mimetype.split('/')[1]}`;
        const result = await uploadFile(filename, file.buffer, {
            mimeType: file.mimetype,
            uploadedBy: userId.toString(),
            reviewId: reviewId.toString(),
            type: 'review_photo'
        });

        const photoUrl = `/api/v1/locations/photos/${result.fileId}`;

        if (!review.review) review.review = {};
        if (!review.review.photos) review.review.photos = [];

        review.review.photos.push(photoUrl);

        await location.save();
        return review;
    }
}

module.exports = new ReviewService();
