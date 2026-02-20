const express = require('express');
const router = express.Router();
const accessibilityController = require('../controllers/accessibility.controller');
const { protect } = require('../middleware/auth');
const { validateAccessibilityProfile } = require('../validator/accessibility.validator');

// OpenStreetMap search (comes FIRST in user flow)
router.get('/search-osm', accessibilityController.searchOSMLocations);

// CRUD operations
router.post(
    '/',
    protect,
    validateAccessibilityProfile.create,
    accessibilityController.createAccessibilityProfile
);

router.get('/:id', accessibilityController.getAccessibilityProfile);

router.put(
    '/:id',
    protect,
    validateAccessibilityProfile.update,
    accessibilityController.updateAccessibilityInfo
);

// Verification
router.post(
    '/:id/verify',
    protect,
    accessibilityController.verifyAccessibilityInfo
);

module.exports = router;
