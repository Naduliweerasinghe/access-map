const express = require('express');
const router = express.Router();
const accessibilityController = require('../controllers/accessibility.controller');
const { protect } = require('../middleware/auth');
const { validateAccessibilityProfile } = require('../validator/accessibility.validator');

/**
 * @swagger
 * tags:
 *   name: Accessibility
 *   description: Accessibility profile management
 */

/**
 * @swagger
 * /api/v1/accessibility/search-osm:
 *   get:
 *     summary: Search for OpenStreetMap locations
 *     description: Search OSM for locations, first step in adding accessibility profiles.
 *     tags: [Accessibility]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         required: true
 *         description: Search query for location
 *     responses:
 *       200:
 *         description: Search successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       500:
 *         description: Internal Server Error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/search-osm', accessibilityController.searchOSMLocations);

/**
 * @swagger
 * /api/v1/accessibility:
 *   post:
 *     summary: Create an accessibility profile
 *     description: Submit new accessibility data for a specific location. Protected route.
 *     tags: [Accessibility]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AccessibilityProfile'
 *     responses:
 *       201:
 *         description: Profile created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Bad Request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal Server Error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
    '/',
    protect,
    validateAccessibilityProfile.create,
    accessibilityController.createAccessibilityProfile
);

/**
 * @swagger
 * /api/v1/accessibility/{id}:
 *   get:
 *     summary: Get an accessibility profile by ID
 *     description: Retrieve an existing accessibility profile using its unique ID.
 *     tags: [Accessibility]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The accessibility profile ID
 *     responses:
 *       200:
 *         description: Profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Profile not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal Server Error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/business/dashboard', protect, accessibilityController.getBusinessDashboard);
router.get('/business/mine', protect, accessibilityController.getMyBusinesses);
router.get('/admin/claims/pending', protect, accessibilityController.getPendingClaims);
router.post('/admin/claims/:claimId/review', protect, accessibilityController.reviewClaim);
router.post('/:id/claim', protect, accessibilityController.claimBusiness);

router.get('/:id', accessibilityController.getAccessibilityProfile);

/**
 * @swagger
 * /api/v1/accessibility/{id}:
 *   put:
 *     summary: Update an accessibility profile
 *     description: Update specific fields of an existing accessibility profile. Protected route.
 *     tags: [Accessibility]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The accessibility profile ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AccessibilityProfile'
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Bad Request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Profile not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal Server Error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.put(
    '/:id',
    protect,
    validateAccessibilityProfile.update,
    accessibilityController.updateAccessibilityInfo
);

module.exports = router;
