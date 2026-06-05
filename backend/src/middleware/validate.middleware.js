'use strict';
const { validationResult } = require('express-validator');
const { AppError } = require('./errorHandler');

const validate = (req, _res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const e = new AppError('Validation failed', 422, 'VALIDATION_ERROR');
    e.fields = errors.array().map(x => ({ field: x.path, message: x.msg }));
    return next(e);
  }
  next();
};

module.exports = { validate };