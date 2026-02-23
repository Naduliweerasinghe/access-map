const User = require("../models/User");
const AppError = require('../utils/AppError');

// Fetch a single user by id and return sanitized object
const getUser = async (id) => {
  if (!id) throw new AppError('User id is required', 400);

  const user = await User.findById(id)
    .select('email firstName lastName phone role stats profile lastLoginAt')
    .lean();

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
};

// Return list of all users. Only accessible by an admin
const getAllUsers = async (page = 1, limit = 10) => {
  // calculate skip value for pagination
  const skip = (page - 1) * limit;

  const users = await User.find()
    .select('email firstName lastName phone role stats profile lastLoginAt') 
    .sort({ createdAt: -1 })            
    .skip(skip)
    .limit(limit)
    .lean();

  return users;
};

module.exports = {
  getUser,
  getAllUsers,
};