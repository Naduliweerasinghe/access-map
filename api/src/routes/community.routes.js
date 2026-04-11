const express = require('express');
const router = express.Router();
const communityController = require('../controllers/community.controller');
const upload = require('../config/multer');
const { protect } = require('../middleware/auth');
const { validateCommunity } = require('../validator/community.validator');

/**
 * @swagger
 * tags:
 *   name: Community
 *   description: Community posts and interactions
 */

/**
 * @swagger
 * /api/v1/community:
 *   post:
 *     summary: Create a new community post
 *     description: Protected route. Allows authenticated users to share accessibility experiences.
 *     tags: [Community]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - description
 *             properties:
 *               title:
 *                 type: string
 *                 example: "Wheelchair friendly park"
 *               description:
 *                 type: string
 *                 example: "I visited the central park and found the pathways..."
 *               place:
 *                 type: string
 *                 description: Optional reference to an AccessibilityProfile ID
 *               mediaFiles:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       201:
 *         description: Post created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Validation failed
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
 */
router.post(
  '/validate',
  validateCommunity.create,
  communityController.validatePost
);

router.post(
  '/',
  upload.array('mediaFiles', 5),
  validateCommunity.create,
  communityController.createPost
);

router.post(
  '/:id/poll/vote',
  protect,
  validateCommunity.votePoll,
  communityController.votePoll
);

/**
 * @swagger
 * /api/v1/community:
 *   get:
 *     summary: Get community feed (all posts)
 *     description: Public endpoint returning all posts sorted by newest first.
 *     tags: [Community]
 *     responses:
 *       200:
 *         description: Feed retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 */
router.get('/', communityController.getFeed);

/**
 * @swagger
 * /api/v1/community/mine:
 *   get:
 *     summary: Retrieve posts created by the authenticated user
 *     tags: [Community]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User posts retrieved successfully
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
router.get('/mine', protect, communityController.getMyPosts);

/**
 * @swagger
 * /api/v1/community/media/{fileId}:
 *   get:
 *     summary: Retrieve uploaded community media by GridFS file ID
 *     tags: [Community]
 *     parameters:
 *       - in: path
 *         name: fileId
 *         required: true
 *         schema:
 *           type: string
 *         description: GridFS file identifier for the media
 *     responses:
 *       200:
 *         description: Media file stream
 *         content:
 *           image/jpeg:
 *             schema:
 *               type: string
 *               format: binary
 *           video/mp4:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: Media not found
 */
router.get('/media/:fileId', communityController.getMedia);

/**
 * @swagger
 * /api/v1/community/{id}:
 *   get:
 *     summary: Get a single post by ID
 *     tags: [Community]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Post ID
 *     responses:
 *       200:
 *         description: Post retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Post not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:id', communityController.getPostById);

/**
 * @swagger
 * /api/v1/community/{id}:
 *   put:
 *     summary: Update a post
 *     description: Only the author (or admin) can update.
 *     tags: [Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Post ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               place:
 *                 type: string
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: uri
 *     responses:
 *       200:
 *         description: Post updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       403:
 *         description: Not authorized
 *       404:
 *         description: Post not found
 */
router.put(
  '/:id',
  protect,
  validateCommunity.update,
  communityController.updatePost
);

/**
 * @swagger
 * /api/v1/community/{id}:
 *   delete:
 *     summary: Delete a post
 *     description: Only the author (or admin) can delete.
 *     tags: [Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Post ID
 *     responses:
 *       200:
 *         description: Post deleted successfully
 *       403:
 *         description: Not authorized
 *       404:
 *         description: Post not found
 */
router.delete('/:id', protect, communityController.deletePost);

/**
 * @swagger
 * /api/v1/community/{id}/like:
 *   post:
 *     summary: Like or unlike a post (toggle)
 *     tags: [Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Post ID
 *     responses:
 *       200:
 *         description: Like status toggled
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 */
router.post('/:id/like', protect, validateCommunity.like, communityController.toggleLike);

/**
 * @swagger
 * /api/v1/community/{id}/comments:
 *   post:
 *     summary: Add a comment to a post
 *     tags: [Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Post ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               content:
 *                 type: string
 *                 example: "This is useful information!"
 *     responses:
 *       201:
 *         description: Comment added successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Post not found
 */
router.post(
  '/:id/comments',
  protect,
  validateCommunity.comment,
  communityController.addComment
);

/**
 * @swagger
 * /api/v1/community/{id}/comments/{commentId}/replies:
 *   post:
 *     summary: Reply to a comment
 *     tags: [Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Post ID
 *       - in: path
 *         name: commentId
 *         schema:
 *           type: string
 *         required: true
 *         description: Comment ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               content:
 *                 type: string
 *                 example: "Thanks for the tip!"
 *     responses:
 *       201:
 *         description: Reply added successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Post or comment not found
 */
router.post(
  '/:id/comments/:commentId/replies',
  protect,
  validateCommunity.reply,
  communityController.replyToComment
);

module.exports = router;
