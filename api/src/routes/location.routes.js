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

/**
 * @swagger
 * /api/v1/locations/nearby:
 *   get:
 *     summary: Get nearby locations
 *     description: Find accessible locations near specific coordinates
 *     tags: [Locations]
 *     parameters:
 *       - in: query
 *         name: lat
 *         required: true
 *         schema:
 *           type: number
 *         description: Latitude
 *       - in: query
 *         name: lng
 *         required: true
 *         schema:
 *           type: number
 *         description: Longitude
 *       - in: query
 *         name: radius
 *         schema:
 *           type: number
 *         description: Search radius in meters (default 5000)
 *     responses:
 *       200:
 *         description: Successful query
 *       400:
 *         description: Missing coordinates
 *       500:
 *         description: Internal Server Error
 */
router.get('/nearby', locationController.getNearbyLocations);

/**
 * @swagger
 * /api/v1/locations/category/{cat}:
 *   get:
 *     summary: Browse locations by category
 *     description: Find locations that match a specific category
 *     tags: [Locations]
 *     parameters:
 *       - in: path
 *         name: cat
 *         required: true
 *         schema:
 *           type: string
 *         description: Category name (e.g., Restaurant, Park)
 *     responses:
 *       200:
 *         description: Successful query
 *       500:
 *         description: Internal Server Error
 */
router.get('/category/:cat', locationController.getLocationsByCategory);

/**
 * @swagger
 * /api/v1/locations/{id}:
 *   get:
 *     summary: Get location basic info
 *     description: Retrieve basic information for a specific location by Mongo ID or OSM ID
 *     tags: [Locations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Location ID (Mongo ObjectId or OSM ID)
 *     responses:
 *       200:
 *         description: Successful query
 *       404:
 *         description: Location not found
 *       500:
 *         description: Internal Server Error
 */
router.get('/:id', locationController.getLocationById);

module.exports = router;
