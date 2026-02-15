const ValidationError = require("../utils/ValidationError");

// Joi validation middleware
module.exports = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    const errors = error.details.map((d) => ({
      field: d.path.join('.'),
      message: d.message.replace(/\"/g, "").replace(/^\w+ /, ""),
    }));

    // forward to centralized error handler
    return next(new ValidationError(errors, "Validation failed"));
  }

  req.body = value;
  next();
};
