'use strict';
/**
 * LAYER 1: MARKET PRICE SERVICE
 * Live market price data from various sources
 */
const { get, set } = require('../../config/redis');
const { sequelize } = require('../../config/database');
const logger = require('../../utils/logger');
const ingestionService = require('../../ingestion/ingestion.service');

class MarketPriceService {
    constructor() {
        this.marketSources = {
            nairobi: 'Nairobi',
            kisumu: 'Kisumu',
            mombasa: 'Mombasa',
            nakuru: 'Nakuru',
            eldoret: 'Eldoret'
        };
    }

    async fetchLiveMarketPrices(city = null) {
        if (city && this.marketSources[city.toLowerCase()]) {
            return this.fetchFromSource(city.toLowerCase());
        }
        
        const results = {};
        for (const [city, name] of Object.entries(this.marketSources)) {
            results[name] = await this.fetchFromSource(city);
        }
        return results;
    }

    async fetchFromSource(city) {
        const cacheKey = `market:live:${city}`;
        const cached = await get(cacheKey);
        if (cached) return cached;

        const prices = this.getMockMarketPrices(city);
        await set(cacheKey, prices, 1800);
        return prices;
    }

    getMockMarketPrices(city) {
        const basePrices = {
            nairobi: { maize: 52, tomato: 85, beans: 90, kale: 30, potato: 52, onion: 72 },
            kisumu: { maize: 48, tomato: 80, beans: 85, kale: 28, potato: 48, onion: 68 },
            mombasa: { maize: 55, tomato: 90, beans: 95, kale: 35, potato: 58, onion: 78 },
            nakuru: { maize: 50, tomato: 78, beans: 82, kale: 25, potato: 50, onion: 65 },
            eldoret: { maize: 49, tomato: 75, beans: 80, kale: 24, potato: 46, onion: 62 }
        };
        
        const prices = basePrices[city] || basePrices.nairobi;
        
        return {
            market: this.marketSources[city] || city,
            timestamp: new Date().toISOString(),
            prices: Object.entries(prices).map(([crop, price]) => ({
                crop: crop.charAt(0).toUpperCase() + crop.slice(1),
                price_kes: price,
                unit: 'kg',
                trend: this.getPriceTrend(crop, price)
            }))
        };
    }

    getPriceTrend(crop, currentPrice) {
        const trends = { maize: 'up', tomato: 'down', beans: 'up', kale: 'stable', potato: 'stable', onion: 'up' };
        return trends[crop] || 'stable';
    }

    async getMarketPrices(cropType = null, market = null, days = 7) {
        let query = `
            SELECT source, crop_type, price_kes_per_kg, recorded_at
            FROM market_price_feeds
            WHERE recorded_at > NOW() - INTERVAL '${days} days'
        `;
        const params = [];
        
        if (cropType) {
            params.push(cropType);
            query += ` AND crop_type = $${params.length}`;
        }
        if (market) {
            params.push(market);
            query += ` AND source = $${params.length}`;
        }
        
        query += ` ORDER BY recorded_at DESC LIMIT 100`;
        
        const prices = await sequelize.query(query, { 
            replacements: params, 
            type: sequelize.QueryTypes.SELECT 
        });
        
        return prices;
    }

    async ingestMarketPrices() {
        const allPrices = await this.fetchLiveMarketPrices();
        let ingested = 0;
        
        for (const [market, data] of Object.entries(allPrices)) {
            for (const price of data.prices) {
                await sequelize.query(`
                    INSERT INTO market_price_feeds (source, crop_type, price_kes_per_kg, recorded_at)
                    VALUES ($1, $2, $3, NOW())
                `, {
                    replacements: [market, price.crop.toLowerCase(), price.price_kes]
                });
                ingested++;
            }
        }
        
        logger.info(`Market prices ingested: ${ingested} records`);
        return { ingested, markets: Object.keys(allPrices).length };
    }

    async getBestMarket(cropType) {
        const result = await sequelize.query(`
            SELECT source, AVG(price_kes_per_kg) as avg_price
            FROM market_price_feeds
            WHERE crop_type = $1 AND recorded_at > NOW() - INTERVAL '1 day'
            GROUP BY source
            ORDER BY avg_price DESC
            LIMIT 1
        `, { replacements: [cropType.toLowerCase()], type: sequelize.QueryTypes.SELECT });
        
        return result[0] || null;
    }
}

module.exports = new MarketPriceService();