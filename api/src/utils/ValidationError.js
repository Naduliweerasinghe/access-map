const AppError = require("./AppError");

class ValidationError extends AppError {
  constructor(errors = [], message = "Validation failed") {
    super(message, 422, true);
    this.name = "ValidationError";
    this.errors = errors;
  }
}

module.exports = ValidationError;
