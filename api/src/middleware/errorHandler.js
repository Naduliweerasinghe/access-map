const AppError = require("../utils/AppError");

// Convert Mongo duplicate-key error (E11000) to AppError
const handleMongoDuplicateKeyError = (err) => {
  const keyValue = err.keyValue || {};
  const fields = Object.keys(keyValue);
  const errors = fields.map((f) => ({
    field: f,
    message: `${f} already exists`,
  }));
  const message = `Duplicate field value: ${fields.join(", ") || "value"}`;
  const appErr = new AppError(message, 409);
  appErr.errors = errors;
  return appErr;
};

// Convert Mongoose ValidationError to AppError (422)
const handleMongooseValidationError = (err) => {
  const errors = Object.values(err.errors || {}).map((e) => ({
    field: e.path || e.properties?.path || "",
    message: e.message || (e.properties && e.properties.message) || "Invalid value",
  }));
  const appErr = new AppError("Validation failed", 422);
  appErr.errors = errors;
  return appErr;
};

// Convert Mongoose CastError (invalid ObjectId, etc.)
const handleCastError = (err) => new AppError(`Invalid ${err.path}: ${err.value}`, 400);

// Global error handling middleware for Express
module.exports = (err, req, res, next) => {
  let error = err;

  // Normalize common Mongoose / MongoDB errors into operational AppError instances
  if ((err.name === "MongoServerError" || err.name === "MongoError") && err.code === 11000) {
    error = handleMongoDuplicateKeyError(err);
  } else if (err.code === 11000) {
    error = handleMongoDuplicateKeyError(err);
  } else if (err.name === "ValidationError" && !(err instanceof AppError)) {
    error = handleMongooseValidationError(err);
  } else if (err.name === "CastError") {
    error = handleCastError(err);
  } else if (!(err instanceof AppError)) {
    error = new AppError(err.message || "Internal Server Error", err.statusCode || 500, false);
  }

  const statusCode = error.statusCode || 500;
  const response = {
    success: false,
    message: error.isOperational ? error.message : "Action failed",
    error: error.message || "Internal Server Error",
  };

  if (error.errors) {
    response.errors = error.errors;
  }

  if (process.env.NODE_ENV !== "production") {
    response.stack = error.stack;
    response.name = error.name;
  }

  // Log internal/server errors
  if (!error.isOperational || statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json(response);
};
