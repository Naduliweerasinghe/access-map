const AccessibilityProfile = require('../models/AccessibilityProfile');
const openStreetMapService = require('../services/openStreetMap.service');
const User = require('../models/User');
const BusinessClaim = require('../models/BusinessClaim');

/**
 * @route   POST /api/accessibility
 * @desc    Create a new accessibility profile for a location
 * @access  Private
 * 
 * WORKFLOW:
 * 1. User provides location name or coordinates
 * 2. System searches OpenStreetMap for location
 * 3. User selects correct location from results
 * 4. User adds accessibility details
 * 5. Profile is created
 */
exports.createAccessibilityProfile = async (req, res) => {
    try {
        const {
            locationName,
            category,
            coordinates,  // { latitude, longitude }
            osmId,        // Optional: If user selected from OSM search
            osmType,      // Optional: N, W, R
            address,      // Optional: User can override
            contact,
            // Accessibility features
            entrances,
            parking,
            elevators,
            ramps,
            restrooms,
            interior,
            rooms,
            services,
            sensoryFeatures
        } = req.body;

        // Step 1: Get location data from OpenStreetMap
        let locationData = {};

        if (osmId) {
            // User selected a location from OSM search results
            console.log('Fetching OSM location details...');
            const osmDetails = await openStreetMapService.getPlaceDetails(osmId, osmType || 'way');

            locationData = {
                osmId: osmId,
                address: osmDetails.address || address
            };
        } else if (coordinates) {
            // User provided coordinates, do reverse geocoding
            console.log('Reverse geocoding coordinates...');
            const reverseGeocode = await openStreetMapService.reverseGeocode(
                coordinates.latitude,
                coordinates.longitude
            );

            locationData = {
                address: reverseGeocode.address,
                osmId: reverseGeocode.osmId
            };
        } else if (address) {
            // User provided address manually
            locationData = { address };
        }

        // Step 2: Check if profile already exists
        let existingProfile = null;
        if (osmId) {
            existingProfile = await AccessibilityProfile.findOne({ osmId: osmId });
        }

        if (!existingProfile && coordinates) {
            existingProfile = await AccessibilityProfile.findOne({
                locationName: new RegExp(locationName, 'i'),
                'coordinates.coordinates': {
                    $near: {
                        $geometry: {
                            type: 'Point',
                            coordinates: [coordinates.longitude, coordinates.latitude]
                        },
                        $maxDistance: 100  // 100 meters
                    }
                }
            });
        }

        if (existingProfile) {
            return res.status(409).json({
                success: false,
                message: 'Accessibility profile already exists for this location',
                error: 'Conflict',
                data: {
                    id: existingProfile._id,
                    name: existingProfile.locationName,
                    category: existingProfile.category
                }
            });
        }

        // Step 3: Create accessibility profile
        const accessibilityProfile = await AccessibilityProfile.create({
            locationName,
            osmId: locationData.osmId,
            address: locationData.address || address,
            coordinates: {
                type: 'Point',
                coordinates: [coordinates.longitude, coordinates.latitude]  // [lng, lat]
            },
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
            addedBy: req.user._id,
            lastUpdated: new Date()
        });

        // Step 4: Calculate initial accessibility score
        accessibilityProfile.calculateAccessibilityScore();
        await accessibilityProfile.save();

        // Step 5: Award points to user
        await User.findByIdAndUpdate(req.user._id, {
            $inc: { 'stats.points': 100 }  // 100 points for adding location
        });

        res.status(201).json({
            success: true,
            message: 'Accessibility profile created successfully',
            data: accessibilityProfile
        });

    } catch (error) {
        console.error('Error creating accessibility profile:', error);

        // Handle specific errors
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Action failed',
                error: 'A profile with this OSM ID already exists'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Error creating accessibility profile',
            error: error.message
        });
    }
};

/**
 * @route   GET /api/accessibility/search-osm
 * @desc    Search for locations in OpenStreetMap
 * @access  Public
 * @query   q (search query), country (optional)
 * 
 * EXAMPLE: GET /api/accessibility/search-osm?q=SLIIT Malabe
 */
exports.searchOSMLocations = async (req, res) => {
    try {
        const { q, country = 'Sri Lanka' } = req.query;

        if (!q || q.trim().length < 3) {
            return res.status(400).json({
                success: false,
                message: 'Action failed',
                error: 'Search query must be at least 3 characters'
            });
        }

        // Add country to search query for better results
        const searchQuery = `${q}, ${country}`;

        console.log(`Searching OSM for: ${searchQuery}`);
        const results = await openStreetMapService.searchLocation(searchQuery);

        // Check which locations already have accessibility profiles
        const enrichedResults = await Promise.all(
            results.map(async (result) => {
                const existingProfile = await AccessibilityProfile.findOne({
                    osmId: result.osmId
                });

                return {
                    ...result,
                    hasAccessibilityProfile: !!existingProfile,
                    accessibilityProfileId: existingProfile?._id
                };
            })
        );

        res.status(200).json({
            success: true,
            message: 'Search successful',
            data: {
                count: enrichedResults.length,
                results: enrichedResults
            }
        });

    } catch (error) {
        console.error('Error searching OSM:', error);
        res.status(500).json({
            success: false,
            message: 'Error searching locations',
            error: error.message
        });
    }
};

/**
 * @route   GET /api/accessibility/:id
 * @desc    Get detailed accessibility profile for a location
 * @access  Public
 */
exports.getAccessibilityProfile = async (req, res) => {
    try {
        const profile = await AccessibilityProfile.findById(req.params.id)
            .populate('addedBy', 'name profile.profilePicture')
            .populate('claimedBy', 'name profile.profilePicture')
            .populate('entrances.verifiedBy.userId', 'name')
            .populate('parking.verifiedBy', 'name')
            .populate('elevators.verifiedBy.userId', 'name')
            .populate('restrooms.verifiedBy.userId', 'name');

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: 'Accessibility profile not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Profile retrieved successfully',
            data: profile
        });

    } catch (error) {
        console.error('Error fetching accessibility profile:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching accessibility profile',
            error: error.message
        });
    }
};

/**
 * @route   PUT /api/accessibility/:id
 * @desc    Update accessibility information for a location
 * @access  Private
 */
exports.updateAccessibilityInfo = async (req, res) => {
    try {
        const profile = await AccessibilityProfile.findById(req.params.id);

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: 'Action failed',
                error: 'Accessibility profile not found'
            });
        }

        // Check permissions
        const canEdit =
            profile.addedBy.toString() === req.user._id.toString() ||
            profile.claimedBy?.toString() === req.user._id.toString() ||
            req.user.role === 'admin' ||
            req.user.role === 'verified_user';

        if (!canEdit) {
            return res.status(403).json({
                success: false,
                message: 'Action failed',
                error: 'You do not have permission to edit this profile'
            });
        }

        // Update fields
        const {
            entrances,
            parking,
            elevators,
            ramps,
            restrooms,
            interior,
            rooms,
            services,
            sensoryFeatures,
            contact
        } = req.body;

        // Update only provided fields
        if (entrances) {
            // If adding new entrance
            if (Array.isArray(entrances)) {
                entrances.forEach(entrance => {
                    const existingIndex = profile.entrances.findIndex(
                        e => e.name === entrance.name
                    );

                    if (existingIndex >= 0) {
                        // Update existing entrance
                        profile.entrances[existingIndex] = {
                            ...profile.entrances[existingIndex].toObject(),
                            ...entrance,
                            verifiedBy: [
                                ...profile.entrances[existingIndex].verifiedBy,
                                { userId: req.user._id, verifiedAt: new Date() }
                            ],
                            verificationCount: profile.entrances[existingIndex].verificationCount + 1,
                            lastVerified: new Date()
                        };
                    } else {
                        // Add new entrance
                        profile.entrances.push({
                            ...entrance,
                            verifiedBy: [{ userId: req.user._id, verifiedAt: new Date() }],
                            verificationCount: 1,
                            lastVerified: new Date()
                        });
                    }
                });
            }
        }

        if (parking) {
            profile.parking = {
                ...profile.parking.toObject(),
                ...parking,
                verifiedBy: [
                    ...(profile.parking.verifiedBy || []),
                    { userId: req.user._id, verifiedAt: new Date() }
                ],
                verificationCount: (profile.parking.verificationCount || 0) + 1,
                lastVerified: new Date()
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

        // Recalculate accessibility score
        profile.calculateAccessibilityScore();
        await profile.save();

        // Award points to user
        await User.findByIdAndUpdate(req.user._id, {
            $inc: { 'stats.points': 50 }  // 50 points for updating
        });

        res.status(200).json({
            success: true,
            message: 'Accessibility information updated successfully',
            data: profile
        });

    } catch (error) {
        console.error('Error updating accessibility profile:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating accessibility profile',
            error: error.message
        });
    }
};

/**
 * @route   POST /api/accessibility/:id/claim
 * @desc    Claim a business location
 * @access  Private
 */
exports.claimBusiness = async (req, res) => {
    try {
        const profileId = req.params.id;
        const { role, documents, additionalInfo } = req.body;

        // Ensure ID is valid Mongo ObjectId first before attempting DB queries
        const mongoose = require('mongoose');
        if (!mongoose.Types.ObjectId.isValid(profileId)) {
            return res.status(400).json({ success: false, message: 'Invalid Profile ID format' });
        }

        const profile = await AccessibilityProfile.findById(profileId);
        if (!profile) {
            return res.status(404).json({ success: false, message: 'Profile not found' });
        }

        if (profile.isClaimed) {
            return res.status(400).json({ success: false, message: 'Location already claimed' });
        }

        // Check if there is already a pending claim by this user for this profile
        const existingClaim = await BusinessClaim.findOne({ profileId, claimedBy: req.user._id, status: 'pending' });
        if (existingClaim) {
            return res.status(400).json({ success: false, message: 'Pending claim already exists' });
        }

        // Mock AI analysis for now as per instructions
        const aiAnalysis = {
            documentVerification: {
                businessLicense: {
                    valid: true,
                    confidence: 94,
                    extractedInfo: {
                        businessName: profile.locationName,
                        registrationNumber: "PV" + Math.floor(Math.random() * 100000),
                        ownerName: req.user.name || "Unknown"
                    }
                },
                governmentId: {
                    valid: true,
                    confidence: 89
                }
            },
            recommendedAction: "approve",
            humanReviewRequired: false
        };

        const claim = await BusinessClaim.create({
            profileId,
            claimedBy: req.user._id,
            role,
            documents,
            additionalInfo,
            status: 'pending',
            aiAnalysis
        });

        res.status(201).json({
            success: true,
            claimId: claim._id,
            status: "pending_verification",
            message: "Claim submitted successfully. We'll review within 24 hours.",
            aiAnalysis,
            estimatedReviewTime: "24 hours",
            nextSteps: [
                "Admin will review your documents",
                "You'll receive email notification",
                "Once approved, you can manage this location"
            ]
        });
    } catch (error) {
        console.error('Error claiming business:', error);
        res.status(500).json({ success: false, message: 'Error submitting claim request', error: error.message });
    }
};

/**
 * @route   GET /api/accessibility/business/dashboard
 * @desc    Get business analytics dashboard
 * @access  Private (Business owners)
 */
exports.getBusinessDashboard = async (req, res) => {
    try {
        const businesses = await AccessibilityProfile.find({ claimedBy: req.user._id });

        const totalLocations = businesses.length;
        const totalReviews = businesses.reduce((acc, profile) => acc + (profile.totalReviews || 0), 0);

        res.status(200).json({
            success: true,
            data: {
                totalLocations,
                totalReviews,
                recentActivity: [],
                locations: businesses
            }
        });
    } catch (error) {
        console.error('Error fetching business dashboard:', error);
        res.status(500).json({ success: false, message: 'Error fetching dashboard', error: error.message });
    }
};

/**
 * @route   GET /api/accessibility/business/mine
 * @desc    Get all claimed locations
 * @access  Private (Business owners)
 */
exports.getMyBusinesses = async (req, res) => {
    try {
        const businesses = await AccessibilityProfile.find({ claimedBy: req.user._id })
            .populate('addedBy', 'name');

        res.status(200).json({
            success: true,
            count: businesses.length,
            data: businesses
        });
    } catch (error) {
        console.error('Error fetching user businesses:', error);
        res.status(500).json({ success: false, message: 'Error fetching businesses', error: error.message });
    }
};

/**
 * @route   GET /api/accessibility/admin/claims/pending
 * @desc    Get all pending business claims (Admin only)
 * @access  Private (Admin only)
 */
exports.getPendingClaims = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }

        const claims = await BusinessClaim.find({ status: 'pending' })
            .populate('profileId', 'locationName category address contact')
            .populate('claimedBy', 'firstName lastName email');

        res.status(200).json({
            success: true,
            count: claims.length,
            data: claims
        });
    } catch (error) {
        console.error('Error fetching pending claims:', error);
        res.status(500).json({ success: false, message: 'Error fetching claims', error: error.message });
    }
};

/**
 * @route   POST /api/accessibility/admin/claims/:claimId/review
 * @desc    Approve or reject a business claim (Admin only)
 * @access  Private (Admin only)
 */
exports.reviewClaim = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }

        const { status, reviewNotes } = req.body;

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Status must be approved or rejected' });
        }

        const claim = await BusinessClaim.findById(req.params.claimId);
        if (!claim) {
            return res.status(404).json({ success: false, message: 'Claim not found' });
        }

        if (claim.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Claim has already been processed' });
        }

        claim.status = status;
        claim.reviewNotes = reviewNotes || '';
        claim.reviewedBy = req.user._id;

        if (status === 'approved') {
            claim.approvedAt = new Date();

            // Update the accessibility profile to officially assign the business owner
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

        res.status(200).json({
            success: true,
            message: `Claim successfully ${status}`,
            data: claim
        });
    } catch (error) {
        console.error('Error reviewing claim:', error);
        res.status(500).json({ success: false, message: 'Error reviewing claim', error: error.message });
    }
};

/**
 * @route   POST /api/v1/accessibility/:id/verify
 * @desc    Submit a community verification for an accessibility profile.
 *          When 5 unique users verify, the profile becomes 'community_verified'
 *          and each verifier earns 20 points.
 * @access  Private
 */
exports.verifyProfile = async (req, res) => {
    try {
        const profile = await AccessibilityProfile.findById(req.params.id);
        if (!profile) {
            return res.status(404).json({ success: false, message: 'Profile not found' });
        }

        // Prevent the profile creator from self-verifying
        if (profile.addedBy.toString() === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: 'You cannot verify a profile you created'
            });
        }

        // Prevent duplicate verifications from the same user
        const alreadyVerified = profile.verification.verifiedBy.some(
            v => v.userId.toString() === req.user._id.toString()
        );
        if (alreadyVerified) {
            return res.status(400).json({
                success: false,
                message: 'You have already verified this profile'
            });
        }

        // Record the verification
        await profile.addCommunityVerification(req.user._id);

        const newCount = profile.verification.communityVerificationCount;
        const justReachedThreshold = newCount === 5;

        // Award 20 points to every verifier when the 5th verification is cast
        if (justReachedThreshold) {
            const verifierIds = profile.verification.verifiedBy.map(v => v.userId);
            await User.updateMany(
                { _id: { $in: verifierIds } },
                { $inc: { 'stats.points': 20 } }
            );
        }

        return res.status(200).json({
            success: true,
            message: justReachedThreshold
                ? 'Verification recorded! This location is now community verified. You and all verifiers earned 20 points!'
                : `Verification recorded (${newCount}/5 needed for community verified status)`,
            data: {
                verificationLevel: profile.verification.level,
                communityVerificationCount: newCount,
                isNowCommunityVerified: justReachedThreshold
            }
        });
    } catch (error) {
        console.error('Error verifying profile:', error);
        res.status(500).json({ success: false, message: 'Error submitting verification', error: error.message });
    }
};

/**
 * @route   GET /api/v1/accessibility/:id/verification
 * @desc    Get the verification status of an accessibility profile.
 * @access  Public
 */
exports.getVerificationStatus = async (req, res) => {
    try {
        const profile = await AccessibilityProfile.findById(req.params.id)
            .select('locationName verification')
            .populate('verification.verifiedBy.userId', 'firstName lastName');

        if (!profile) {
            return res.status(404).json({ success: false, message: 'Profile not found' });
        }

        return res.status(200).json({
            success: true,
            data: {
                locationName: profile.locationName,
                verificationLevel: profile.verification.level,
                communityVerificationCount: profile.verification.communityVerificationCount,
                lastVerified: profile.verification.lastCommunityVerification,
                verifiedBy: profile.verification.verifiedBy.map(v => ({
                    name: v.userId
                        ? `${v.userId.firstName} ${v.userId.lastName}`
                        : 'Unknown User',
                    verifiedAt: v.verifiedAt
                })),
                remainingForCommunityVerification:
                    Math.max(0, 5 - profile.verification.communityVerificationCount)
            }
        });
    } catch (error) {
        console.error('Error getting verification status:', error);
        res.status(500).json({ success: false, message: 'Error retrieving verification status', error: error.message });
    }
};
