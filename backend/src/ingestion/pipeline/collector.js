'use strict';
/**
 * Data Collector - Fetches data from external sources on schedule
 * Scheduled to run via cron jobs
 */
const axios = require('axios');
const { sequelize } = require('../../config/database');
const logger = require('../../utils/logger');
const ingestionService = require('../ingestion.service');

class DataCollector {
    constructor() {
        this.isRunning = false;
        this.sources = [];
    }
    
    async initialize() {
        // Load active data sources
        this.sources = await sequelize.query(`
            SELECT * FROM data_sources 
            WHERE is_active = true AND ingestion_frequency_minutes > 0
        `, { type: sequelize.QueryTypes.SELECT });
        
        logger.info(`DataCollector initialized with ${this.sources.length} active sources`);
    }
    
    async collectFromSource(source) {
        logger.info(`Collecting data from ${source.source_name}`);
        
        try {
            let data = null;
            
            switch (source.source_name) {
                case 'weather_openweather':
                    data = await this.collectWeatherData();
                    break;
                case 'market_nairobi':
                case 'market_kisumu':
                case 'market_mombasa':
                    data = await this.collectMarketData(source.source_name);
                    break;
                default:
                    logger.warn(`No collector for source: ${source.source_name}`);
                    return;
            }
            
            if (data) {
                await ingestionService.ingest(source.source_name, data, {
                    metadata: { collector: true, collected_at: new Date().toISOString() }
                });
            }
            
            // Update last ingestion time
            await sequelize.query(`
                UPDATE data_sources SET last_ingestion_at = NOW(), updated_at = NOW()
                WHERE source_name = $1
            `, { replacements: [source.source_name] });
            
        } catch (error) {
            logger.error(`Failed to collect from ${source.source_name}:`, error.message);
            await sequelize.query(`
                UPDATE data_sources SET last_error_at = NOW(), updated_at = NOW()
                WHERE source_name = $1
            `, { replacements: [source.source_name] });
        }
    }
    
    async collectWeatherData() {
        const apiKey = process.env.OPENWEATHER_API_KEY;
        if (!apiKey) {
            logger.warn('OpenWeather API key not configured');
            return null;
        }
        
        // Collect for major Kenyan cities
        const cities = ['Nakuru,KE', 'Kisumu,KE', 'Nairobi,KE', 'Mombasa,KE', 'Eldoret,KE', 'Kakamega,KE'];
        const results = [];
        
        for (const city of cities) {
            try {
                const response = await axios.get(
                    `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`
                );
                
                results.push({
                    city: city.split(',')[0],
                    temp_c: response.data.main.temp,
                    humidity_pct: response.data.main.humidity,
                    wind_speed_kmh: response.data.wind.speed * 3.6,
                    description: response.data.weather[0].description,
                    recorded_at: new Date().toISOString()
                });
            } catch (err) {
                logger.error(`Failed to fetch weather for ${city}:`, err.message);
            }
        }
        
        return { type: 'bulk', readings: results };
    }
    
    async collectMarketData(sourceName) {
        // In production, fetch from actual market APIs
        // For now, return mock data
        const mockPrices = {
            maize: 48 + Math.random() * 10,
            tomato: 75 + Math.random() * 20,
            beans: 85 + Math.random() * 15,
            kale: 28 + Math.random() * 8
        };
        
        return {
            source: sourceName,
            prices: mockPrices,
            collected_at: new Date().toISOString()
        };
    }
    
    async startScheduledCollection() {
        if (this.isRunning) return;
        this.isRunning = true;
        
        await this.initialize();
        
        // Run every 15 minutes
        setInterval(async () => {
            for (const source of this.sources) {
                await this.collectFromSource(source);
            }
        }, 15 * 60 * 1000);
        
        logger.info('Scheduled data collection started');
    }
}

module.exports = new DataCollector();