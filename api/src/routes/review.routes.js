'use strict';

const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/review.controller');
const { protect } = require('../middleware/auth');
const { validateReview } = require('../validator/review.validator');
const { validationResult } = require('express-validator');
const upload = require('../config/multer');

const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors.array()
        });
    }
    next();
};

/**
 * @swagger
 * tags:
 *   name: Reviews
 *   description: Community review endpoints
 */

/**
 * @swagger
 * /api/v1/reviews:
 *   post:
 *     summary: Quick Add Review for a Location
 *     description: Submit a review with star ratings. If the location string is an OpenStreetMap ID not yet in the system, this endpoint automatically fetches the details to "quick-add" the location first.
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - locationId
 *               - overallRating
 *             properties:
 *               locationId:
 *                 type: string
 *                 description: Either the local Mongo ObjectId or OpenStreetMap node/way ID.
 *               overallRating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *               categoryRatings:
 *                 type: object
 *                 properties:
 *                   wheelchair:
 *                     type: integer
 *                     minimum: 1
 *                     maximum: 5
 *                   visual:
 *                     type: integer
 *                   hearing:
 *                     type: integer
 *                   cognitive:
 *                     type: integer
 *               review:
 *                 type: object
 *                 properties:
 *                   title:
 *                     type: string
 *                   text:
 *                     type: string
 *     responses:
 *       201:
 *         description: Location added (if necessary) and Review Appended
 *       404:
 *         description: Location could not be mapped via OSM
 *       500:
 *         description: Internal Error
 */
router.post(
    '/',
    protect,
    validateReview.create,
    handleValidationErrors,
    reviewController.createReview
);

/**
 * @swagger
 * /api/v1/reviews/{id}:
 *   put:
 *     summary: Update an existing review
 *     description: Update your review's rating or text. The `id` is the ID of the specific userReview subdocument.
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               overallRating:
 *                 type: integer
 *               categoryRatings:
 *                 type: object
 *               review:
 *                 type: object
 *                 properties:
 *                   title:
 *                     type: string
 *                   text:
 *                     type: string
 *     responses:
 *       200:
 *         description: Review Updated Successfully
 *       403:
 *         description: Unauthorized
 *       404:
 *         description: Review Not Found
 */
router.put(
    '/:id',
    protect,
    validateReview.update,
    handleValidationErrors,
    reviewController.updateReview
);

/**
 * @swagger
 * /api/v1/reviews/{id}:
 *   delete:
 *     summary: Delete an existing review
 *     description: Permanently remove a review you created. The `id` is the ID of the specific userReview subdocument.
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Review Deleted Successfully
 *       403:
 *         description: Unauthorized
 *       404:
 *         description: Review Not Found
 */
router.delete(
    '/:id',
    protect,
    reviewController.deleteReview
);

/**
 * @swagger
 * /api/v1/reviews:
 *   get:
 *     summary: Get all reviews (Global Feed)
 *     tags: [Reviews]
 *     responses:
 *       200:
 *         description: Success
 */
router.get(
    '/',
    reviewController.getAllReviews
);

/**
 * @swagger
 * /api/v1/reviews/location/{locationId}:
 *   get:
 *     summary: Get all reviews for a specific location
 *     tags: [Reviews]
 *     parameters:
 *       - in: path
 *         name: locationId
 *         required: true
 *     responses:
 *       200:
 *         description: Success
 */
router.get(
    '/location/:locationId',
    reviewController.getLocationReviews
);

/**
 * @swagger
 * /api/v1/reviews/{id}/helpful:
 *   patch:
 *     summary: Toggle helpful vote for a review
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Vote recorded
 */
router.patch('/:id/helpful', protect, reviewController.toggleHelpful);

/**
 * @swagger
 * /api/v1/reviews/{id}/photos:
 *   post:
 *     summary: Upload photo for a specific review
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               photo:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Photo uploaded successfully
 */
router.post(
    '/:id/photos',
    protect,
    (req, res, next) => {
        upload.single('photo')(req, res, (err) => {
            if (err) return next(err);
            next();
        });
    },
    reviewController.uploadReviewPhoto
);

router.post('/:id/photos/:fileId/analyze', protect, reviewController.analyzeReviewPhoto);

/**
 * @swagger
 * /api/v1/reviews/{id}/report:
 *   post:
 *     summary: Report a review
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Review reported successfully
 */
router.post('/:id/report', protect, reviewController.reportReview);

module.exports = router;
