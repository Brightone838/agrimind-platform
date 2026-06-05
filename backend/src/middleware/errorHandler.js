'use strict';
const logger = require('../utils/logger');

class AppError extends Error {
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

const errorHandler = (err, req, res, _next) => {
  let { statusCode = 500, message } = err;

  if (err.name === 'SequelizeValidationError') {
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: err.errors.map(e => ({ field: e.path, message: e.message })),
    });
  }
  if (err.name === 'SequelizeUniqueConstraintError') {
    const f = Object.keys(err.fields || {})[0];
    return res.status(409).json({
      success: false,
      message: f ? `${f} already exists` : 'Duplicate entry',
      code: 'DUPLICATE',
    });
  }
  if (err.name === 'JsonWebTokenError')  { statusCode = 401; message = 'Invalid token'; }
  if (err.name === 'TokenExpiredError')  { statusCode = 401; message = 'Token expired'; }
  if (err.code === 'LIMIT_FILE_SIZE')    { statusCode = 413; message = 'File too large. Max 10MB'; }

  if (statusCode >= 500) {
    logger.error({
      message: err.message,
      stack: err.stack,
      url: req.url,
      method: req.method,
      uid: req.user?.id,
    });
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : message,
    ...(err.code && { code: err.code }),
    requestId: req.id,
    timestamp: new Date().toISOString(),
  });
};

const notFoundHandler = (req, res) =>
  res.status(404).json({
    success: false,
    message: `${req.method} ${req.url} not found`,
  });

module.exports = { AppError, errorHandler, notFoundHandler };