'use strict';

const LocationReview = require('../models/LocationReview');
const User = require('../models/User');
const mongoose = require('mongoose');
const { uploadFile, downloadFile } = require('../config/gridfs');
const AppError = require('../utils/AppError');
const gamification = require('../utils/gamification');
const notificationService = require('./notification.service');
const { analyzePhotoBuffer } = require('./photoAnalysis.service');

const streamToBuffer = (stream) =>
    new Promise((resolve, reject) => {
        const chunks = [];
        stream.on('data', (chunk) => chunks.push(chunk));
        stream.on('error', reject);
        stream.on('end', () => resolve(Buffer.concat(chunks)));
    });

/**
 * Recalculates the average stars across the LocationReview model based on embedded userReviews
 * and strictly synchronizes the caches back to the master AccessibilityProfile
 * @param {Object} location - The LocationReview mongoose document
 */
const recalculateAverages = async (location) => {
    const AccessibilityProfile = require('../models/AccessibilityProfile');

    if (!location.userReviews || location.userReviews.length === 0) {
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
            if (rev.overallRating) {
                sums.overall += rev.overallRating;
                counts.overall++;
            }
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

    if (location.detailedProfileId) {
        const profile = await AccessibilityProfile.findById(location.detailedProfileId);
        if (profile) {
            profile.communityRatings = location.ratings;
            profile.totalReviews = location.totalReviews || 0;
            await profile.save();
        }
    }
};

/**
 * Add a review to a location (creates the location if it doesn't exist via OSM)
 * @param {string} userId - The ID of the authenticated user
 * @param {Object} data - The review data payload
 * @returns {Promise<Object>} The updated LocationReview document
 */
const addReview = async (userId, data) => {
    const { locationId, overallRating, categoryRatings, customFeatureRatings, review } = data;
    let location = null;

    if (mongoose.Types.ObjectId.isValid(locationId)) {
        location = await LocationReview.findById(locationId);
        if (!location) {
            location = await LocationReview.findOne({ detailedProfileId: locationId });
        }
    } else {
        location = await LocationReview.findOne({ osmId: locationId });
    }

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
            throw new AppError('Location has no Accessibility Profile yet. Please add it as an accessibility location first.', 404);
        }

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

    const newReview = {
        userId,
        overallRating,
        categoryRatings: categoryRatings || {},
        customFeatureRatings: customFeatureRatings || {},
        review: review || {}
    };

    const isFirstReview = location.totalReviews === 0;
    const hasDiverseNeeds = newReview.categoryRatings && ['wheelchair','visual','hearing','cognitive']
      .every((key) => newReview.categoryRatings[key] !== undefined && newReview.categoryRatings[key] !== null);

    location.userReviews.push(newReview);
    location.totalReviews = location.userReviews.length;
    location.lastReviewDate = new Date();

    await recalculateAverages(location);
    await location.save();

    await gamification.awardPoints(userId, 'review');
    if (isFirstReview) {
        await gamification.awardPoints(userId, 'first_review_place');
    }
    if (hasDiverseNeeds) {
        await User.findByIdAndUpdate(userId, { $inc: { 'stats.diverseNeedsReviewed': 1 } });
    }

    // Notify business owner if the location is claimed
    try {
        const AccessibilityProfile = require('../models/AccessibilityProfile');
        const profile = location.detailedProfileId
            ? await AccessibilityProfile.findById(location.detailedProfileId)
            : null;
        if (profile && profile.claimedBy) {
            const reviewer = await User.findById(userId).select('firstName lastName').lean();
            const actorName = reviewer ? `${reviewer.firstName} ${reviewer.lastName}`.trim() : 'Someone';
            await notificationService.createNotification(
                profile.claimedBy,
                'review_received',
                'New Review',
                `${actorName} left a ${overallRating}★ review on ${location.locationName}`,
                {
                    userId,
                    actorName,
                    locationId: profile._id,
                    locationName: location.locationName
                }
            );
        }
    } catch (err) {
        console.error('Failed to send review notification:', err.message);
    }

    return location;
};

/**
 * Updates an existing review
 * @param {string} reviewId - The ID of the embedded userReview
 * @param {string} userId - Auth user ID for verification
 * @param {Object} data - Update payload
 */
const updateReview = async (reviewId, userId, data) => {
    const location = await LocationReview.findOne({ 'userReviews._id': reviewId });
    if (!location) {
        throw new AppError('Review not found', 404);
    }

    const review = location.userReviews.id(reviewId);
    if (review.userId.toString() !== userId.toString()) {
        throw new AppError('Not authorized to update this review', 403);
    }

    if (data.overallRating !== undefined) review.overallRating = data.overallRating;
    if (data.categoryRatings) {
        review.categoryRatings = { ...review.categoryRatings, ...data.categoryRatings };
    }
    if (data.review) {
        if (data.review.title !== undefined) review.review.title = data.review.title;
        if (data.review.text !== undefined) review.review.text = data.review.text;
    }

    await recalculateAverages(location);
    await location.save();
    return location;
};

/**
 * Deletes an existing review
 * @param {string} reviewId - The ID of the embedded userReview
 * @param {string} userId - Auth user ID for verification
 */
const deleteReview = async (reviewId, userId) => {
    const location = await LocationReview.findOne({ 'userReviews._id': reviewId });
    if (!location) {
        throw new AppError('Review not found', 404);
    }

    const review = location.userReviews.id(reviewId);
    if (review.userId.toString() !== userId.toString()) {
        throw new AppError('Not authorized to delete this review', 403);
    }

    location.userReviews.pull(reviewId);
    location.totalReviews = location.userReviews.length;

    await recalculateAverages(location);
    await location.save();
    return location;
};

/**
 * Get all reviews for an OpenStreetMap or Profile ID
 * @param {string} locationId 
 */
const getLocationReviews = async (locationId) => {
    let query = {};
    if (mongoose.Types.ObjectId.isValid(locationId)) {
        query = { $or: [{ _id: locationId }, { detailedProfileId: locationId }] };
    } else {
        query = { osmId: locationId };
    }

    return await LocationReview.findOne(query).populate('userReviews.userId', 'firstName lastName role');
};

/**
 * Toggle helpful vote on a specific review
 * @param {string} reviewId - The sub-document review ID
 * @param {string} userId - The user toggling the vote
 */
const toggleHelpful = async (reviewId, userId) => {
    const location = await LocationReview.findOne({ 'userReviews._id': reviewId });
    if (!location) throw new AppError('Review not found', 404);

    const review = location.userReviews.id(reviewId);
    
    if (!review.votedBy) review.votedBy = [];
    
    const votedIndex = review.votedBy.findIndex(id => id.toString() === userId.toString());
    
    if (votedIndex > -1) {
        // Unvote
        review.votedBy.splice(votedIndex, 1);
        review.helpfulVotes = Math.max(0, (review.helpfulVotes || 1) - 1);
    } else {
        // Vote
        review.votedBy.push(userId);
        review.helpfulVotes = (review.helpfulVotes || 0) + 1;
        
        // Award points to the reviewer if receiving a vote
        await gamification.awardPoints(review.userId, 'helpful_vote');
    }

    await location.save();
    return { helpfulVotes: review.helpfulVotes, isVoted: votedIndex === -1 };
};

/**
 * Report a review for inaccurate or inappropriate content
 * @param {string} reviewId 
 * @param {string} userId 
 * @param {string} reason 
 */
const reportReview = async (reviewId, userId, reason) => {
    const location = await LocationReview.findOne({ 'userReviews._id': reviewId });
    if (!location) throw new AppError('Review not found', 404);

    const review = location.userReviews.id(reviewId);
    
    if (!review.reports) review.reports = [];
    
    // Check if already reported by this user
    const alreadyReported = review.reports.some(r => r.userId.toString() === userId.toString());
    if (alreadyReported) throw new AppError('You have already reported this review', 400);

    review.reports.push({ userId, reason });
    
    // If it reaches a threshold (e.g. 3 reports), flag it automatically
    if (review.reports.length >= 3) {
        review.isFlagged = true;
    }

    await location.save();
    await gamification.awardPoints(review.userId, 'helpful_vote');

    // Notify the review author about the helpful vote
    try {
        await notificationService.createNotification(
            review.userId,
            'review_helpful',
            'Helpful Vote',
            `Your review on ${location.locationName} received a helpful vote!`,
            { userId, locationName: location.locationName }
        );
    } catch (err) {
        console.error('Failed to send helpful vote notification:', err.message);
    }

    return { helpfulVotes: review.helpfulVotes };
};

/**
 * Upload a photo for a specific review
 * @param {string} reviewId - The sub-document review ID
 * @param {string} userId - The user uploading the photo
 * @param {Object} file - Multer file object
 */
const uploadReviewPhoto = async (reviewId, userId, file) => {
    const location = await LocationReview.findOne({ 'userReviews._id': reviewId });
    if (!location) throw new AppError('Review not found', 404);

    const review = location.userReviews.id(reviewId);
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
    const analysis = await analyzePhotoBuffer(file.buffer, {
        filename,
        mimeType: file.mimetype
    });

    if (!review.review) review.review = {};
    if (!review.review.photos) review.review.photos = [];
    if (!review.photoAnalyses) review.photoAnalyses = [];

    review.review.photos.push(photoUrl);
    review.photoAnalyses.push({
        url: photoUrl,
        aiTags: analysis.tags,
        summary: analysis.summary,
        confidence: analysis.confidence,
        analyzedAt: analysis.analyzedAt
    });

    await location.save();
    await gamification.awardPoints(userId, 'photo');
    return review;
};

/**
 * Re-run AI photo analysis for an existing review photo.
 * @param {string} reviewId
 * @param {string} userId
 * @param {string} fileId
 */
const analyzeReviewPhoto = async (reviewId, userId, fileId) => {
    const location = await LocationReview.findOne({ 'userReviews._id': reviewId });
    if (!location) throw new AppError('Review not found', 404);

    const review = location.userReviews.id(reviewId);
    if (review.userId.toString() !== userId.toString()) {
        throw new AppError('You are not authorized to analyze this review photo', 403);
    }

    const fileObj = await downloadFile(fileId);
    if (!fileObj) throw new AppError('Photo not found', 404);

    const buffer = await streamToBuffer(fileObj.stream);
    const analysis = await analyzePhotoBuffer(buffer, {
        filename: fileObj.filename,
        mimeType: fileObj.mimeType
    });

    const targetUrl = `/api/v1/locations/photos/${fileId}`;
    if (!review.review?.photos?.includes(targetUrl)) {
        throw new AppError('Photo is not linked to this review', 404);
    }

    if (!review.photoAnalyses) review.photoAnalyses = [];
    const existing = review.photoAnalyses.find((item) => item.url === targetUrl);
    if (existing) {
        existing.aiTags = analysis.tags;
        existing.summary = analysis.summary;
        existing.confidence = analysis.confidence;
        existing.analyzedAt = analysis.analyzedAt;
    } else {
        review.photoAnalyses.push({
            url: targetUrl,
            aiTags: analysis.tags,
            summary: analysis.summary,
            confidence: analysis.confidence,
            analyzedAt: analysis.analyzedAt
        });
    }

    await location.save();
    return {
        review,
        analysis
    };
};

/**
 * Get all recent reviews across all locations
 */
const getAllReviews = async () => {
    return await LocationReview.aggregate([
        { $unwind: '$userReviews' },
        { $sort: { 'userReviews.createdAt': -1 } },
        { $limit: 20 },
        {
            $lookup: {
                from: 'users',
                localField: 'userReviews.userId',
                foreignField: '_id',
                as: 'user'
            }
        },
        { $unwind: '$user' },
        {
            $project: {
                _id: '$userReviews._id',
                locationId: '$_id',
                locationName: 1,
                address: 1,
                overallRating: '$userReviews.overallRating',
                categoryRatings: '$userReviews.categoryRatings',
                review: '$userReviews.review',
                photoAnalyses: '$userReviews.photoAnalyses',
                helpfulVotes: '$userReviews.helpfulVotes',
                createdAt: '$userReviews.createdAt',
                user: {
                    _id: '$user._id',
                    firstName: '$user.firstName',
                    lastName: '$user.lastName',
                    name: '$user.name',
                    avatar: '$user.avatar',
                    isExpert: '$user.isExpert'
                }
            }
        }
    ]);
};

module.exports = {
    addReview,
    updateReview,
    deleteReview,
    getLocationReviews,
    getAllReviews,
    toggleHelpful,
    reportReview,
    uploadReviewPhoto,
    analyzeReviewPhoto
};
