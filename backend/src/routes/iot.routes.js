'use strict';
const router = require('express').Router();
const iot = require('../controllers/iot.controller');
const { authenticate } = require('../middleware/auth.middleware');
const rateLimit = require('express-rate-limit');

const sensorLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { success: false, message: 'Sensor rate limit exceeded' },
  keyGenerator: (req) => req.headers['x-device-uid'] || req.ip,
});

router.get('/devices',                  authenticate, iot.getDevices);
router.post('/devices',                 authenticate, iot.registerDevice);
router.put('/devices/:id',              authenticate, iot.updateDevice);
router.delete('/devices/:id',           authenticate, iot.deleteDevice);

router.post('/readings',                sensorLimiter, iot.ingestReading);
router.post('/readings/manual',         authenticate, iot.addManualReading);
router.get('/readings',                 authenticate, iot.getReadings);

router.get('/dashboard',                authenticate, iot.getSensorDashboard);

router.post('/ai/analyze',              authenticate, iot.runAIAnalysis);
router.get('/ai/decisions',             authenticate, iot.getAIDecisions);
router.get('/ai/active-alerts',         authenticate, iot.getActiveAlerts);
router.patch('/ai/decisions/:id/feedback', authenticate, iot.submitDecisionFeedback);

router.post('/soil/analyze',            authenticate, iot.analyzeSoil);

router.post('/crops/suitability',       authenticate, iot.getCropSuitability);
router.get('/crops/suitability/history',authenticate, iot.getSuitabilityHistory);

router.get('/irrigation',               authenticate, iot.getIrrigationSchedules);
router.post('/irrigation',              authenticate, iot.createIrrigationSchedule);
router.put('/irrigation/:id',           authenticate, iot.updateIrrigationSchedule);
router.post('/irrigation/check',        authenticate, iot.checkIrrigationNeeded);
router.post('/irrigation/:id/override', authenticate, iot.irrigationOverride);

router.get('/pests/risk',               authenticate, iot.getPestRisk);
router.post('/pests/events',            authenticate, iot.logPestEvent);

router.get('/analytics/trends',         authenticate, iot.getSensorTrends);
router.get('/analytics/summary',        authenticate, iot.getSensorSummary);

module.exports = router;