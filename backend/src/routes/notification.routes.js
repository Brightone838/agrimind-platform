'use strict';
const router = require('express').Router();
const c = require('../controllers/main.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.get('/',           authenticate, c.getNotifications);
router.patch('/:id/read', authenticate, c.markNotifRead);
router.patch('/read-all', authenticate, c.markAllNotifRead);
router.delete('/:id',     authenticate, c.deleteNotif);

module.exports = router;