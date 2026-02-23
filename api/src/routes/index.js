const express = require('express');

const authRoutes = require('./auth.routes');
const accessibilityRoutes = require('./accessibility.routes');
const userRoutes = require('./user.routes');
const communityRoutes = require('./community.routes');
const locationRoutes = require('./location.routes');
const reviewRoutes = require('./review.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/accessibility', accessibilityRoutes);
router.use('/users', userRoutes);
router.use('/community', communityRoutes);
router.use('/locations', locationRoutes);
router.use('/reviews', reviewRoutes);

module.exports = router;