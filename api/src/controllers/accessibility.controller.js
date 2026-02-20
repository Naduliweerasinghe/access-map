const AccessibilityProfile = require('../models/AccessibilityProfile');
const openStreetMapService = require('../services/openStreetMap.service');
const User = require('../models/User');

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
            const osmDetails = await openStreetMapService.getPlaceDetails(osmId);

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
                existingProfile: {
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
            profile: accessibilityProfile
        });

    } catch (error) {
        console.error('Error creating accessibility profile:', error);

        // Handle specific errors
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'A profile with this OSM ID already exists'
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
                message: 'Search query must be at least 3 characters'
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
            count: enrichedResults.length,
            results: enrichedResults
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
            profile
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
                message: 'Accessibility profile not found'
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
                message: 'You do not have permission to edit this profile'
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
            profile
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
 * @route   POST /api/accessibility/:id/verify
 * @desc    Verify accessibility information
 * @access  Private
 */
exports.verifyAccessibilityInfo = async (req, res) => {
    try {
        const { section, confirmed } = req.body;  // section: 'entrances', 'parking', etc.

        const profile = await AccessibilityProfile.findById(req.params.id);

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: 'Accessibility profile not found'
            });
        }

        // Add verification
        await profile.addCommunityVerification(req.user._id);

        // Award points
        await User.findByIdAndUpdate(req.user._id, {
            $inc: { 'stats.points': 20 }  // 20 points for verification
        });

        res.status(200).json({
            success: true,
            message: 'Information verified successfully',
            verification: {
                level: profile.verification.level,
                count: profile.verification.communityVerificationCount
            }
        });

    } catch (error) {
        console.error('Error verifying information:', error);
        res.status(500).json({
            success: false,
            message: 'Error verifying information',
            error: error.message
        });
    }
};
