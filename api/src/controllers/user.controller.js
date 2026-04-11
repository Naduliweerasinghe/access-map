const userService = require('../services/user.service');

// Return a single user by id (public to authenticated callers)
const getUser = async (req, res, next) => {
  try {
    const user = await userService.getUser(req.params.id);
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// Admin-only: list users with optional pagination parameters
const getAllUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const users = await userService.getAllUsers(page, limit);
    res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

// Update own profile controller
const updateProfile = async (req, res, next) => {
  try {
    const { firstName, lastName, phone, accessibilityNeeds } = req.body;
    const user = await userService.updateProfile(req.user._id, {
      firstName,
      lastName,
      phone,
      accessibilityNeeds,
    });
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

const getLeaderboard = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 10;
    const leaderboard = await userService.getLeaderboard(limit);
    res.status(200).json({
      success: true,
      data: leaderboard,
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await userService.getUser(req.user._id);
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// Upload avatar controller
const uploadAvatar = async (req, res, next) => {   
    if (!req.file) {
      throw new Error("No file uploaded");
    }

    const result = await userService.uploadAvatar(req.user._id, req.file);
    res.status(200).json({
      success: true,
      data: result,
    });
};

// Delete avatar controller
const deleteAvatar = async (req, res, next) => {
    try {
      await userService.deleteAvatar(req.user._id);
      res.status(200).json({
        success: true,
        message: "Avatar deleted successfully",
      });
    } catch (error) {
      next(error);
    }
};

// Get avatar controller
const  getAvatar = async (req, res, next) => {
  try {
    const { fileId, metadata } = await userService.getAvatar(req.params.fileId);

    // Set CORS headers
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "GET");
    res.set("Content-Type", metadata.contentType || "image/jpeg");
    res.set("Cache-Control", "public, max-age=31536000"); // 1 year
    res.set("Cross-Origin-Resource-Policy", "cross-origin");

    fileId.pipe(res).on("error", next);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUser,
  getAllUsers,
  getLeaderboard,
  getMe,
  updateProfile,
  uploadAvatar,
  deleteAvatar,
  getAvatar,
};