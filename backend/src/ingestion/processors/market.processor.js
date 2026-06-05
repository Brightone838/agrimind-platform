'use strict';
/**
 * Market Processor - Handles market price data from APIs and manual entries
 * Converts raw market payload to standardized market_prices_processed table
 */
const { sequelize } = require('../../config/database');
const { get, set, del } = require('../../config/redis');
const logger = require('../../utils/logger');
const { createNotification } = require('../../services/notification.service');

class MarketProcessor {
    async process(normalizedPayload, payloadId, { sourceId } = {}) {
        logger.info(`MarketProcessor: Processing payload ${payloadId} from ${sourceId}`);
        
        const {
            crop_type,
            market_name,
            county,
            price_kes_per_unit,
            unit,
            quality_grade,
            recorded_date,
            volume_kg,
            geo_tag
        } = normalizedPayload;
        
        const finalCrop = crop_type?.toLowerCase().trim();
        const finalMarket = market_name?.toLowerCase().trim();
        const finalCounty = county || geo_tag?.county;
        const finalUnit = unit || 'kg';
        const finalQuality = quality_grade || 'A';
        const recordDate = recorded_date ? new Date(recorded_date) : new Date();
        
        // Validate required fields
        if (!finalCrop) {
            throw new Error('crop_type is required for market data');
        }
        if (!finalMarket) {
            throw new Error('market_name is required for market data');
        }
        if (!price_kes_per_unit || price_kes_per_unit <= 0) {
            throw new Error('price_kes_per_unit must be positive');
        }
        
        // Insert into market_prices_processed
        const result = await sequelize.query(`
            INSERT INTO market_prices_processed (
                source_payload_id, crop_type, market_name, county,
                price_kes_per_unit, unit, quality_grade, recorded_date, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
            RETURNING id
        `, {
            replacements: [
                payloadId, finalCrop, finalMarket, finalCounty,
                price_kes_per_unit, finalUnit, finalQuality, recordDate
            ]
        });
        
        const priceId = result[0][0].id;
        
        // Invalidate cache
        await del(`market:prices:${finalCrop}`);
        await del(`market:latest`);
        
        // Analyze price trends and notify farmers
        await this.analyzePriceTrend(finalCrop, finalMarket, price_kes_per_unit, finalCounty);
        
        logger.info(`MarketProcessor: Saved price for ${finalCrop} at ${finalMarket}: KES ${price_kes_per_unit}/${finalUnit}`);
        
        return { success: true, price_id: priceId };
    }
    
    async analyzePriceTrend(crop, market, currentPrice, county) {
        try {
            // Get historical prices for this crop and market (last 7 days)
            const historical = await sequelize.query(`
                SELECT price_kes_per_unit, recorded_date
                FROM market_prices_processed
                WHERE crop_type = $1 AND market_name = $2
                AND recorded_date > NOW() - INTERVAL '7 days'
                ORDER BY recorded_date DESC
                LIMIT 7
            `, { replacements: [crop, market], type: sequelize.QueryTypes.SELECT });
            
            if (historical.length < 2) return;
            
            const oldPrice = historical[historical.length - 1].price_kes_per_unit;
            const priceChange = ((currentPrice - oldPrice) / oldPrice) * 100;
            
            // Significant price change detected (>10%)
            if (Math.abs(priceChange) > 10) {
                const direction = priceChange > 0 ? 'up' : 'down';
                const severity = Math.abs(priceChange) > 20 ? 'high' : 'medium';
                
                // Notify farmers subscribed to this crop
                await this.notifyFarmersOfPriceChange(crop, market, currentPrice, priceChange, direction, county);
            }
            
            // Update price trend in cache
            await set(`market:trend:${crop}:${market}`, {
                crop,
                market,
                current_price: currentPrice,
                price_change_pct: priceChange,
                direction: priceChange >= 0 ? 'up' : 'down',
                updated_at: new Date().toISOString()
            }, 3600);
            
        } catch (error) {
            logger.error('Price trend analysis failed:', error.message);
        }
    }
    
    async notifyFarmersOfPriceChange(crop, market, price, changePct, direction, county) {
        try {
            // Find farmers growing this crop
            let farmers = [];
            
            if (county) {
                farmers = await sequelize.query(`
                    SELECT u.id, u.phone, u.email, u.language
                    FROM users u
                    JOIN farmer_profiles fp ON fp.user_id = u.id
                    WHERE fp.county = $1 
                    AND $2 = ANY(fp.primary_crops)
                    AND u.is_active = true
                `, { replacements: [county, crop], type: sequelize.QueryTypes.SELECT });
            } else {
                farmers = await sequelize.query(`
                    SELECT u.id, u.phone, u.email, u.language
                    FROM users u
                    JOIN farmer_profiles fp ON fp.user_id = u.id
                    WHERE $1 = ANY(fp.primary_crops)
                    AND u.is_active = true
                `, { replacements: [crop], type: sequelize.QueryTypes.SELECT });
            }
            
            const directionEmoji = direction === 'up' ? '📈' : '📉';
            const directionText = direction === 'up' ? 'increased' : 'decreased';
            
            for (const farmer of farmers) {
                const lang = farmer.language || 'en';
                let message = lang === 'sw' 
                    ? `${directionEmoji} Bei ya ${crop} ${directionText} kwa ${Math.abs(Math.round(changePct))}% katika soko la ${market}. Sasa ni KES ${price}/kg.`
                    : `${directionEmoji} ${crop} prices have ${directionText} by ${Math.abs(Math.round(changePct))}% at ${market} market. Now KES ${price}/kg.`;
                
                if (direction === 'up') {
                    message += lang === 'sw' ? ' Wakati mzuri wa kuuza!' : ' Good time to sell!';
                } else {
                    message += lang === 'sw' ? ' Subiri bei ipande kabla ya kuuza.' : ' Consider waiting for prices to recover.';
                }
                
                await createNotification({
                    userId: farmer.id,
                    type: 'market_alert',
                    title: `💰 ${crop.charAt(0).toUpperCase() + crop.slice(1)} Price Update`,
                    message: message,
                    data: { crop, market, price, change_pct: changePct, direction },
                    priority: Math.abs(changePct) > 20 ? 'high' : 'medium'
                });
            }
            
            logger.info(`Price change notification sent to ${farmers.length} farmers growing ${crop}`);
        } catch (error) {
            logger.error('Failed to notify farmers of price change:', error.message);
        }
    }
}

module.exports = new MarketProcessor();