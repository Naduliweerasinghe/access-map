const express = require("express");
const authController = require("../controllers/auth.controllers");
const validate = require("../middleware/validate");
const authValidator = require("../validator/authValidator");

const router = express.Router();

/**
 * @route POST /api/auth/register
 * @desc Register a new user
 * @access Public
 */
router.post(
  "/register",
  validate(authValidator.registerSchema),
  authController.register
);

/**
 * @route POST /api/auth/login
 * @desc Login a user and return a JWT token
 * @access Public
 */
router.post(
  "/login",
  validate(authValidator.loginSchema),
  authController.login
);

module.exports = router;