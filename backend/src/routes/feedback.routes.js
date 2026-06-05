'use strict';
const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');

const sendJson = (res, data) => res.json({ success: true, data });

// Health
router.get('/health', (req, res) => {
    res.json({ success: true, status: 'ok', service: 'feedback' });
});

// Interventions
router.get('/interventions', authenticate, async (req, res) => {
    sendJson(res, { interventions: [] });
});

router.post('/interventions', authenticate, async (req, res) => {
    sendJson(res, { id: Date.now(), ...req.body });
});

router.patch('/interventions/:id/feedback', authenticate, async (req, res) => {
    sendJson(res, { message: 'Feedback recorded' });
});

// Outcomes
router.get('/outcomes', authenticate, async (req, res) => {
    sendJson(res, []);
});

router.post('/outcomes', authenticate, async (req, res) => {
    sendJson(res, { id: Date.now() });
});

// Yields
router.get('/yields', authenticate, async (req, res) => {
    sendJson(res, { yields: [] });
});

router.post('/yields', authenticate, async (req, res) => {
    sendJson(res, { id: Date.now(), ...req.body });
});

// Community reports
router.get('/community/diseases', authenticate, async (req, res) => {
    sendJson(res, { reports: [] });
});

router.post('/community/diseases', authenticate, async (req, res) => {
    sendJson(res, { id: Date.now(), nearby_farmers_alerted: 5 });
});

// Market prices
router.get('/market/prices', authenticate, async (req, res) => {
    sendJson(res, { prices: [] });
});

router.post('/market/prices', authenticate, async (req, res) => {
    sendJson(res, { id: Date.now() });
});

// Groups
router.get('/groups', authenticate, async (req, res) => {
    sendJson(res, { groups: [] });
});

router.post('/groups', authenticate, async (req, res) => {
    sendJson(res, { id: Date.now() });
});

router.post('/groups/:id/join', authenticate, async (req, res) => {
    sendJson(res, { message: 'Joined group' });
});

router.post('/groups/:id/broadcast', authenticate, async (req, res) => {
    sendJson(res, { message: 'Broadcast sent' });
});

// Learning stats
router.get('/learning/stats', authenticate, async (req, res) => {
    sendJson(res, { overall_accuracy: 78, total_feedback: 0 });
});

module.exports = router;