'use strict';

const { body } = require('express-validator');

exports.validateReview = {
    create: [
        body('locationId')
            .notEmpty().withMessage('Location ID is required')
            .isString().withMessage('Location ID must be a valid string'),

        body('overallRating')
            .notEmpty().withMessage('Overall rating is required')
            .isInt({ min: 1, max: 5 }).withMessage('Overall rating must be between 1 and 5'),

        body('categoryRatings')
            .optional()
            .isObject().withMessage('Category ratings must be an object'),

        body('categoryRatings.wheelchair')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Wheelchair rating must be between 1 and 5'),

        body('categoryRatings.visual')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Visual rating must be between 1 and 5'),

        body('categoryRatings.hearing')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Hearing rating must be between 1 and 5'),

        body('categoryRatings.cognitive')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Cognitive rating must be between 1 and 5'),

        body('review')
            .optional()
            .isObject().withMessage('Review content must be a structured object'),

        body('review.title')
            .optional()
            .isString()
            .trim()
            .isLength({ max: 100 }).withMessage('Review title cannot exceed 100 characters'),

        body('review.text')
            .optional()
            .isString()
            .trim()
            .isLength({ max: 2000 }).withMessage('Review text cannot exceed 2000 characters')
    ],

    update: [
        body('overallRating')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Overall rating must be between 1 and 5'),

        body('categoryRatings')
            .optional()
            .isObject().withMessage('Category ratings must be an object'),

        body('categoryRatings.wheelchair')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Wheelchair rating must be between 1 and 5'),

        body('categoryRatings.visual')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Visual rating must be between 1 and 5'),

        body('categoryRatings.hearing')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Hearing rating must be between 1 and 5'),

        body('categoryRatings.cognitive')
            .optional()
            .isInt({ min: 1, max: 5 }).withMessage('Cognitive rating must be between 1 and 5'),

        body('review.title')
            .optional()
            .isString()
            .trim()
            .isLength({ max: 100 }).withMessage('Review title cannot exceed 100 characters'),

        body('review.text')
            .optional()
            .isString()
            .trim()
            .isLength({ max: 2000 }).withMessage('Review text cannot exceed 2000 characters')
    ]
};
