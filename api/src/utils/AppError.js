class AppError extends Error {
  constructor(message, statusCode = 500, data = null, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = isOperational;
    this.data = data; // Optional extra context to send in the response
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
