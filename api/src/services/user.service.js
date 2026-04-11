const User = require("../models/User");
const AppError = require('../utils/AppError');
const { withGamification } = require('../utils/gamification');
const {
  uploadFile,
  downloadFile,
  deleteFile,
  getFileMetadata,
} = require("../config/gridfs");

// Fetch a single user by id and return sanitized object
const getUser = async (id) => {
  if (!id) throw new AppError('User id is required', 400);

  const user = await User.findById(id)
    .select('email firstName lastName phone role stats profile lastLoginAt accessibilityNeeds isEnable2FA')
    .lean();

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return withGamification(user);
};

// Return list of all users. Only accessible by an admin
const getAllUsers = async (page = 1, limit = 10) => {
  const skip = (page - 1) * limit;

  const users = await User.find()
    .select('email firstName lastName phone role stats profile lastLoginAt accessibilityNeeds')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  return users.map(withGamification);
};

/**
 * Returns top users ranked by their expert points.
 */
const getLeaderboard = async (limit = 10) => {
  const users = await User.find()
    .select('firstName lastName profile stats')
    .sort({ 'stats.points': -1, createdAt: 1 })
    .limit(limit)
    .lean();

  return users.map((user, index) => {
    const enriched = withGamification(user);
    return {
      rank: index + 1,
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      fullName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
      avatar: user.profile?.avatar || null,
      stats: enriched.stats,
    };
  });
};

// Upload user avatar
const uploadAvatar = async (userId, file) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    // Delete old avatar if exists
    if (user.profile.avatarFileId) {
      try {
        await deleteFile(user.profile.avatarFileId);
      } catch (error) {
        console.error("Error deleting old avatar:", error);
      }
    }

    // Upload new avatar to GridFS
    const result = await uploadFile(
      `avatar-${userId}-${Date.now()}.${file.mimetype.split("/")[1]}`,
      file.buffer,
      {
        contentType: file.mimetype,
        userId: userId.toString(),
        uploadedAt: new Date(),
      }
    );

    // Update user with new avatar info
    user.profile.avatarFileId = result.fileId;
    user.profile.avatar = `${process.env.API_URL}/users/avatar/${result.fileId}`;
    await user.save();
    console.log("User updated with avatar info");

    // Return full user object for frontend
    return {
      avatar: user.profile.avatar,
      avatarFileId: user.profile.avatarFileId
    };
  } catch (error) {
    console.error("Failed to upload avatar:", error);
    throw new AppError("Failed to upload avatar", 500, { original: error });
  }
};

// Delete user avatar
const deleteAvatar = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  if (!user.profile.avatarFileId) {
    throw new AppError("No avatar to delete", 400);
  }

  // Delete from GridFS
  await deleteFile(user.profile.avatarFileId);

  // Update user
  user.profile.avatarFileId = null;
  user.profile.avatar = null;
  await user.save();

  return { success: true };
};

// Get avatar file stream
const getAvatar = async (fileId) => {
  const metadata = await getFileMetadata(fileId);
  if (!metadata) {
    throw new AppError("Avatar not found", 404);
  }

  const fileObj = await downloadFile(fileId);
  if (!fileObj || !fileObj.stream) {
    throw new AppError('Avatar not found', 404);
  }

  return {
    fileId: fileObj.stream,
    metadata: metadata,
    filename: fileObj.filename,
    mimeType: fileObj.mimeType,
  };
};

// Update profile fields for authenticated user
const updateProfile = async (userId, updates) => {
  if (!userId) {
    throw new AppError('User id is required', 400);
  }

  const allowed = {};
  if (updates.firstName !== undefined) allowed.firstName = updates.firstName;
  if (updates.lastName !== undefined) allowed.lastName = updates.lastName;
  if (updates.phone !== undefined) allowed.phone = updates.phone;
  if (updates.accessibilityNeeds !== undefined) {
    allowed.accessibilityNeeds = updates.accessibilityNeeds;
  }

  if (Object.keys(allowed).length === 0) {
    throw new AppError('No fields to update', 400);
  }

  const user = await User.findByIdAndUpdate(userId, allowed, {
    new: true,
    runValidators: true,
  })
    .select('email firstName lastName phone role stats profile lastLoginAt accessibilityNeeds')
    .lean();

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
};

module.exports = {
  getUser,
  getAllUsers,
  uploadAvatar,
  deleteAvatar,
  getAvatar,
  updateProfile,
  getLeaderboard,
};