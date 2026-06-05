'use strict';
/**
 * Sensor Processor - Handles IoT sensor data (soil moisture, pH, NPK, weather stations)
 * Converts raw sensor payload to standardized sensor_readings_processed table
 */
const { sequelize } = require('../../config/database');
const { get, set, del } = require('../../config/redis');
const logger = require('../../utils/logger');
const { createNotification } = require('../../services/notification.service');

class SensorProcessor {
    async process(normalizedPayload, payloadId, { sourceId } = {}) {
        logger.info(`SensorProcessor: Processing payload ${payloadId} from ${sourceId}`);
        
        const {
            soil_moisture_pct,
            soil_temperature_c,
            soil_ph,
            ec_us_per_cm,
            nitrogen_ppm,
            phosphorus_ppm,
            potassium_ppm,
            air_temperature_c,
            air_humidity_pct,
            device_id,
            farmer_id,
            recorded_at,
            geo_tag
        } = normalizedPayload;
        
        // Determine device type from source
        let deviceType = 'unknown';
        if (sourceId === 'iot_soil_moisture') deviceType = 'soil_moisture';
        else if (sourceId === 'iot_soil_ph') deviceType = 'soil_ph';
        else if (sourceId === 'iot_npk') deviceType = 'npk';
        else if (sourceId === 'iot_weather_station') deviceType = 'weather_station';
        
        // Find or create device record
        let actualDeviceId = device_id;
        if (!actualDeviceId && geo_tag?.device_id) {
            actualDeviceId = geo_tag.device_id;
        }
        
        if (actualDeviceId) {
            await this.updateDeviceLastSeen(actualDeviceId, sourceId);
        }
        
        // Determine farmer_id (from payload, device, or geo_tag)
        let actualFarmerId = farmer_id;
        if (!actualFarmerId && actualDeviceId) {
            const device = await this.getDeviceById(actualDeviceId);
            actualFarmerId = device?.farmer_id;
        }
        
        // Insert into sensor_readings_processed
        const result = await sequelize.query(`
            INSERT INTO sensor_readings_processed (
                source_payload_id, device_id, farmer_id,
                soil_moisture_pct, soil_temperature_c, soil_ph, ec_us_per_cm,
                nitrogen_ppm, phosphorus_ppm, potassium_ppm,
                air_temperature_c, air_humidity_pct, recorded_at, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
            RETURNING id
        `, {
            replacements: [
                payloadId, actualDeviceId, actualFarmerId,
                soil_moisture_pct, soil_temperature_c, soil_ph, ec_us_per_cm,
                nitrogen_ppm, phosphorus_ppm, potassium_ppm,
                air_temperature_c, air_humidity_pct, recorded_at || new Date()
            ]
        });
        
        const readingId = result[0][0].id;
        
        // Invalidate cache
        if (actualFarmerId) {
            await del(`iot:dashboard:${actualFarmerId}`);
            await del(`iot:aggregated:${actualFarmerId}`);
        }
        
        // Check for alert conditions
        await this.checkSensorAlerts({
            soil_moisture_pct,
            soil_ph,
            nitrogen_ppm,
            phosphorus_ppm,
            potassium_ppm,
            air_temperature_c,
            device_id: actualDeviceId,
            farmer_id: actualFarmerId
        });
        
        logger.info(`SensorProcessor: Saved reading ${readingId} for device ${actualDeviceId || 'unknown'}`);
        
        return { success: true, reading_id: readingId };
    }
    
    async updateDeviceLastSeen(deviceId, sourceId) {
        await sequelize.query(`
            UPDATE sensor_devices 
            SET last_seen = NOW(), is_online = true, updated_at = NOW()
            WHERE id = $1 OR device_uid = $1
        `, { replacements: [deviceId] });
    }
    
    async getDeviceById(deviceId) {
        const result = await sequelize.query(`
            SELECT id, farmer_id, device_uid, name, type
            FROM sensor_devices
            WHERE id = $1 OR device_uid = $1
        `, { replacements: [deviceId], type: sequelize.QueryTypes.SELECT });
        return result[0] || null;
    }
    
    async checkSensorAlerts(sensorData) {
        const alerts = [];
        const { farmer_id, soil_moisture_pct, soil_ph, nitrogen_ppm, phosphorus_ppm, potassium_ppm, air_temperature_c } = sensorData;
        
        // Low soil moisture alert
        if (soil_moisture_pct !== undefined && soil_moisture_pct < 35) {
            alerts.push({
                type: 'low_soil_moisture',
                severity: 'critical',
                title: '💧 Critical Low Soil Moisture',
                message: `Soil moisture at ${Math.round(soil_moisture_pct)}% - below optimal threshold.`,
                recommendation: 'Irrigate immediately. Target 60-70% moisture.'
            });
        } else if (soil_moisture_pct !== undefined && soil_moisture_pct < 45) {
            alerts.push({
                type: 'low_soil_moisture',
                severity: 'medium',
                title: '⚠️ Low Soil Moisture Warning',
                message: `Soil moisture at ${Math.round(soil_moisture_pct)}%.`,
                recommendation: 'Schedule irrigation within 24 hours.'
            });
        }
        
        // Soil pH out of optimal range (5.5-7.5)
        if (soil_ph !== undefined && (soil_ph < 5.5 || soil_ph > 7.5)) {
            alerts.push({
                type: 'soil_ph_issue',
                severity: 'high',
                title: '🧪 Soil pH Issue Detected',
                message: `Soil pH at ${soil_ph} - outside optimal range (5.5-7.5).`,
                recommendation: soil_ph < 5.5 ? 'Apply agricultural lime to raise pH.' : 'Apply sulfur to lower pH.'
            });
        }
        
        // NPK deficiencies
        if (nitrogen_ppm !== undefined && nitrogen_ppm < 40) {
            alerts.push({
                type: 'nitrogen_deficiency',
                severity: 'high',
                title: '🌱 Nitrogen Deficiency Detected',
                message: `Nitrogen level at ${Math.round(nitrogen_ppm)} ppm.`,
                recommendation: 'Apply CAN or urea fertilizer at 50kg/ha.'
            });
        }
        
        if (phosphorus_ppm !== undefined && phosphorus_ppm < 30) {
            alerts.push({
                type: 'phosphorus_deficiency',
                severity: 'high',
                title: '🌿 Phosphorus Deficiency Detected',
                message: `Phosphorus level at ${Math.round(phosphorus_ppm)} ppm.`,
                recommendation: 'Apply DAP fertilizer at planting.'
            });
        }
        
        if (potassium_ppm !== undefined && potassium_ppm < 40) {
            alerts.push({
                type: 'potassium_deficiency',
                severity: 'medium',
                title: '🍂 Potassium Deficiency Detected',
                message: `Potassium level at ${Math.round(potassium_ppm)} ppm.`,
                recommendation: 'Apply muriate of potash (MOP) fertilizer.'
            });
        }
        
        // High temperature stress
        if (air_temperature_c !== undefined && air_temperature_c > 32) {
            alerts.push({
                type: 'heat_stress',
                severity: 'high',
                title: '🌡️ Heat Stress Alert',
                message: `Air temperature at ${Math.round(air_temperature_c)}°C.`,
                recommendation: 'Irrigate early morning. Provide shade for sensitive crops.'
            });
        }
        
        // Send alerts to farmer
        if (alerts.length > 0 && farmer_id) {
            for (const alert of alerts) {
                await createNotification({
                    userId: farmer_id,
                    type: 'sensor_alert',
                    title: alert.title,
                    message: alert.message,
                    data: { sensor_type: alert.type, recommendation: alert.recommendation },
                    priority: alert.severity
                });
            }
            logger.info(`Sensor alerts sent to farmer ${farmer_id}: ${alerts.length} alerts`);
        }
        
        return alerts;
    }
}

module.exports = new SensorProcessor();