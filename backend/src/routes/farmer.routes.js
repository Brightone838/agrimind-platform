'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.get('/',    authenticate, authorize('admin','extension_worker'), c.getAllFarmers);
router.get('/:id', authenticate, c.getFarmer);

module.exports = router;