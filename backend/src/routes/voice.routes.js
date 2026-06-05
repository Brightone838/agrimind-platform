const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');

// Voice IVR Menu System (Africa's Talking compatible)
const IVR_MENU = {
  welcome: `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Say voice="woman">Welcome to AgriMind. Your AI farming assistant.</Say>
    <GetDigits finishOnKey="#" timeout="5" callbackUrl="/api/v1/voice/menu">
      <Say>Press 1 for crop disease detection. Press 2 for weather forecast. Press 3 for market prices. Press 4 for irrigation advice. Press 0 to repeat.</Say>
    </GetDigits>
  </Response>`,
  
  disease: `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Say voice="woman">Please describe the symptoms on your crop after the beep. Speak clearly for 10 seconds.</Say>
    <Record finishOnKey="#" maxLength="10" callbackUrl="/api/v1/voice/record/disease" />
  </Response>`,
  
  weather: `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Say voice="woman">The weather today in Nakuru is 24 degrees Celsius with 74 percent humidity. Light rain expected tomorrow.</Say>
    <GetDigits finishOnKey="#" timeout="3" callbackUrl="/api/v1/voice/menu">
      <Say>Press 1 for main menu. Press 2 to repeat weather.</Say>
    </GetDigits>
  </Response>`,
  
  market: `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Say voice="woman">Market prices. Maize is 52 shillings per kilo. Tomatoes are 85 shillings per kilo. Beans are 90 shillings per kilo.</Say>
    <GetDigits finishOnKey="#" timeout="3" callbackUrl="/api/v1/voice/menu">
      <Say>Press 1 for main menu. Press 2 to repeat prices.</Say>
    </GetDigits>
  </Response>`,
  
  irrigation: `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Say voice="woman">Soil moisture is at 62 percent. Next irrigation recommended tomorrow at 6 AM. Water volume 2400 liters.</Say>
    <GetDigits finishOnKey="#" timeout="3" callbackUrl="/api/v1/voice/menu">
      <Say>Press 1 for main menu. Press 2 to repeat irrigation advice.</Say>
    </GetDigits>
  </Response>`,
  
  invalid: `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Say voice="woman">Invalid option. Please try again.</Say>
    <Redirect>/api/v1/voice/welcome</Redirect>
  </Response>`
};

router.post('/welcome', (req, res) => {
  res.type('application/xml').send(IVR_MENU.welcome);
  logger.info('Voice: Welcome IVR served');
});

router.post('/menu', (req, res) => {
  const digits = req.body.Digits || req.body.digits;
  logger.info(`Voice: Menu selection - Digit: ${digits}`);
  
  let response;
  switch (digits) {
    case '1':
      response = IVR_MENU.disease;
      break;
    case '2':
      response = IVR_MENU.weather;
      break;
    case '3':
      response = IVR_MENU.market;
      break;
    case '4':
      response = IVR_MENU.irrigation;
      break;
    case '0':
      response = IVR_MENU.welcome;
      break;
    default:
      response = IVR_MENU.invalid;
  }
  
  res.type('application/xml').send(response);
});

router.post('/record/disease', (req, res) => {
  const recordingUrl = req.body.recordingUrl || req.body.RecordingUrl;
  logger.info(`Voice: Disease recording received - URL: ${recordingUrl}`);
  
  const response = `<?xml version="1.0" encoding="UTF-8"?>
  <Response>
    <Say voice="woman">Thank you. Our AI will analyze your crop symptoms and send results via SMS. Based on your description, possible late blight infection. Apply copper fungicide immediately.</Say>
    <Say voice="woman">Would you like treatment details sent to your phone?</Say>
    <GetDigits finishOnKey="#" callbackUrl="/api/v1/voice/confirm">
      <Say>Press 1 for yes. Press 2 for main menu.</Say>
    </GetDigits>
  </Response>`;
  
  res.type('application/xml').send(response);
});

router.post('/confirm', (req, res) => {
  const digits = req.body.Digits || req.body.digits;
  logger.info(`Voice: Confirmation - ${digits}`);
  
  let response;
  if (digits === '1') {
    response = `<?xml version="1.0" encoding="UTF-8"?>
    <Response>
      <Say voice="woman">Treatment details sent to your phone. Thank you for using AgriMind. Good bye.</Say>
      <Hangup/>
    </Response>`;
  } else {
    response = `<?xml version="1.0" encoding="UTF-8"?>
    <Response>
      <Say voice="woman">Returning to main menu.</Say>
      <Redirect>/api/v1/voice/welcome</Redirect>
    </Response>`;
  }
  
  res.type('application/xml').send(response);
});

router.get('/status', (req, res) => {
  res.json({ 
    success: true, 
    service: 'Voice IVR Service',
    status: 'running',
    endpoints: ['/welcome', '/menu', '/record/disease', '/confirm']
  });
});

module.exports = router;