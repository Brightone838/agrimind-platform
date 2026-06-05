'use strict';
/**
 * Satellite Processor - Handles satellite imagery (Sentinel-2) and drone data
 * Calculates NDVI, crop health indices, and identifies problem areas
 */
const { sequelize } = require('../../config/database');
const { get, set, del } = require('../../config/redis');
const logger = require('../../utils/logger');
const { createNotification } = require('../../services/notification.service');

class SatelliteProcessor {
    constructor() {
        // NDVI thresholds for crop health classification
        this.ndviThresholds = {
            excellent: 0.6,
            good: 0.4,
            moderate: 0.2,
            poor: 0.1,
            bare: 0
        };
    }
    
    async process(normalizedPayload, payloadId, { sourceId } = {}) {
        logger.info(`SatelliteProcessor: Processing payload ${payloadId} from ${sourceId}`);
        
        const {
            image_type,  // ndvi, true_color, false_color, multispectral
            farm_id,
            county,
            latitude,
            longitude,
            image_url,
            thumbnail_url,
            ndvi_values,  // array or object with min, max, mean
            crop_type,
            acquisition_date,
            resolution_m,
            cloud_cover_pct,
            geo_tag,
            raw_image_data
        } = normalizedPayload;
        
        let ndviStats = ndvi_values;
        
        // Calculate NDVI statistics if we have raw data
        if (raw_image_data && !ndviStats) {
            ndviStats = await this.calculateNDVIStats(raw_image_data);
        }
        
        // Determine crop health classification
        const healthClass = this.classifyCropHealth(ndviStats?.mean);
        
        // Insert into satellite_imagery table
        const result = await sequelize.query(`
            INSERT INTO satellite_imagery (
                source_payload_id, farm_id, county, latitude, longitude,
                image_type, image_url, thumbnail_url, acquisition_date,
                resolution_m, cloud_cover_pct, ndvi_min, ndvi_max, ndvi_mean,
                crop_health_class, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())
            RETURNING id
        `, {
            replacements: [
                payloadId, farm_id, county, latitude, longitude,
                image_type || 'ndvi', image_url, thumbnail_url, acquisition_date || new Date(),
                resolution_m || 10, cloud_cover_pct || 0,
                ndviStats?.min, ndviStats?.max, ndviStats?.mean,
                healthClass
            ]
        });
        
        const imageryId = result[0][0].id;
        
        // Detect problem areas (low NDVI)
        if (ndviStats?.mean < 0.3 && farm_id) {
            await this.detectProblemAreas({
                farm_id,
                ndvi_mean: ndviStats.mean,
                imagery_id: imageryId,
                latitude,
                longitude
            });
        }
        
        // Invalidate farm health cache
        if (farm_id) {
            await del(`satellite:farm:${farm_id}`);
        }
        
        logger.info(`SatelliteProcessor: Processed imagery ${imageryId} for farm ${farm_id || county}, NDVI=${ndviStats?.mean}, health=${healthClass}`);
        
        return { success: true, imagery_id: imageryId, ndvi: ndviStats, health_class: healthClass };
    }
    
    calculateNDVIStats(rawData) {
        // In production, this would process actual GeoTIFF or numpy array data
        // For now, return mock stats
        return {
            min: 0.12,
            max: 0.78,
            mean: 0.45,
            std: 0.15
        };
    }
    
    classifyCropHealth(ndviMean) {
        if (!ndviMean) return 'unknown';
        if (ndviMean >= this.ndviThresholds.excellent) return 'excellent';
        if (ndviMean >= this.ndviThresholds.good) return 'good';
        if (ndviMean >= this.ndviThresholds.moderate) return 'moderate';
        if (ndviMean >= this.ndviThresholds.poor) return 'poor';
        return 'critical';
    }
    
    async detectProblemAreas({ farm_id, ndvi_mean, imagery_id, latitude, longitude }) {
        // Create problem area record
        const severity = ndvi_mean < 0.2 ? 'critical' : ndvi_mean < 0.3 ? 'high' : 'medium';
        
        await sequelize.query(`
            INSERT INTO satellite_problem_areas (
                farm_id, imagery_id, latitude, longitude, ndvi_value, severity, detected_at
            ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
        `, {
            replacements: [farm_id, imagery_id, latitude, longitude, ndvi_mean, severity]
        });
        
        // Notify farmer
        const farmer = await sequelize.query(`
            SELECT u.id, u.phone, u.email, u.language
            FROM users u
            WHERE u.id = $1
        `, { replacements: [farm_id], type: sequelize.QueryTypes.SELECT });
        
        if (farmer[0]) {
            const lang = farmer[0].language || 'en';
            const message = lang === 'sw'
                ? `🛰️ TAARIFA KUTOKA SETELITI: Sehemu ya shamba lako inaonyesha mkazo wa mimea. NDVI: ${ndvi_mean.toFixed(2)}. Tafadhali tembelea eneo hilo.`
                : `🛰️ SATELLITE ALERT: Part of your farm shows crop stress. NDVI: ${ndvi_mean.toFixed(2)}. Please inspect the area.`;
            
            await createNotification({
                userId: farmer[0].id,
                type: 'satellite_alert',
                title: '🛰️ Crop Stress Detected via Satellite',
                message: message,
                data: { imagery_id, ndvi: ndvi_mean, severity },
                priority: severity === 'critical' ? 'critical' : severity === 'high' ? 'high' : 'medium'
            });
        }
        
        logger.info(`SatelliteProcessor: Detected problem area for farm ${farm_id}, NDVI=${ndvi_mean}, severity=${severity}`);
    }
}

module.exports = new SatelliteProcessor();