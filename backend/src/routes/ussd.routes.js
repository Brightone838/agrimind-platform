const express = require('express');
const router = express.Router();
const { get, set } = require('../config/redis');
const logger = require('../utils/logger');

// USSD Menu Structure
const MENU = {
  main: {
    text: 'CON Welcome to AgriMind\n1. Crop Disease\n2. Weather\n3. Market Prices\n4. Irrigation Advice\n5. My Farm Report\n0. Exit',
    options: {
      1: 'disease_crop',
      2: 'weather',
      3: 'market_crop',
      4: 'irrigation',
      5: 'farm_report',
      0: 'exit'
    }
  },
  disease_crop: {
    text: 'CON Select crop:\n1. Maize\n2. Tomatoes\n3. Kale\n4. Beans\n5. Potatoes\n00. Back',
    options: {
      1: 'disease_maize',
      2: 'disease_tomato',
      3: 'disease_kale',
      4: 'disease_beans',
      5: 'disease_potato',
      0: 'main'
    }
  },
  disease_maize: {
    text: 'END 🌽 Maize Disease Risk: MODERATE\n\nCommon diseases: Fall Armyworm, Maize Streak Virus\n\nPrevention: Scout weekly, rotate crops\n\nSend photo via WhatsApp +254700246000 for free diagnosis'
  },
  disease_tomato: {
    text: 'END 🍅 Tomato Disease Risk: HIGH\n\nLate blight conditions active. Humidity 74% + 24°C\n\nTreatment: Apply copper fungicide within 24 hours\n\nRemove infected leaves immediately'
  },
  disease_kale: {
    text: 'END 🥦 Kale Disease Risk: LOW\n\nCommon issues: Aphids, Downy Mildew\n\nPrevention: Neem oil spray weekly\n\nEnsure good air circulation'
  },
  disease_beans: {
    text: 'END 🫘 Beans Disease Risk: MODERATE\n\nAngular leaf spot risk elevated\n\nTreatment: Apply mancozeb 2g/L\n\nMaintain 2m spacing between rows'
  },
  disease_potato: {
    text: 'END 🥔 Potato Disease Risk: HIGH\n\nLate blight risk critical\n\nImmediate action: Apply copper fungicide\n\nDestroy infected plants immediately'
  },
  weather: {
    text: 'END 🌤️ Weather Forecast - Nakuru, Kenya\n\nTemperature: 24°C\nHumidity: 74%\nRain: 6.2mm (next 24h)\nWind: 12 km/h\n\nAdvice: Safe to spray today. Avoid fertilizer before rain.'
  },
  market_crop: {
    text: 'CON Select crop for price:\n1. Maize\n2. Tomatoes\n3. Beans\n4. Potatoes\n5. Onions\n00. Back',
    options: {
      1: 'market_maize',
      2: 'market_tomato',
      3: 'market_beans',
      4: 'market_potato',
      5: 'market_onion',
      0: 'main'
    }
  },
  market_maize: {
    text: 'END 🌽 Maize Market Price\n\nNairobi: KES 52/kg\nKisumu: KES 48/kg\nMombasa: KES 55/kg\n\nTrend: 📈 +8% this week\n\nBest market: Mombasa'
  },
  market_tomato: {
    text: 'END 🍅 Tomato Market Price\n\nNairobi: KES 85/kg\nKisumu: KES 78/kg\nMombasa: KES 92/kg\n\nTrend: 📉 -5% this week\n\nBest market: Mombasa'
  },
  market_beans: {
    text: 'END 🫘 Beans Market Price\n\nNairobi: KES 90/kg\nKisumu: KES 85/kg\nMombasa: KES 95/kg\n\nTrend: 📈 +12% this week\n\nBest market: Mombasa'
  },
  market_potato: {
    text: 'END 🥔 Potato Market Price\n\nNairobi: KES 52/kg\nKisumu: KES 48/kg\nMombasa: KES 58/kg\n\nTrend: ➡️ Stable\n\nBest market: Mombasa'
  },
  market_onion: {
    text: 'END 🧅 Onion Market Price\n\nNairobi: KES 72/kg\nKisumu: KES 65/kg\nMombasa: KES 80/kg\n\nTrend: 📈 +6% this week\n\nBest market: Mombasa'
  },
  irrigation: {
    text: 'END 💧 Irrigation Advice\n\nSoil moisture: 62%\nNext irrigation: Tomorrow 6:00 AM\nWater amount: 2,400 liters\nDuration: 28 minutes\n\nDrip irrigation saves 40% water'
  },
  farm_report: {
    text: 'END 📊 Your Farm Report\n\nCrops: Maize(4.2ha), Tomatoes(2.8ha), Kale(1.6ha)\nSoil pH: 6.8 ✓\nMoisture: 62%\nActive alerts: 3\n\nAI scans this month: 47\nYield forecast: +18% vs last season'
  },
  exit: {
    text: 'END Thank you for using AgriMind. Dial *384# again for more services. 🌿'
  }
};

router.post('/', async (req, res) => {
  try {
    let { sessionId, serviceCode, phoneNumber, text } = req.body;
    if (!text) text = '';
    
    const parts = text.split('*');
    const currentStep = parts[parts.length - 1];
    const currentMenu = parts.length === 1 ? 'main' : parts.join('_');
    
    let menuKey = 'main';
    let userChoice = text ? parseInt(currentStep) : null;
    
    if (text === '') {
      menuKey = 'main';
    } else if (MENU[currentMenu] && userChoice !== null) {
      const current = MENU[currentMenu];
      if (current.options && current.options[userChoice]) {
        menuKey = current.options[userChoice];
      } else {
        menuKey = currentMenu;
      }
    } else {
      menuKey = currentMenu;
    }
    
    if (MENU[menuKey] && MENU[menuKey].options && parts.length > 1 && userChoice !== null) {
      const nextMenu = MENU[menuKey].options[userChoice];
      if (nextMenu && MENU[nextMenu]) {
        menuKey = nextMenu;
      }
    }
    
    const response = MENU[menuKey] || MENU.main;
    res.json({ 
      success: true, 
      message: response.text,
      sessionId,
      phoneNumber
    });
    
    logger.info(`USSD: ${phoneNumber} -> ${text || 'start'} -> ${menuKey}`);
    
  } catch (error) {
    logger.error('USSD error:', error);
    res.json({ 
      success: true, 
      message: 'END Technical error. Please try again later.'
    });
  }
});

router.get('/test', (req, res) => {
  res.json({ 
    success: true, 
    message: 'USSD service is running',
    routes: Object.keys(MENU)
  });
});

module.exports = router;