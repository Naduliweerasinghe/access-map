const Joi = require('joi');
const validate = require('../middleware/validate');

const VALID_CATEGORIES = [
    'university', 'school', 'hospital', 'restaurant', 'cafe',
    'shopping_mall', 'office', 'hotel', 'bank', 'government_office',
    'library', 'museum', 'theater', 'sports_facility', 'park',
    'transit_station', 'other'
];

const addressSchema = Joi.object({
    street: Joi.string().trim().max(200).optional(),
    city: Joi.string().trim().max(100).optional(),
    district: Joi.string().trim().max(100).optional(),
    province: Joi.string().trim().max(100).optional(),
    postalCode: Joi.string().trim().max(20).optional(),
    country: Joi.string().trim().max(100).optional(),
}).unknown(false);

const contactSchema = Joi.object({
    phone: Joi.string().trim().max(30).optional(),
    email: Joi.string().trim().email().max(200).optional(),
    website: Joi.string().trim().uri().max(500).optional(),
}).unknown(false);

const entrancesSchema = Joi.array().items(
    Joi.object({
        name: Joi.string().trim().max(200).required(),
        entranceType: Joi.string().valid('main', 'side', 'back', 'emergency').optional(),
        hasRamp: Joi.boolean().optional(),
        rampDetails: Joi.object({
            angle: Joi.number().min(0).max(90).optional(),
            width: Joi.number().min(0).optional(),
            hasHandrails: Joi.boolean().optional(),
            material: Joi.string().trim().max(100).optional(),
        }).unknown(false).optional(),
        hasStairs: Joi.boolean().optional(),
        stairCount: Joi.number().min(0).optional(),
        hasAutomaticDoors: Joi.boolean().optional(),
        doorWidth: Joi.number().min(0).optional(),
        doorType: Joi.string().valid('sliding', 'push', 'pull', 'revolving', 'automatic').optional(),
        hasThreshold: Joi.boolean().optional(),
        thresholdHeight: Joi.number().min(0).optional(),
        isLevelEntry: Joi.boolean().optional(),
        notes: Joi.string().trim().max(500).optional(),
    }).unknown(false)
).optional();

const parkingSchema = Joi.object({
    hasAccessibleSpots: Joi.boolean().optional(),
    numberOfSpots: Joi.number().min(0).optional(),
    spotDimensions: Joi.object({
        width: Joi.number().min(0).optional(),
        length: Joi.number().min(0).optional(),
    }).unknown(false).optional(),
    hasDropOffZone: Joi.boolean().optional(),
    location: Joi.string().trim().max(200).optional(),
    surfaceType: Joi.string().trim().max(50).optional(),
}).unknown(false).optional();

const elevatorsSchema = Joi.array().items(
    Joi.object({
        location: Joi.string().trim().max(200).required(),
        floors: Joi.array().items(Joi.number().integer()).optional(),
        dimensions: Joi.object({
            width: Joi.number().min(0).optional(),
            depth: Joi.number().min(0).optional(),
        }).unknown(false).optional(),
        hasVoiceAnnouncement: Joi.boolean().optional(),
        hasBrailleButtons: Joi.boolean().optional(),
        hasVisualIndicators: Joi.boolean().optional(),
        hasEmergencyPhone: Joi.boolean().optional(),
        doorWidth: Joi.number().min(0).optional(),
        capacity: Joi.number().min(0).optional(),
        status: Joi.string().valid('operational', 'maintenance', 'broken').optional(),
    }).unknown(false)
).optional();

const rampsSchema = Joi.array().items(
    Joi.object({
        location: Joi.string().trim().max(200).optional(),
        connects: Joi.string().trim().max(200).optional(),
        angle: Joi.number().min(0).max(90).optional(),
        length: Joi.number().min(0).optional(),
        width: Joi.number().min(0).optional(),
        hasHandrails: Joi.boolean().optional(),
        handrailHeight: Joi.number().min(0).optional(),
        surfaceMaterial: Joi.string().trim().max(100).optional(),
        hasNonSlipSurface: Joi.boolean().optional(),
    }).unknown(false)
).optional();

const restroomsSchema = Joi.array().items(
    Joi.object({
        floor: Joi.number().integer().optional(),
        location: Joi.string().trim().max(200).optional(),
        isAccessible: Joi.boolean().optional(),
        features: Joi.array().items(
            Joi.string().valid(
                'grab_bars',
                'wheelchair_accessible',
                'wide_door',
                'accessible_sink',
                'emergency_button',
                'changing_table',
                'adequate_space'
            )
        ).optional(),
        dimensions: Joi.object({
            width: Joi.number().min(0).optional(),
            depth: Joi.number().min(0).optional(),
        }).unknown(false).optional(),
        doorWidth: Joi.number().min(0).optional(),
        hasGrabBars: Joi.boolean().optional(),
        grabBarLocations: Joi.array().items(Joi.string().trim().max(100)).optional(),
        sinkHeight: Joi.number().min(0).optional(),
        hasAccessibleStalls: Joi.boolean().optional(),
    }).unknown(false)
).optional();

const interiorSchema = Joi.object({
    hasWideCorridors: Joi.boolean().optional(),
    corridorWidth: Joi.number().min(0).optional(),
    flooring: Joi.string().valid('tile', 'carpet', 'hardwood', 'concrete', 'mixed').optional(),
    isLevelFloor: Joi.boolean().optional(),
    hasThresholds: Joi.boolean().optional(),
    lighting: Joi.string().valid('excellent', 'good', 'adequate', 'poor').optional(),
    hasSeating: Joi.boolean().optional(),
    seatingType: Joi.array().items(Joi.string().trim().max(100)).optional(),
}).unknown(false).optional();

const roomsSchema = Joi.array().items(
    Joi.object({
        roomIdentifier: Joi.string().trim().max(100).optional(),
        roomName: Joi.string().trim().max(200).optional(),
        floor: Joi.number().integer().optional(),
        hasWheelchairSeating: Joi.boolean().optional(),
        numberOfWheelchairSpaces: Joi.number().integer().min(0).optional(),
        seatLocation: Joi.string().trim().max(200).optional(),
        hasAccessibleTable: Joi.boolean().optional(),
        tableHeight: Joi.number().min(0).optional(),
        hasAudioAssistance: Joi.boolean().optional(),
        hasVisualAssistance: Joi.boolean().optional(),
        doorWidth: Joi.number().min(0).optional(),
        navigationInstructions: Joi.string().trim().max(1000).optional(),
    }).unknown(false)
).optional();

const servicesSchema = Joi.object({
    hasStaffAssistance: Joi.boolean().optional(),
    assistanceDescription: Joi.string().trim().max(1000).optional(),
    hasWheelchairAvailable: Joi.boolean().optional(),
    hasSignLanguageInterpreter: Joi.boolean().optional(),
    hasAudioGuide: Joi.boolean().optional(),
    hasBrailleInformation: Joi.boolean().optional(),
    hasTactilePathways: Joi.boolean().optional(),
    emergencyProcedures: Joi.string().trim().max(1000).optional(),
}).unknown(false).optional();

const sensoryFeaturesSchema = Joi.object({
    noiseLevel: Joi.string().valid('quiet', 'moderate', 'loud').optional(),
    hasQuietSpaces: Joi.boolean().optional(),
    lighting: Joi.string().valid('bright', 'moderate', 'dim', 'adjustable').optional(),
    hasStrongOdors: Joi.boolean().optional(),
    isSensoryFriendly: Joi.boolean().optional(),
    description: Joi.string().trim().max(1000).optional(),
}).unknown(false).optional();

const businessClaimDocumentSchema = Joi.object({
    type: Joi.string().valid('business_license', 'government_id', 'utility_bill', 'tax_document').required(),
    url: Joi.string().trim().max(500).required(),
    publicId: Joi.string().trim().max(200).optional(),
}).unknown(false);

const businessClaimRequestSchema = Joi.object({
    role: Joi.string().valid('owner', 'manager', 'staff').required(),
    documents: Joi.array().items(businessClaimDocumentSchema).min(1).optional(),
    additionalInfo: Joi.object({
        position: Joi.string().trim().max(120).optional(),
        phone: Joi.string().trim().max(30).optional(),
        email: Joi.string().trim().email().max(200).optional(),
    }).unknown(false).optional(),
}).unknown(false);

const businessClaimReviewSchema = Joi.object({
    status: Joi.string().valid('approved', 'rejected').required(),
    reviewNotes: Joi.string().trim().max(1000).allow('').optional(),
}).unknown(false);

// Schema for creating an accessibility profile
const createAccessibilityProfileSchema = Joi.object({
    locationName: Joi.string().trim().min(3).max(200).required()
        .messages({
            'string.min': 'Location name must be between 3-200 characters',
            'string.max': 'Location name must be between 3-200 characters',
            'any.required': 'Location name is required',
        }),

    category: Joi.string().valid(...VALID_CATEGORIES).required()
        .messages({
            'any.only': 'Invalid category',
            'any.required': 'Category is required',
        }),

    coordinates: Joi.object({
        latitude: Joi.number().min(-90).max(90).required()
            .messages({ 'any.required': 'Latitude is required', 'number.min': 'Invalid latitude', 'number.max': 'Invalid latitude' }),
        longitude: Joi.number().min(-180).max(180).required()
            .messages({ 'any.required': 'Longitude is required', 'number.min': 'Invalid longitude', 'number.max': 'Invalid longitude' }),
    }).required().unknown(false),

    address: addressSchema.optional(),

    osmId: Joi.string().trim().optional(),
    osmType: Joi.string().valid('node', 'way', 'relation').optional(),

    contact: contactSchema.optional(),
    entrances: entrancesSchema,
    parking: parkingSchema,
    elevators: elevatorsSchema,
    ramps: rampsSchema,
    restrooms: restroomsSchema,
    interior: interiorSchema,
    rooms: roomsSchema,
    services: servicesSchema,
    sensoryFeatures: sensoryFeaturesSchema,

    scores: Joi.any().forbidden(),
    communityRatings: Joi.any().forbidden(),
    verification: Joi.any().forbidden(),
    addedBy: Joi.any().forbidden(),
    claimedBy: Joi.any().forbidden(),
    isClaimed: Joi.any().forbidden(),
    totalReviews: Joi.any().forbidden(),
    lastUpdated: Joi.any().forbidden(),
    isActive: Joi.any().forbidden(),
    createdAt: Joi.any().forbidden(),
    updatedAt: Joi.any().forbidden(),
}).options({ allowUnknown: false });

// Schema for updating an accessibility profile (all fields optional)
const updateAccessibilityProfileSchema = Joi.object({
    locationName: Joi.string().trim().min(3).max(200).optional(),
    category: Joi.string().valid(...VALID_CATEGORIES).optional(),
    coordinates: Joi.object({
        latitude: Joi.number().min(-90).max(90).optional(),
        longitude: Joi.number().min(-180).max(180).optional(),
    }).optional().unknown(false),
    address: addressSchema.optional(),
    osmId: Joi.string().trim().optional(),
    osmType: Joi.string().valid('node', 'way', 'relation').optional(),
    contact: contactSchema,
    entrances: entrancesSchema,
    parking: parkingSchema,
    elevators: elevatorsSchema,
    ramps: rampsSchema,
    restrooms: restroomsSchema,
    interior: interiorSchema,
    rooms: roomsSchema,
    services: servicesSchema,
    sensoryFeatures: sensoryFeaturesSchema,

    scores: Joi.any().forbidden(),
    communityRatings: Joi.any().forbidden(),
    verification: Joi.any().forbidden(),
    addedBy: Joi.any().forbidden(),
    claimedBy: Joi.any().forbidden(),
    isClaimed: Joi.any().forbidden(),
    totalReviews: Joi.any().forbidden(),
    lastUpdated: Joi.any().forbidden(),
    isActive: Joi.any().forbidden(),
    createdAt: Joi.any().forbidden(),
    updatedAt: Joi.any().forbidden(),
}).options({ allowUnknown: false });

exports.validateAccessibilityProfile = {
    create: validate(createAccessibilityProfileSchema),
    update: validate(updateAccessibilityProfileSchema),
};

exports.validateBusinessClaim = {
    claim: validate(businessClaimRequestSchema),
    review: validate(businessClaimReviewSchema),
};
