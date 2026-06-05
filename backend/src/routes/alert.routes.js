'use strict';
const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Helper function
const sendJson = (res, data, success = true) => res.json({ success, data });

// Health check
router.get('/health', (req, res) => sendJson(res, { status: 'ok', service: 'alerts' }));

// Notifications
router.get('/notifications', authenticate, (req, res) => {
    sendJson(res, { notifications: [], unread_count: 0, pagination: { total: 0, page: 1, pages: 0 } });
});

router.patch('/notifications/read-all', authenticate, (req, res) => {
    sendJson(res, { message: 'All notifications marked as read' });
});

router.patch('/notifications/:id/read', authenticate, (req, res) => {
    sendJson(res, { message: 'Notification marked as read', id: req.params.id });
});

router.delete('/notifications/:id', authenticate, (req, res) => {
    sendJson(res, { message: 'Notification deleted', id: req.params.id });
});

// Preferences
router.get('/preferences', authenticate, (req, res) => {
    sendJson(res, { preferences: {} });
});

router.patch('/preferences', authenticate, (req, res) => {
    sendJson(res, { message: 'Preferences updated', preferences: req.body });
});

// Stats
router.get('/stats', authenticate, (req, res) => {
    sendJson(res, { by_priority: {}, by_type: [], last_7_days: [] });
});

// Network status
router.get('/network/status', authenticate, (req, res) => {
    sendJson(res, {
        last_24h: { total: 0, critical: 0, high: 0, medium: 0 },
        channels: [],
        uptime: '99.7%',
        last_checked: new Date().toISOString()
    });
});

// Test alert
router.post('/test', authenticate, (req, res) => {
    sendJson(res, { message: `Test alert sent via ${req.body.channel || 'in_app'}` });
});

// Admin broadcast
router.post('/broadcast', authenticate, authorize('admin'), (req, res) => {
    sendJson(res, { message: 'Broadcast sent', sent: 0, failed: 0 });
});

module.exports = router;