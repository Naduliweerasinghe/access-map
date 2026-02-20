const { body, param, query, validationResult } = require('express-validator');

const handleValidation = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            errors: errors.array()
        });
    }
    next();
};

exports.validateAccessibilityProfile = {
    create: [
        body('locationName')
            .trim()
            .notEmpty()
            .withMessage('Location name is required')
            .isLength({ min: 3, max: 200 })
            .withMessage('Location name must be between 3-200 characters'),

        body('category')
            .isIn([
                'university', 'school', 'hospital', 'restaurant', 'cafe',
                'shopping_mall', 'office', 'hotel', 'bank', 'government_office',
                'library', 'museum', 'theater', 'sports_facility', 'park',
                'transit_station', 'other'
            ])
            .withMessage('Invalid category'),

        body('coordinates.latitude')
            .isFloat({ min: -90, max: 90 })
            .withMessage('Invalid latitude'),

        body('coordinates.longitude')
            .isFloat({ min: -180, max: 180 })
            .withMessage('Invalid longitude'),

        handleValidation
    ],

    update: [
        param('id').isMongoId().withMessage('Invalid profile ID'),
        handleValidation
    ],

    search: [
        query('q')
            .trim()
            .isLength({ min: 3 })
            .withMessage('Search query must be at least 3 characters'),
        handleValidation
    ]
};
