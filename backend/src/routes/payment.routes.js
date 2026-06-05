'use strict';
const router  = require('express').Router();
const c       = require('../controllers/main.controller');
const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');

router.post('/mpesa/stk-push',     authenticate, c.mpesaStkPush);
router.post('/mpesa/callback',     c.mpesaCallback);
router.post('/stripe/create-intent', authenticate, c.stripeCreateIntent);
router.post('/stripe/webhook',
  express.raw({ type: 'application/json' }), c.stripeWebhook);
router.get('/', authenticate, c.getPayments);

module.exports = router;