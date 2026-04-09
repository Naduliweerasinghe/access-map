const Joi = require("joi");

const registerSchema = Joi.object({
  email: Joi.string().email().lowercase().trim().required(),
  password: Joi.string().min(6).max(1024).required(),
  firstName: Joi.string().trim().max(50).required(),
  lastName: Joi.string().trim().max(50).required(),
});

const loginSchema = Joi.object({
  email: Joi.string().email().lowercase().trim().required(),
  password: Joi.string().min(6).max(1024).required(),
});

// Schema for google sign-in
const googleLoginSchema = Joi.object({
  idToken: Joi.string().required(),
});

const githubLoginSchema = Joi.object({
  code: Joi.string().required(),
  redirectUri: Joi.string().uri().required(),
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().email().lowercase().trim().required(),
});

const resetPasswordSchema = Joi.object({
  token: Joi.string().required(),
  password: Joi.string().min(6).max(1024).required(),
});

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().min(6).max(1024).required(),
  newPassword: Joi.string().min(6).max(1024).required(),
});

// Two‑factor authentication related schemas
const enable2FASchema = Joi.object({}); // no body required
const disable2FASchema = Joi.object({
  password: Joi.string().min(6).max(1024).required(),
});
const verify2FASchema = Joi.object({
  userId: Joi.string().required(),
  token: Joi.string().length(6).required(),
  fromSettings: Joi.boolean().optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  googleLoginSchema,
  githubLoginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  enable2FASchema,
  disable2FASchema,
  verify2FASchema,
};
