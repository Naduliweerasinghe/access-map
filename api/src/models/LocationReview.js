'use strict';

const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    categoryRatings: {
        wheelchair: { type: Number, min: 1, max: 5 },
        visual: { type: Number, min: 1, max: 5 },
        hearing: { type: Number, min: 1, max: 5 },
        cognitive: { type: Number, min: 1, max: 5 }
    },
    customFeatureRatings: {
        type: Map,
        of: Number,
        default: {}
    },
    overallRating: {
        type: Number,
        min: 1,
        max: 5,
        required: true
    },
    review: {
        title: { type: String, trim: true },
        text: { type: String, trim: true },
        photos: [{ type: String }] // Array of Cloudinary URLs specific to this review
    },
    photoAnalyses: [{
        url: { type: String, trim: true },
        aiTags: [{ type: String, trim: true }],
        summary: { type: String, trim: true },
        confidence: { type: Number, min: 0, max: 1 },
        analyzedAt: { type: Date, default: Date.now }
    }],
    helpfulVotes: {
        type: Number,
        default: 0
    },
    votedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    reports: [{
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: { type: String, trim: true },
        createdAt: { type: Date, default: Date.now }
    }],
    isFlagged: { type: Boolean, default: false }
}, { timestamps: true });

const locationReviewSchema = new mongoose.Schema({
    // Basic Info
    locationName: {
        type: String,
        required: [true, 'Location name is required'],
        trim: true,
        index: true
    },
    osmId: {
        type: String,
        index: true
    },
    category: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    address: {
        type: String,
        required: true
    },
    coordinates: {
        type: {
            type: String,
            enum: ['Point'],
            default: 'Point'
        },
        coordinates: {
            type: [Number], // [longitude, latitude]
            required: true
        }
    },

    // Quick Accessibility Flags (Simple Yes/No)
    quickAccessibility: {
        hasRamp: { type: Boolean, default: false },
        hasElevator: { type: Boolean, default: false },
        hasAccessibleRestroom: { type: Boolean, default: false },
        hasAccessibleParking: { type: Boolean, default: false },
        hasWideEntrance: { type: Boolean, default: false },
        additionalFeatures: [{ type: String, trim: true }]
    },

    // Star Ratings (Aggregated from user reviews)
    ratings: {
        overall: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
        wheelchair: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
        visual: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
        hearing: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
        cognitive: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } }
    },

    // Photos uploaded directly to the location (lightweight)
    photos: [{
        url: { type: String, required: true },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        aiTags: [{ type: String }],  // e.g., ['ramp', 'wide_door', 'parking']
        analysis: {
            summary: { type: String, trim: true },
            confidence: { type: Number, min: 0, max: 1 },
            analyzedAt: { type: Date }
        },
        uploadedAt: { type: Date, default: Date.now }
    }],

    // Link to detailed profile
    detailedProfileId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AccessibilityProfile'  // Component 3
    },

    // Metadata
    addedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    totalReviews: {
        type: Number,
        default: 0
    },
    lastReviewDate: Date,

    // Embedded Array of Reviews
    userReviews: [reviewSchema]

}, { timestamps: true });

// GeoJSON indexing for near-me geospatial querying
locationReviewSchema.index({ coordinates: '2dsphere' });
locationReviewSchema.index({ locationName: 'text', category: 'text' });

module.exports = mongoose.model('LocationReview', locationReviewSchema);
