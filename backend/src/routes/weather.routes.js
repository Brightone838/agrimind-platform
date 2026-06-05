'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.get('/current', authenticate, c.getWeather);

module.exports = router;