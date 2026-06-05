'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.use(authenticate, authorize('admin'));
router.get('/stats',           c.getPlatformStats);
router.get('/users',           c.getAllUsers);
router.patch('/users/:id/status', c.toggleUserStatus);
router.post('/broadcast',      c.sendBroadcast);
router.get('/report',          c.getAdminReport);

module.exports = router;