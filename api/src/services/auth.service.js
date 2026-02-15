const User = require("../models/User");
const { generateToken } = require("../config/token");
const AppError = require("../utils/AppError");

const register = async (userData) => {
  const { email, password, firstName, lastName } = userData;

  if (!email || !password || !firstName || !lastName) {
    throw new AppError("All fields are required", 400);
  }

  const existingUser = await User.findOne({ email });
  console.log("Existing user:", existingUser);
  if (existingUser) {
    throw new AppError("Email already in use", 409);
  }

  const user = await User.create({
    email,
    password,
    firstName,
    lastName,
  });
  
  return {
    user: {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    token: generateToken(user),
  };
};

const login = async (email, password) => {
  if (!email || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  await User.findByIdAndUpdate(
    user._id, 
    { $set: { lastLoginAt: new Date() } }
  );

  return {
    user: {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    token: generateToken(user),
  };
};

module.exports = {
  register,
  login,
};


