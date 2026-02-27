const Joi = require('joi');

// schema for updating authenticated user's profile information
const accessibilityOptions = ["wheelchair", "visual", "hearing", "cognitive"];

const updateProfileSchema = Joi.object({
  firstName: Joi.string().trim().max(50).optional(),
  lastName: Joi.string().trim().max(50).optional(),
  phone: Joi.string().trim().max(20).optional(),
  accessibilityNeeds: Joi.array()
    .items(Joi.string().valid(...accessibilityOptions))
    .optional(),
}).or('firstName', 'lastName', 'phone', 'accessibilityNeeds');

module.exports = {
  updateProfileSchema,
};
