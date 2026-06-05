'use strict';
/**
 * Weather Processor - Handles weather data from OpenWeatherMap and manual entries
 * Converts raw weather payload to standardized weather_readings table
 */
const { sequelize } = require('../../config/database');
const { get, set, del } = require('../../config/redis');
const logger = require('../../utils/logger');
const { createNotification } = require('../../services/notification.service');

class WeatherProcessor {
    async process(normalizedPayload, payloadId, { sourceId } = {}) {
        logger.info(`WeatherProcessor: Processing payload ${payloadId} from ${sourceId}`);
        
        const {
            temp_c,
            humidity_pct,
            wind_speed_kmh,
            rainfall_mm,
            pressure_hpa,
            description,
            city,
            county,
            recorded_at,
            geo_tag
        } = normalizedPayload;
        
        // Extract location info
        const finalCounty = county || geo_tag?.county;
        const finalCity = city || geo_tag?.city;
        const latitude = geo_tag?.latitude;
        const longitude = geo_tag?.longitude;
        
        // Insert into weather_readings table
        const result = await sequelize.query(`
            INSERT INTO weather_readings (
                source_payload_id, temperature_c, humidity_pct, wind_speed_kmh,
                rainfall_mm, pressure_hpa, description, city, county,
                latitude, longitude, recorded_at, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
            RETURNING id
        `, {
            replacements: [
                payloadId, temp_c, humidity_pct, wind_speed_kmh,
                rainfall_mm, pressure_hpa, description, finalCity, finalCounty,
                latitude, longitude, recorded_at || new Date()
            ]
        });
        
        const weatherId = result[0][0].id;
        
        // Invalidate affected caches
        if (finalCounty) {
            await del(`weather:county:${finalCounty}`);
        }
        if (finalCity) {
            await del(`weather:city:${finalCity}`);
        }
        await del('weather:latest');
        
        // Trigger weather-based alerts
        await this.checkWeatherAlerts(temp_c, humidity_pct, rainfall_mm, wind_speed_kmh, finalCounty, finalCity);
        
        logger.info(`WeatherProcessor: Saved weather reading ${weatherId} for ${finalCounty || finalCity || 'unknown location'}`);
        
        return { success: true, weather_id: weatherId };
    }
    
    async checkWeatherAlerts(temp, humidity, rainfall, windSpeed, county, city) {
        const alerts = [];
        
        // High temperature alert (>32°C)
        if (temp > 32) {
            alerts.push({
                type: 'high_temperature',
                severity: 'high',
                title: '⚠️ High Temperature Alert',
                message: `Temperature reaching ${Math.round(temp)}°C in ${county || city}. Irrigate early morning.`,
                recommendation: 'Water crops before 7 AM. Apply mulch to reduce evaporation.'
            });
        }
        
        // Heavy rainfall alert (>30mm in 24h)
        if (rainfall > 30) {
            alerts.push({
                type: 'heavy_rainfall',
                severity: 'high',
                title: '🌧️ Heavy Rainfall Alert',
                message: `${Math.round(rainfall)}mm rainfall expected in ${county || city}.`,
                recommendation: 'Delay fertilizer application. Ensure drainage systems are clear.'
            });
        }
        
        // High humidity + ideal temperature = disease risk
        if (humidity > 75 && temp >= 15 && temp <= 25) {
            alerts.push({
                type: 'disease_risk',
                severity: 'critical',
                title: '🦠 Critical Disease Risk',
                message: `High humidity (${Math.round(humidity)}%) + ${Math.round(temp)}°C creates ideal conditions for Late Blight.`,
                recommendation: 'Apply preventive copper fungicide within 24 hours.'
            });
        }
        
        // Frost alert (temperature < 5°C)
        if (temp < 5) {
            alerts.push({
                type: 'frost_alert',
                severity: 'critical',
                title: '❄️ Frost Alert',
                message: `Temperature dropping to ${Math.round(temp)}°C. Frost risk for sensitive crops.`,
                recommendation: 'Cover crops. Harvest mature produce immediately.'
            });
        }
        
        // High wind alert (>30 km/h)
        if (windSpeed > 30) {
            alerts.push({
                type: 'high_wind',
                severity: 'medium',
                title: '💨 High Wind Alert',
                message: `Wind speeds reaching ${Math.round(windSpeed)} km/h.`,
                recommendation: 'Avoid spraying today. Secure loose structures.'
            });
        }
        
        // Store alerts in database and notify affected farmers
        if (alerts.length > 0 && county) {
            await this.notifyFarmersInCounty(county, alerts);
        }
        
        return alerts;
    }
    
    async notifyFarmersInCounty(county, alerts) {
        try {
            // Find farmers in this county
            const farmers = await sequelize.query(`
                SELECT u.id, u.phone, u.email, u.language, u.notification_prefs
                FROM users u
                JOIN farmer_profiles fp ON fp.user_id = u.id
                WHERE fp.county = $1 AND u.is_active = true
            `, { replacements: [county], type: sequelize.QueryTypes.SELECT });
            
            for (const farmer of farmers) {
                for (const alert of alerts) {
                    await createNotification({
                        userId: farmer.id,
                        type: 'weather_alert',
                        title: alert.title,
                        message: alert.message,
                        data: { alert_type: alert.type, recommendation: alert.recommendation },
                        priority: alert.severity
                    });
                }
            }
            
            logger.info(`Weather alerts sent to ${farmers.length} farmers in ${county}`);
        } catch (error) {
            logger.error('Failed to send weather alerts:', error.message);
        }
    }
}

module.exports = new WeatherProcessor();