'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 900000,
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  message: { success: false, message: 'Too many attempts. Try again in 15 minutes.' },
});

router.post('/register', authLimiter,
  [body('email').isEmail().normalizeEmail(), body('password').isLength({ min: 8 }),
   body('first_name').trim().notEmpty(), body('last_name').trim().notEmpty()],
  validate, ctrl.register);

router.post('/login', authLimiter,
  [body('password').notEmpty()], validate, ctrl.login);

router.post('/refresh', ctrl.refreshToken);
router.post('/logout', authenticate, ctrl.logout);
router.get('/verify-email/:token', ctrl.verifyEmail);

router.post('/forgot-password', authLimiter,
  [body('email').isEmail()], validate, ctrl.forgotPassword);

router.post('/reset-password', authLimiter,
  [body('token').notEmpty(), body('password').isLength({ min: 8 })],
  validate, ctrl.resetPassword);

router.get('/me', authenticate, ctrl.getMe);

module.exports = router;