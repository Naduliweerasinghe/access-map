const jwt = require("jsonwebtoken");
const AppError = require('../utils/AppError');

/**
 * Generates a JWT token for a user
 */
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN,
    }
  );
};

/**
 * Verifies a JWT and returns the decoded payload
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(
      token, 
      process.env.JWT_SECRET
    );
  } catch (error) {
    throw new AppError("Invalid or expired token", 401);
  }
};

module.exports = {
  generateToken,
  verifyToken,
};