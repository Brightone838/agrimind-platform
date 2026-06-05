'use strict';
/**
 * LAYER 5 & 6: AI AGENTS & AGRIMIND CORE
 * Routes for specialist AI agents and central reasoning engine
 */
const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const logger = require('../utils/logger');

// Import agents (these files should exist from earlier)
let weatherAgent, diseaseAgent, marketAgent, agrimindCore;

try {
    weatherAgent = require('../services/agents/weatherAgent');
    diseaseAgent = require('../services/agents/diseaseAgent');
    marketAgent = require('../services/agents/marketAgent');
    agrimindCore = require('../services/agrimindCore');
} catch (e) {
    logger.warn('Some agent modules not loaded yet:', e.message);
}

// Weather Agent endpoints
router.get('/weather/current', authenticate, async (req, res) => {
    const { lat, lon, city = 'Nakuru', country = 'KE' } = req.query;
    
    if (!weatherAgent) {
        return res.json({ 
            success: true, 
            data: { 
                mock: true, 
                current: { temp: 24, humidity: 74, description: 'Partly cloudy' },
                message: 'Weather Agent module loading...' 
            } 
        });
    }
    
    const result = await weatherAgent.analyze({ latitude: lat, longitude: lon, city, country });
    res.json({ success: true, data: result });
});

// Disease Agent endpoints
router.post('/disease/predict', authenticate, async (req, res) => {
    const { weatherData, sensorData, cropType, county } = req.body;
    
    if (!diseaseAgent) {
        return res.json({ 
            success: true, 
            data: { 
                mock: true, 
                overall_risk: 'medium',
                threats: [{ disease: 'Late Blight', risk_level: 'high', action: 'Apply preventive fungicide' }]
            } 
        });
    }
    
    const result = await diseaseAgent.analyze({ 
        weatherData, sensorData, cropType, 
        farmerId: req.user.id, county 
    });
    res.json({ success: true, data: result });
});

// Market Agent endpoints
router.get('/market/analyze', authenticate, async (req, res) => {
    const { cropType, location } = req.query;
    
    if (!marketAgent) {
        return res.json({ 
            success: true, 
            data: { 
                mock: true, 
                crop: cropType || 'maize',
                best_market: { name: 'Nairobi', price: 52 },
                recommendation: { action: 'SELL_NOW', reason: 'Prices are favorable' }
            } 
        });
    }
    
    const result = await marketAgent.analyze({ 
        cropType, farmerLocation: location, quantity_kg: null 
    });
    res.json({ success: true, data: result });
});

// AgriMind Core - The Central Reasoning Engine
router.post('/core/analyze', authenticate, async (req, res) => {
    const { sensorData, cropType, latitude, longitude, city } = req.body;
    
    if (!agrimindCore) {
        return res.json({ 
            success: true, 
            data: { 
                mock: true,
                state: { overall_health: 72, health_label: 'Good' },
                action_plan: [{ action: 'Continue regular monitoring', urgency: 'low' }],
                overall_risk_pct: 28
            } 
        });
    }
    
    const result = await agrimindCore.runFullIntelligence({
        farmerId: req.user.id,
        farmerProfile: req.user,
        sensorData,
        cropType,
        latitude,
        longitude,
        city,
        requestedBy: 'manual'
    });
    res.json({ success: true, data: result });
});

// Health check for all agents
router.get('/health', authenticate, async (req, res) => {
    res.json({
        success: true,
        data: {
            weather_agent: !!weatherAgent,
            disease_agent: !!diseaseAgent,
            market_agent: !!marketAgent,
            agrimind_core: !!agrimindCore,
            timestamp: new Date().toISOString()
        }
    });
});

module.exports = router;