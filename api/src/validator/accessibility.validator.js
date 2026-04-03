const Joi = require('joi');
const validate = require('../middleware/validate');

const VALID_CATEGORIES = [
    'university', 'school', 'hospital', 'restaurant', 'cafe',
    'shopping_mall', 'office', 'hotel', 'bank', 'government_office',
    'library', 'museum', 'theater', 'sports_facility', 'park',
    'transit_station', 'other'
];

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
    }).required(),

    address: Joi.object({
        street: Joi.string().trim().max(200).optional(),
        city: Joi.string().trim().max(100).optional(),
        district: Joi.string().trim().max(100).optional(),
        province: Joi.string().trim().max(100).optional(),
        country: Joi.string().trim().max(100).optional(),
    }).optional(),

    osmId: Joi.string().trim().optional(),
    osmType: Joi.string().valid('node', 'way', 'relation').optional(),

    entrances: Joi.array().items(
        Joi.object({
            name: Joi.string().trim().max(200).optional(),
            entranceType: Joi.string().valid('main', 'secondary', 'service', 'emergency').optional(),
            hasRamp: Joi.boolean().optional(),
            doorWidth: Joi.number().min(0).optional(),
            hasAutomaticDoors: Joi.boolean().optional(),
            hasSteps: Joi.boolean().optional(),
            stepCount: Joi.number().min(0).optional(),
            notes: Joi.string().trim().max(500).optional(),
        })
    ).optional(),
}).options({ allowUnknown: true });

// Schema for updating an accessibility profile (all fields optional)
const updateAccessibilityProfileSchema = Joi.object({
    locationName: Joi.string().trim().min(3).max(200).optional(),
    category: Joi.string().valid(...VALID_CATEGORIES).optional(),
    coordinates: Joi.object({
        latitude: Joi.number().min(-90).max(90).optional(),
        longitude: Joi.number().min(-180).max(180).optional(),
    }).optional(),
    address: Joi.object({
        street: Joi.string().trim().max(200).optional(),
        city: Joi.string().trim().max(100).optional(),
        district: Joi.string().trim().max(100).optional(),
        province: Joi.string().trim().max(100).optional(),
        country: Joi.string().trim().max(100).optional(),
    }).optional(),
    osmId: Joi.string().trim().optional(),
    osmType: Joi.string().valid('node', 'way', 'relation').optional(),
}).options({ allowUnknown: true });

exports.validateAccessibilityProfile = {
    create: validate(createAccessibilityProfileSchema),
    update: validate(updateAccessibilityProfileSchema),
};
