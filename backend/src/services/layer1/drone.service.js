'use strict';
/**
 * LAYER 1: DRONE SERVICE
 * Drone imagery processing and analysis
 */
const { get, set } = require('../../config/redis');
const { sequelize } = require('../../config/database');
const logger = require('../../utils/logger');
const { createNotification } = require('../../services/notification.service');

class DroneService {
    constructor() {
        this.supportedDrones = ['DJI Mavic 3', 'DJI Phantom 4', 'Parrot Anafi'];
    }

    async processDroneImage(imageUrl, farmId, metadata = {}) {
        const result = await this.analyzeDroneImage(imageUrl, metadata);
        
        await sequelize.query(`
            INSERT INTO drone_imagery (
                farm_id, image_url, thumbnail_url, image_type, drone_model,
                altitude_m, gsd_cm_per_pixel, latitude, longitude,
                captured_at, analysis_result, health_score, problem_areas
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        `, {
            replacements: [
                farmId, imageUrl, result.thumbnail_url, metadata.image_type || 'rgb',
                metadata.drone_model, metadata.altitude_m, metadata.gsd_cm_per_pixel,
                metadata.latitude, metadata.longitude, metadata.captured_at || new Date(),
                result.analysis_result, result.health_score, JSON.stringify(result.problem_areas)
            ]
        });
        
        if (result.health_score < 60) {
            await createNotification({
                userId: farmId,
                type: 'drone_alert',
                title: result.health_score < 40 ? '🚨 Critical Crop Stress Detected' : '⚠️ Drone Detected Crop Issues',
                message: `Drone survey detected crop health issues (score: ${result.health_score}/100). ${result.recommendations[0]}`,
                data: { health_score: result.health_score, problem_areas: result.problem_areas },
                priority: result.health_score < 40 ? 'critical' : 'high'
            });
        }
        
        return result;
    }

    async analyzeDroneImage(imageUrl, metadata) {
        const healthScore = 65 + Math.floor(Math.random() * 30);
        
        return {
            health_score: healthScore,
            thumbnail_url: imageUrl.replace(/\.[^/.]+$/, '_thumb.jpg'),
            analysis_result: {
                ndvi_mean: (healthScore / 100).toFixed(2),
                plant_count: 12450,
                canopy_cover_pct: healthScore,
                uniformity_score: 78
            },
            problem_areas: healthScore < 70 ? [
                { x: 120, y: 85, ndvi: 0.28, issue: 'Water stress', severity: 'medium' },
                { x: 340, y: 210, ndvi: 0.31, issue: 'Nutrient deficiency', severity: 'low' }
            ] : [],
            recommendations: healthScore < 60 
                ? ['Irrigate north-east section immediately', 'Apply nitrogen fertilizer', 'Schedule follow-up survey in 7 days']
                : ['Continue current practices', 'Schedule next survey in 14 days'],
            processed_at: new Date().toISOString()
        };
    }

    async scheduleMission(farmId, missionData) {
        const result = await sequelize.query(`
            INSERT INTO drone_missions (
                farm_id, mission_name, drone_type, start_time, waypoints,
                area_covered_ha, pilot_name, notes, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'scheduled')
            RETURNING id
        `, {
            replacements: [
                farmId, missionData.mission_name, missionData.drone_type,
                missionData.start_time, JSON.stringify(missionData.waypoints || []),
                missionData.area_covered_ha, missionData.pilot_name, missionData.notes
            ]
        });
        
        logger.info(`Drone mission scheduled for farm ${farmId}: ${result[0][0].id}`);
        return { mission_id: result[0][0].id, status: 'scheduled' };
    }

    async getFarmDroneHistory(farmId, days = 30) {
        const history = await sequelize.query(`
            SELECT id, image_url, thumbnail_url, image_type, captured_at, health_score, problem_areas
            FROM drone_imagery
            WHERE farm_id = $1 AND captured_at > NOW() - INTERVAL '${days} days'
            ORDER BY captured_at DESC
        `, { replacements: [farmId], type: sequelize.QueryTypes.SELECT });
        
        return history;
    }

    async getDroneMissions(farmId, status = null) {
        let query = `SELECT * FROM drone_missions WHERE farm_id = $1`;
        const params = [farmId];
        
        if (status) {
            params.push(status);
            query += ` AND status = $${params.length}`;
        }
        
        query += ` ORDER BY start_time DESC`;
        
        const missions = await sequelize.query(query, { 
            replacements: params, 
            type: sequelize.QueryTypes.SELECT 
        });
        
        return missions;
    }
}

module.exports = new DroneService();