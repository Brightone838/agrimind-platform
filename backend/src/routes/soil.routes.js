'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.get('/',  authenticate, c.getSoilReadings);
router.post('/', authenticate, c.addSoilReading);

module.exports = router;