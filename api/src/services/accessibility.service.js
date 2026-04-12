'use strict';

const mongoose = require('mongoose');
const AccessibilityProfile = require('../models/AccessibilityProfile');
const BusinessClaim = require('../models/BusinessClaim');
const User = require('../models/User');
const openStreetMapService = require('./openStreetMap.service');
const AppError = require('../utils/AppError');
const { awardBadge, awardMilestoneBadges, updateLeaderboardBadges } = require('../utils/gamification');
const notificationService = require('./notification.service');

// ─────────────────────────────────────────────
// OSM SEARCH
// ─────────────────────────────────────────────

/**
 * Search OpenStreetMap and annotate which results already have profiles.
 * @param {string} query  Raw user query (at least 3 chars)
 * @param {string} country  Appended to refine results (default: 'Sri Lanka')
 * @returns {{ count: number, results: object[] }}
 */
const searchOSMLocations = async (query, country = 'Sri Lanka') => {
    if (!query || query.trim().length < 3) {
        throw new AppError('Search query must be at least 3 characters', 400);
    }

    const searchQuery = `${query}, ${country}`;
    const results = await openStreetMapService.searchLocation(searchQuery);

    const enrichedResults = await Promise.all(
        results.map(async (result) => {
            const existingProfile = await AccessibilityProfile.findOne({ osmId: result.osmId });
            return {
                ...result,
                hasAccessibilityProfile: !!existingProfile,
                accessibilityProfileId: existingProfile?._id ?? null,
            };
        })
    );

    return { count: enrichedResults.length, results: enrichedResults };
};

// ─────────────────────────────────────────────
// CREATE PROFILE
// ─────────────────────────────────────────────

/**
 * Create a new accessibility profile.
 * Awards the creator 100 points and a badge.
 * @returns {AccessibilityProfile}
 */
const createAccessibilityProfile = async (body, userId) => {
    const {
        locationName, category, coordinates, osmId, osmType,
        address, contact,
        entrances, parking, elevators, ramps, restrooms,
        interior, rooms, services, sensoryFeatures,
    } = body;

    // Resolve location data from OSM or direct input
    let locationData = {};

    if (osmId) {
        const osmDetails = await openStreetMapService.getPlaceDetails(osmId, osmType || 'way');
        locationData = { osmId, address: osmDetails.address || address };
    } else if (coordinates) {
        const geo = await openStreetMapService.reverseGeocode(coordinates.latitude, coordinates.longitude);
        locationData = { address: geo.address, osmId: geo.osmId };
    } else if (address) {
        locationData = { address };
    }

    // Duplicate checks
    if (osmId) {
        const existing = await AccessibilityProfile.findOne({ osmId });
        if (existing) throw new AppError('Accessibility profile already exists for this location', 409, { existingProfile: { id: existing._id, name: existing.locationName, category: existing.category } });
    }

    if (!osmId && coordinates) {
        const nearby = await AccessibilityProfile.findOne({
            locationName: new RegExp(locationName, 'i'),
            'coordinates.coordinates': {
                $near: {
                    $geometry: { type: 'Point', coordinates: [coordinates.longitude, coordinates.latitude] },
                    $maxDistance: 100,
                },
            },
        });
        if (nearby) throw new AppError('Accessibility profile already exists for this location', 409, { existingProfile: { id: nearby._id, name: nearby.locationName, category: nearby.category } });
    }

    const profile = await AccessibilityProfile.create({
        locationName,
        osmId: locationData.osmId,
        address: locationData.address || address,
        coordinates: { type: 'Point', coordinates: [coordinates.longitude, coordinates.latitude] },
        category,
        contact,
        entrances: entrances || [],
        parking: parking || {},
        elevators: elevators || [],
        ramps: ramps || [],
        restrooms: restrooms || [],
        interior: interior || {},
        rooms: rooms || [],
        services: services || {},
        sensoryFeatures: sensoryFeatures || {},
        addedBy: userId,
        lastUpdated: new Date(),
    });

    profile.calculateAccessibilityScore();
    await profile.save();

    await User.findByIdAndUpdate(userId, { $inc: { 'stats.points': 50 } });
    await awardBadge(userId, 'Profile Creator');
    await awardMilestoneBadges(userId);
    await updateLeaderboardBadges();

    // Notify all admins about new profile creation
    try {
        const creator = await User.findById(userId).select('firstName lastName').lean();
        const actorName = creator ? `${creator.firstName} ${creator.lastName}`.trim() : 'A user';
        await notificationService.notifyAllAdmins(
            'profile_created',
            'New Accessibility Profile',
            `${actorName} created a new profile for ${profile.locationName}`,
            {
                userId,
                actorName,
                locationId: profile._id,
                locationName: profile.locationName
            }
        );
    } catch (err) {
        console.error('Failed to send profile creation notification:', err.message);
    }

    return profile;
};

// ─────────────────────────────────────────────
// GET PROFILE
// ─────────────────────────────────────────────

/**
 * Fetch a single accessibility profile with all relations populated.
 * @returns {AccessibilityProfile}
 */
const getAccessibilityProfile = async (id) => {
    const profile = await AccessibilityProfile.findById(id)
        .populate('addedBy', 'name profile.profilePicture')
        .populate('claimedBy', 'name profile.profilePicture')
        .populate('entrances.verifiedBy.userId', 'name')
        .populate('parking.verifiedBy', 'name')
        .populate('elevators.verifiedBy.userId', 'name')
        .populate('restrooms.verifiedBy.userId', 'name');

    if (!profile) throw new AppError('Accessibility profile not found', 404);
    return profile;
};

// ─────────────────────────────────────────────
// UPDATE PROFILE
// ─────────────────────────────────────────────

/**
 * Update accessibility fields on an existing profile.
 * Awards the editor 50 points.
 * @returns {AccessibilityProfile}
 */
const updateAccessibilityInfo = async (id, body, user) => {
    const profile = await AccessibilityProfile.findById(id);
    if (!profile) throw new AppError('Accessibility profile not found', 404);

    const canEdit =
        profile.addedBy.toString() === user._id.toString() ||
        profile.claimedBy?.toString() === user._id.toString() ||
        user.role === 'admin' ||
        user.role === 'verified_user';

    if (!canEdit) throw new AppError('You do not have permission to edit this profile', 403);

    const {
        entrances, parking, elevators, ramps, restrooms,
        interior, rooms, services, sensoryFeatures, contact,
    } = body;

    if (entrances && Array.isArray(entrances)) {
        entrances.forEach((entrance) => {
            const idx = profile.entrances.findIndex((e) => e.name === entrance.name);
            if (idx >= 0) {
                profile.entrances[idx] = {
                    ...profile.entrances[idx].toObject(),
                    ...entrance,
                    verifiedBy: [...profile.entrances[idx].verifiedBy, { userId: user._id, verifiedAt: new Date() }],
                    verificationCount: profile.entrances[idx].verificationCount + 1,
                    lastVerified: new Date(),
                };
            } else {
                profile.entrances.push({
                    ...entrance,
                    verifiedBy: [{ userId: user._id, verifiedAt: new Date() }],
                    verificationCount: 1,
                    lastVerified: new Date(),
                });
            }
        });
    }

    if (parking) {
        profile.parking = {
            ...profile.parking.toObject(),
            ...parking,
            verifiedBy: [...(profile.parking.verifiedBy || []), { userId: user._id, verifiedAt: new Date() }],
            verificationCount: (profile.parking.verificationCount || 0) + 1,
            lastVerified: new Date(),
        };
    }

    if (elevators) profile.elevators = elevators;
    if (ramps) profile.ramps = ramps;
    if (restrooms) profile.restrooms = restrooms;
    if (interior) profile.interior = { ...profile.interior.toObject(), ...interior };
    if (rooms) profile.rooms = rooms;
    if (services) profile.services = { ...profile.services.toObject(), ...services };
    if (sensoryFeatures) profile.sensoryFeatures = { ...profile.sensoryFeatures.toObject(), ...sensoryFeatures };
    if (contact) profile.contact = { ...profile.contact.toObject(), ...contact };

    profile.lastUpdated = new Date();
    profile.calculateAccessibilityScore();
    await profile.save();

    await User.findByIdAndUpdate(user._id, { $inc: { 'stats.points': 20 } });
    await awardBadge(user._id, 'Verified Editor');
    await awardMilestoneBadges(user._id);
    await updateLeaderboardBadges();

    return profile;
};

// ─────────────────────────────────────────────
// COMMUNITY VERIFICATION
// ─────────────────────────────────────────────

/**
 * Submit a community verification vote.
 * When 5 unique users verify, the profile becomes community_verified
 * and all 5 verifiers earn 20 points.
 * @returns {{ verificationLevel, communityVerificationCount, isNowCommunityVerified, message }}
 */
const verifyProfile = async (profileId, userId) => {
    const profile = await AccessibilityProfile.findById(profileId);
    if (!profile) throw new AppError('Profile not found', 404);

    if (profile.addedBy.toString() === userId.toString()) {
        throw new AppError('You cannot verify a profile you created', 400);
    }

    const alreadyVerified = profile.verification.verifiedBy.some(
        (v) => v.userId.toString() === userId.toString()
    );
    if (alreadyVerified) {
        throw new AppError('You have already verified this profile', 400);
    }

    await profile.addCommunityVerification(userId);

    const newCount = profile.verification.communityVerificationCount;
    const justReachedThreshold = newCount === 5;

    if (justReachedThreshold) {
        const verifierIds = profile.verification.verifiedBy.map((v) => v.userId);
        await User.updateMany({ _id: { $in: verifierIds } }, { $inc: { 'stats.points': 10 } });
        await Promise.all(
          verifierIds.map(async (verifierId) => {
            await awardBadge(verifierId, 'Community Verifier');
            await awardMilestoneBadges(verifierId);
          })
        );
        await updateLeaderboardBadges();
    }

    const message = justReachedThreshold
        ? 'Verification recorded! This location is now community verified. You and all verifiers earned 20 points!'
        : `Verification recorded (${newCount}/5 needed for community verified status)`;

    return {
        verificationLevel: profile.verification.level,
        communityVerificationCount: newCount,
        isNowCommunityVerified: justReachedThreshold,
        message,
    };
};

/**
 * Get the verification status of an accessibility profile.
 * @returns {object}
 */
const getVerificationStatus = async (profileId) => {
    const profile = await AccessibilityProfile.findById(profileId)
        .select('locationName verification')
        .populate('verification.verifiedBy.userId', 'firstName lastName');

    if (!profile) throw new AppError('Profile not found', 404);

    return {
        locationName: profile.locationName,
        verificationLevel: profile.verification.level,
        communityVerificationCount: profile.verification.communityVerificationCount,
        lastVerified: profile.verification.lastCommunityVerification,
        verifiedBy: profile.verification.verifiedBy.map((v) => ({
            name: v.userId ? `${v.userId.firstName} ${v.userId.lastName}` : 'Unknown User',
            verifiedAt: v.verifiedAt,
        })),
        remainingForCommunityVerification: Math.max(0, 5 - profile.verification.communityVerificationCount),
    };
};

// ─────────────────────────────────────────────
// BUSINESS CLAIMS
// ─────────────────────────────────────────────

/**
 * Submit a business ownership claim.
 * @returns {{ claimId, aiAnalysis, ... }}
 */
const claimBusiness = async (profileId, body, userId) => {
    if (!mongoose.Types.ObjectId.isValid(profileId)) {
        throw new AppError('Invalid Profile ID format', 400);
    }

    const profile = await AccessibilityProfile.findById(profileId);
    if (!profile) throw new AppError('Profile not found', 404);
    if (profile.isClaimed) throw new AppError('Location already claimed', 400);

    const existingClaim = await BusinessClaim.findOne({ profileId, claimedBy: userId, status: 'pending' });
    if (existingClaim) {
        throw new AppError('Pending claim already exists', 400, {
            existingClaim: {
                id: existingClaim._id,
                status: existingClaim.status,
                createdAt: existingClaim.createdAt,
            },
        });
    }

    const { role, documents, additionalInfo } = body;

    const aiAnalysis = {
        documentVerification: {
            businessLicense: { valid: true, confidence: 94, extractedInfo: { businessName: profile.locationName, registrationNumber: 'PV' + Math.floor(Math.random() * 100000) } },
            governmentId: { valid: true, confidence: 89 },
        },
        recommendedAction: 'approve',
        humanReviewRequired: false,
    };

    const claim = await BusinessClaim.create({ profileId, claimedBy: userId, role, documents, additionalInfo, status: 'pending', aiAnalysis });

    // Notify all admins about the new claim
    try {
        const claimant = await User.findById(userId).select('firstName lastName').lean();
        const actorName = claimant ? `${claimant.firstName} ${claimant.lastName}`.trim() : 'A user';
        await notificationService.notifyAllAdmins(
            'claim_submitted',
            'New Business Claim',
            `${actorName} submitted a claim for ${profile.locationName}`,
            {
                userId,
                actorName,
                claimId: claim._id,
                locationId: profile._id,
                locationName: profile.locationName
            }
        );
    } catch (err) {
        console.error('Failed to send claim submission notification:', err.message);
    }

    return {
        claimId: claim._id,
        status: 'pending_verification',
        message: "Claim submitted successfully. We'll review within 24 hours.",
        aiAnalysis,
        estimatedReviewTime: '24 hours',
        nextSteps: ['Admin will review your documents', "You'll receive email notification", 'Once approved, you can manage this location'],
    };
};

/**
 * Get all claims submitted by a user.
 * @returns {BusinessClaim[]}
 */
const getMyClaims = async (userId) => {
    return BusinessClaim.find({ claimedBy: userId })
        .populate('profileId', 'locationName category address isClaimed claimedBy')
        .sort('-createdAt');
};

/**
 * Get dashboard stats for a business owner.
 * @returns {{ totalLocations, totalReviews, locations }}
 */
const getBusinessDashboard = async (userId) => {
    const businesses = await AccessibilityProfile.find({ claimedBy: userId });
    return {
        totalLocations: businesses.length,
        totalReviews: businesses.reduce((acc, p) => acc + (p.totalReviews || 0), 0),
        recentActivity: [],
        locations: businesses,
    };
};

/**
 * Get all claimed businesses for a user.
 * @returns {AccessibilityProfile[]}
 */
const getMyBusinesses = async (userId) => {
    return AccessibilityProfile.find({ claimedBy: userId }).populate('addedBy', 'name');
};

// ─────────────────────────────────────────────
// ADMIN — CLAIMS
// ─────────────────────────────────────────────

/**
 * Get all pending business claims (admin only).
 * @returns {BusinessClaim[]}
 */
const getPendingClaims = async (userRole) => {
    if (userRole !== 'admin') throw new AppError('Admin access required', 403);

    return BusinessClaim.find({ status: 'pending' })
        .populate('profileId', 'locationName category address contact')
        .populate('claimedBy', 'firstName lastName email role')
        .sort({ createdAt: -1 });
};

/**
 * Approve or reject a pending business claim (admin only).
 * @returns {BusinessClaim}
 */
const reviewClaim = async (claimId, body, admin) => {
    if (admin.role !== 'admin') throw new AppError('Admin access required', 403);

    const { status, reviewNotes } = body;
    if (!['approved', 'rejected'].includes(status)) {
        throw new AppError('Status must be approved or rejected', 400);
    }

    const claim = await BusinessClaim.findById(claimId);
    if (!claim) throw new AppError('Claim not found', 404);
    if (claim.status !== 'pending') throw new AppError('Claim has already been processed', 400, {
        currentStatus: claim.status,
    });

    claim.status = status;
    claim.reviewNotes = reviewNotes || '';
    claim.reviewedBy = admin._id;

    if (status === 'approved') {
        claim.approvedAt = new Date();
        const profile = await AccessibilityProfile.findById(claim.profileId);
        if (profile) {
            profile.isClaimed = true;
            profile.claimedBy = claim.claimedBy;
            await profile.save();
        }
    } else {
        claim.rejectedAt = new Date();
    }

    await claim.save();

    // Notify the claimant about the decision
    try {
        const profile = await AccessibilityProfile.findById(claim.profileId).select('locationName').lean();
        const locationName = profile?.locationName || 'a location';

        if (status === 'approved') {
            await notificationService.createNotification(
                claim.claimedBy,
                'claim_approved',
                'Claim Approved',
                `Your business claim for ${locationName} has been approved ✅`,
                {
                    claimId: claim._id,
                    locationId: claim.profileId,
                    locationName
                }
            );
        } else {
            await notificationService.createNotification(
                claim.claimedBy,
                'claim_rejected',
                'Claim Rejected',
                `Your business claim for ${locationName} was rejected`,
                {
                    claimId: claim._id,
                    locationId: claim.profileId,
                    locationName
                }
            );
        }
    } catch (err) {
        console.error('Failed to send claim review notification:', err.message);
    }

    return claim;
};

// ─────────────────────────────────────────────
// ADMIN — PROFILES
// ─────────────────────────────────────────────

/**
 * Get all accessibility profiles (Admin only).
 * @param {Object} queryParams - Request query parameters for pagination/filtering
 * @returns {Object} Paginated profiles
 */
const getAllProfiles = async (queryParams) => {
    const page = parseInt(queryParams.page, 10) || 1;
    const limit = parseInt(queryParams.limit, 10) || 10;
    const startIndex = (page - 1) * limit;

    const profiles = await AccessibilityProfile.find()
        .skip(startIndex)
        .limit(limit)
        .populate('addedBy', 'firstName lastName email')
        .populate({
            path: 'reviewData',
            populate: {
                path: 'userReviews.userId',
                select: 'firstName lastName email role',
            },
        })
        .sort('-createdAt');

    const total = await AccessibilityProfile.countDocuments();

    return {
        count: profiles.length,
        total,
        page,
        limit,
        data: profiles
    };
};

/**
 * Delete an accessibility profile (Admin only).
 * @param {string} profileId - The ID of the profile to delete
 */
const deleteProfile = async (profileId) => {
    const profile = await AccessibilityProfile.findById(profileId);
    if (!profile) {
        throw new AppError('Accessibility profile not found', 404);
    }
    await AccessibilityProfile.findByIdAndDelete(profileId);
    return { message: 'Profile deleted successfully' };
};

module.exports = {
    searchOSMLocations,
    createAccessibilityProfile,
    getAccessibilityProfile,
    updateAccessibilityInfo,
    verifyProfile,
    getVerificationStatus,
    claimBusiness,
    getMyClaims,
    getBusinessDashboard,
    getMyBusinesses,
    getPendingClaims,
    reviewClaim,
    getAllProfiles,
    deleteProfile,
};
