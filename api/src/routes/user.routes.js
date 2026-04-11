const express = require('express');
const userController = require('../controllers/user.controller');
const { protect, isAdmin } = require('../middleware/auth');
const upload = require('../config/multer');
const validate = require('../middleware/validate');
const { updateProfileSchema } = require('../validator/userValidator');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: User management and information
 */

/**
 * @swagger
 * /api/v1/users/leaderboard:
 *   get:
 *     summary: Get the user leaderboard
 *     description: Returns the top contributors sorted by points earned.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Limit the number of leaderboard entries returned
 *     responses:
 *       200:
 *         description: Leaderboard retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 */
router.get(
  '/leaderboard',
  protect,
  userController.getLeaderboard
);

/**
 * @swagger
 * /api/v1/users/me:
 *   get:
 *     summary: Get current user's profile
 *     description: Returns the authenticated user's profile with gamification stats.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 */
router.get(
  '/me',
  protect,
  userController.getMe
);

/**
 * @swagger
 * /api/v1/users:
 *   get:
 *     summary: List all users
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number (1-indexed)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Items per page
 *     responses:
 *       200:
 *         description: List retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       403:
 *         description: Admin access required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
  '/', 
  protect, 
  isAdmin, 
  userController.getAllUsers
);

/**
 * @swagger
 * /api/v1/users/{id}:
 *   get:
 *     summary: Get a user by ID
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User object ID
 *     responses:
 *       200:
 *         description: User retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
  '/:id', 
  protect, 
  userController.getUser
);

/**
 * @swagger
 * /api/v1/users/me:
 *   patch:
 *     summary: Update authenticated user's profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               phone:
 *                 type: string
 *               accessibilityNeeds:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: ["wheelchair","visual","hearing","cognitive"]
 *             description: At least one field must be provided
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Bad request (validation failed or no fields)
 *       401:
 *         description: Unauthorized
 *     
 */
router.patch(
  '/me',
  protect,
  validate(updateProfileSchema),
  userController.updateProfile
);

/**
 * @swagger
 * /api/v1/users/me/avatar:
 *   post:
 *     summary: Upload or update authenticated user avatar
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     consumes:
 *       - multipart/form-data
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               avatar:
 *                 type: string
 *                 format: binary
 *             required:
 *               - avatar
 *     responses:
 *       200:
 *         description: Avatar uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Bad request (e.g. missing file)
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post(
  "/me/avatar", 
  protect, 
  (req, res, next) => {
  upload.single("avatar")(req, res, (err) => {
    if (err) {
      console.error("Multer error:", err);
      return next(err);
    }
    console.log("Multer processed file successfully");
    next();
  });
  }, 
  userController.uploadAvatar
);

/**
 * @swagger
 * /api/v1/users/me/avatar:
 *   delete:
 *     summary: Remove authenticated user avatar
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Avatar deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: No avatar to delete or user not found
 *       500:
 *         description: Server error
 */
router.delete(
  "/me/avatar", 
  protect, 
  userController.deleteAvatar
);

/**
 * @swagger
 * /api/v1/users/avatar/{fileId}:
 *   get:
 *     summary: Retrieve a user avatar image by GridFS file ID
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: fileId
 *         required: true
 *         schema:
 *           type: string
 *         description: GridFS file identifier for the avatar
 *     responses:
 *       200:
 *         description: Image file stream
 *         content:
 *           image/jpeg:
 *             schema:
 *               type: string
 *               format: binary
 *           image/png:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: Avatar not found
 */
router.get(
  "/avatar/:fileId", 
  userController.getAvatar
);

module.exports = router;