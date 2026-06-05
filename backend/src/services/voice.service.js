const express = require('express');
const router = express.Router();

// Voice service routes
router.get('/test', (req, res) => {
  res.json({ success: true, message: 'Voice service is working' });
});

router.post('/incoming', (req, res) => {
  res.json({ success: true, message: 'Voice call received', data: req.body });
});

router.post('/ivr', (req, res) => {
  const response = `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Say voice="woman">Welcome to AgriMind. Press 1 for crop disease. Press 2 for weather. Press 3 for market prices.</Say>
    <GetDigits finishOnKey="#" callbackUrl="https://api.agrimind.ai/api/v1/voice/menu">
      <Say>Enter your choice now.</Say>
    </GetDigits>
  </Response>`;
  res.type('application/xml').send(response);
});

exports.voiceRouter = router;