'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.get('/dashboard',       authenticate, c.getDashboardStats);
router.get('/disease-trends',  authenticate, c.getDiseaseTrends);
router.get('/market',          authenticate, c.getMarketAnalytics);
router.get('/revenue',         authenticate, authorize('farmer','admin'),
  (_req, res) => res.json({ success: true, data: {} }));

module.exports = router;