const express = require('express');
const router = express.Router();
const locationController = require('../controllers/location.controller');

/**
 * @swagger
 * tags:
 *   name: Locations
 *   description: Explore and discover mapped locations
 */

/**
 * @swagger
 * /api/v1/locations:
 *   get:
 *     summary: Search Database Locations
 *     description: Retrieve locations that have been reviewed or flagged on the platform.
 *     tags: [Locations]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Search by location name
 *     responses:
 *       200:
 *         description: Successful search results
 *       500:
 *         description: Internal Server Error
 */
router.get('/', locationController.searchLocations);

module.exports = router;
