const express = require('express');
const router = express.Router();
const accessibilityController = require('../controllers/accessibility.controller');
const { protect, isAdmin } = require('../middleware/auth');
const { validateAccessibilityProfile, validateBusinessClaim } = require('../validator/accessibility.validator');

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
/**
 * @swagger
 * /api/v1/accessibility/business/dashboard:
 *   get:
 *     summary: Get business dashboard for claimed location
 *     description: Returns dashboard stats and details for the business location claimed by the authenticated user.
 *     tags: [Business]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: No claimed business found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/business/dashboard', protect, accessibilityController.getBusinessDashboard);

/**
 * @swagger
 * /api/v1/accessibility/business/mine:
 *   get:
 *     summary: Get all businesses claimed by the current user
 *     description: Returns a list of all accessibility profiles that have been claimed and approved for the authenticated user.
 *     tags: [Business]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of claimed businesses
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/business/mine', protect, accessibilityController.getMyBusinesses);

/**
 * @swagger
 * /api/v1/accessibility/business/claims:
 *   get:
 *     summary: Get all business claims submitted by the current user
 *     description: Returns the full claim history for the authenticated user.
 *     tags: [Business]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of claims submitted by the user
 */
router.get('/business/claims', protect, accessibilityController.getMyClaims);

/**
 * @swagger
 * /api/v1/accessibility/admin/claims/pending:
 *   get:
 *     summary: Get all pending business claims (Admin only)
 *     description: Returns a list of all business claims with status 'pending'. Accessible only by admin users.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of pending claims
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden – admin role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/admin/claims/pending', protect, accessibilityController.getPendingClaims);

/**
 * @swagger
 * /api/v1/accessibility/admin/places:
 *   get:
 *     summary: Get all registered accessibility places (Admin only)
 *     description: Returns a list of all accessibility profiles. Accessible only by admin users.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of records per page
 *     responses:
 *       200:
 *         description: List of all accessibility profiles
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden – admin role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/admin/places', protect, isAdmin, accessibilityController.getAllProfiles);

/**
 * @swagger
 * /api/v1/accessibility/admin/places/{id}:
 *   delete:
 *     summary: Delete an accessibility place (Admin only)
 *     description: Deletes an accessibility profile permanently. Accessible only by admin users.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The accessibility profile ID to delete
 *     responses:
 *       200:
 *         description: Profile deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden – admin role required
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
 */
router.delete('/admin/places/:id', protect, isAdmin, accessibilityController.deleteProfile);

/**
 * @swagger
 * /api/v1/accessibility/admin/claims/{claimId}/review:
 *   post:
 *     summary: Approve or reject a business claim (Admin only)
 *     description: Allows an admin to review a pending business claim, setting its status to 'approved' or 'rejected'.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: claimId
 *         required: true
 *         schema:
 *           type: string
 *         description: The ID of the business claim to review
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [approved, rejected]
 *                 example: approved
 *               reviewNotes:
 *                 type: string
 *                 example: Documentation verified successfully
 *     responses:
 *       200:
 *         description: Claim reviewed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Invalid status value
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
 *       403:
 *         description: Forbidden – admin role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Claim not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/admin/claims/:claimId/review', protect, validateBusinessClaim.review, accessibilityController.reviewClaim);

/**
 * @swagger
 * /api/v1/accessibility/{id}/claim:
 *   post:
 *     summary: Submit a business ownership claim
 *     description: Allows an authenticated user to submit a claim to own/manage an accessibility profile location by providing supporting documents.
 *     tags: [Business]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The accessibility profile ID to claim
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - role
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [owner, manager, staff]
 *                 example: owner
 *               documents:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     type:
 *                       type: string
 *                       enum: [business_license, government_id, utility_bill, tax_document]
 *                       example: business_license
 *                     url:
 *                       type: string
 *                       example: https://storage.example.com/doc.pdf
 *               additionalInfo:
 *                 type: string
 *                 example: We have operated this location since 2018
 *     responses:
 *       201:
 *         description: Claim submitted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 claimId:
 *                   type: string
 *                   example: 64abc123def456789
 *       400:
 *         description: Location already claimed or duplicate pending claim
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
 *         description: Accessibility profile not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/:id/claim', protect, validateBusinessClaim.claim, accessibilityController.claimBusiness);

/**
 * @swagger
 * /api/v1/accessibility/{id}/verify:
 *   post:
 *     summary: Submit a community verification for a profile
 *     description: >
 *       Authenticated users can verify that an accessibility profile is accurate.
 *       Each user can only verify a profile once. When 5 unique users verify the
 *       same profile it becomes **community_verified** and all 5 verifiers each
 *       earn **20 points**. You cannot verify your own profile.
 *     tags: [Accessibility]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The accessibility profile ID to verify
 *     responses:
 *       200:
 *         description: Verification recorded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Verification recorded (3/5 needed for community verified status)"
 *                 data:
 *                   type: object
 *                   properties:
 *                     verificationLevel:
 *                       type: string
 *                       enum: [unverified, community_verified, official_verified]
 *                       example: unverified
 *                     communityVerificationCount:
 *                       type: integer
 *                       example: 3
 *                     isNowCommunityVerified:
 *                       type: boolean
 *                       example: false
 *       400:
 *         description: Already verified or self-verification attempt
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
 */
router.post('/:id/verify', protect, accessibilityController.verifyProfile);

/**
 * @swagger
 * /api/v1/accessibility/{id}/verification:
 *   get:
 *     summary: Get the community verification status of a profile
 *     description: Returns the current verification level, how many users have verified it, who verified it, and how many more verifications are needed to reach community_verified status.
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
 *         description: Verification status retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     locationName:
 *                       type: string
 *                       example: SLIIT Malabe Campus
 *                     verificationLevel:
 *                       type: string
 *                       enum: [unverified, community_verified, official_verified]
 *                     communityVerificationCount:
 *                       type: integer
 *                       example: 3
 *                     remainingForCommunityVerification:
 *                       type: integer
 *                       example: 2
 *                     lastVerified:
 *                       type: string
 *                       format: date-time
 *                     verifiedBy:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           name:
 *                             type: string
 *                             example: Yasindu Lochana
 *                           verifiedAt:
 *                             type: string
 *                             format: date-time
 *       404:
 *         description: Profile not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:id/verification', accessibilityController.getVerificationStatus);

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
