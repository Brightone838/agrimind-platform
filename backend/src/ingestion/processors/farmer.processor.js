'use strict';
/**
 * Farmer Processor - Handles farmer-submitted data (disease reports, yield reports, feedback)
 * Converts raw farmer payload to appropriate database tables
 */
const { sequelize } = require('../../config/database');
const { get, set, del } = require('../../config/redis');
const logger = require('../../utils/logger');
const { createNotification } = require('../../services/notification.service');
const { messagingService } = require('../../services/messaging.service');

class FarmerProcessor {
    async process(normalizedPayload, payloadId, { sourceId } = {}) {
        logger.info(`FarmerProcessor: Processing payload ${payloadId} from ${sourceId}`);
        
        const {
            report_type,  // disease, yield, feedback, price
            disease_name,
            crop_type,
            severity,
            affected_area_ha,
            description,
            images,
            yield_kg_per_ha,
            area_ha,
            season,
            revenue_kes,
            input_cost_kes,
            feedback_text,
            satisfaction_score,
            farmer_id,
            location,
            recorded_at,
            geo_tag
        } = normalizedPayload;
        
        const actualFarmerId = farmer_id || geo_tag?.farmer_id;
        
        if (!actualFarmerId) {
            logger.warn(`FarmerProcessor: No farmer_id found in payload ${payloadId}`);
            return { success: false, error: 'farmer_id required' };
        }
        
        let result = null;
        
        // Route based on report_type
        if (report_type === 'disease' || sourceId === 'farmer_disease_report') {
            result = await this.processDiseaseReport({
                farmer_id: actualFarmerId,
                disease_name,
                crop_type,
                severity,
                affected_area_ha,
                description,
                images,
                location,
                geo_tag,
                recorded_at
            });
        } 
        else if (report_type === 'yield' || sourceId === 'farmer_yield_report') {
            result = await this.processYieldReport({
                farmer_id: actualFarmerId,
                crop_type,
                yield_kg_per_ha,
                area_ha,
                season,
                revenue_kes,
                input_cost_kes,
                recorded_at
            });
        }
        else if (report_type === 'feedback') {
            result = await this.processFeedback({
                farmer_id: actualFarmerId,
                feedback_text,
                satisfaction_score,
                recorded_at
            });
        }
        else {
            // Generic farmer data - store in farmer_data_store
            result = await this.storeGenericFarmerData(actualFarmerId, normalizedPayload, payloadId);
        }
        
        logger.info(`FarmerProcessor: Completed processing ${report_type || 'generic'} report for farmer ${actualFarmerId}`);
        
        return { success: true, ...result };
    }
    
    async processDiseaseReport(data) {
        const {
            farmer_id,
            disease_name,
            crop_type,
            severity = 'medium',
            affected_area_ha,
            description,
            images,
            location,
            geo_tag,
            recorded_at
        } = data;
        
        // Insert into community_disease_reports
        const result = await sequelize.query(`
            INSERT INTO community_disease_reports (
                reporter_id, crop_type, disease_name, severity,
                affected_area_ha, description, images,
                latitude, longitude, county, sub_county,
                created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING id
        `, {
            replacements: [
                farmer_id, crop_type, disease_name, severity,
                affected_area_ha, description, images || [],
                geo_tag?.latitude || null,
                geo_tag?.longitude || null,
                geo_tag?.county || location?.county || null,
                geo_tag?.sub_county || null,
                recorded_at || new Date()
            ]
        });
        
        const reportId = result[0][0].id;
        
        // Alert nearby farmers (within 50km radius)
        await this.alertNearbyFarmers({
            report_id: reportId,
            disease_name,
            crop_type,
            severity,
            latitude: geo_tag?.latitude,
            longitude: geo_tag?.longitude,
            county: geo_tag?.county
        });
        
        // If severity is high or critical, notify extension officers
        if (severity === 'high' || severity === 'critical') {
            await this.notifyExtensionOfficers({
                disease_name,
                crop_type,
                county: geo_tag?.county,
                severity
            });
        }
        
        return { report_id: reportId, type: 'disease_report' };
    }
    
    async alertNearbyFarmers({ report_id, disease_name, crop_type, severity, latitude, longitude, county }) {
        if (!latitude || !longitude) {
            // Fallback to county-based alert
            if (county) {
                await this.alertFarmersByCounty(county, disease_name, crop_type, severity, report_id);
            }
            return;
        }
        
        const radiusKm = severity === 'critical' ? 100 : 50;
        
        // Find farmers within radius using PostGIS or bounding box
        const farmers = await sequelize.query(`
            SELECT u.id, u.phone, u.email, u.language, fp.latitude, fp.longitude,
                   (6371 * acos(cos(radians($1)) * cos(radians(fp.latitude)) 
                    * cos(radians(fp.longitude) - radians($2)) 
                    + sin(radians($1)) * sin(radians(fp.latitude)))) as distance_km
            FROM farmer_profiles fp
            JOIN users u ON u.id = fp.user_id
            WHERE fp.latitude IS NOT NULL 
              AND fp.longitude IS NOT NULL
              AND u.is_active = true
            HAVING (6371 * acos(cos(radians($1)) * cos(radians(fp.latitude)) 
                    * cos(radians(fp.longitude) - radians($2)) 
                    + sin(radians($1)) * sin(radians(fp.latitude)))) < $3
        `, { replacements: [latitude, longitude, radiusKm], type: sequelize.QueryTypes.SELECT });
        
        let alerted = 0;
        
        for (const farmer of farmers) {
            const lang = farmer.language || 'en';
            const distance = Math.round(farmer.distance_km);
            
            const message = lang === 'sw'
                ? `⚠️ TAARIFA YA UGONJWA: ${disease_name} imeripotiwa km ${distance} kutoka shamba lako. Angalia ${crop_type} yako. Piga *384# kwa ushauri.`
                : `⚠️ DISEASE ALERT: ${disease_name} reported ${distance}km from your farm. Check your ${crop_type}. Dial *384# for advice.`;
            
            await createNotification({
                userId: farmer.id,
                type: 'disease_alert',
                title: `⚠️ Nearby Disease Alert: ${disease_name}`,
                message: message,
                data: { report_id, disease_name, crop_type, distance_km: distance, severity },
                priority: severity === 'critical' ? 'critical' : severity === 'high' ? 'high' : 'medium'
            });
            
            // Send SMS for critical alerts
            if (severity === 'critical' && farmer.phone) {
                await messagingService.sendSMS(farmer.phone, message.substring(0, 160));
            }
            
            alerted++;
        }
        
        // Update report with alert count
        await sequelize.query(`
            UPDATE community_disease_reports 
            SET nearby_farmers_alerted = $1, alert_sent = true 
            WHERE id = $2
        `, { replacements: [alerted, report_id] });
        
        logger.info(`Disease alert sent to ${alerted} farmers within ${radiusKm}km radius`);
    }
    
    async alertFarmersByCounty(county, disease_name, crop_type, severity, report_id) {
        const farmers = await sequelize.query(`
            SELECT u.id, u.phone, u.email, u.language
            FROM users u
            JOIN farmer_profiles fp ON fp.user_id = u.id
            WHERE fp.county = $1 AND u.is_active = true
        `, { replacements: [county], type: sequelize.QueryTypes.SELECT });
        
        for (const farmer of farmers) {
            const lang = farmer.language || 'en';
            const message = lang === 'sw'
                ? `⚠️ TAARIFA YA UGONJWA: ${disease_name} imeripotiwa katika kaunti ya ${county}. Angalia ${crop_type} yako.`
                : `⚠️ DISEASE ALERT: ${disease_name} reported in ${county} county. Check your ${crop_type}.`;
            
            await createNotification({
                userId: farmer.id,
                type: 'disease_alert',
                title: `⚠️ Disease Alert: ${disease_name}`,
                message: message,
                data: { report_id, disease_name, crop_type, county, severity },
                priority: severity === 'critical' ? 'critical' : 'high'
            });
        }
        
        await sequelize.query(`
            UPDATE community_disease_reports 
            SET alert_sent = true, nearby_farmers_alerted = $1 
            WHERE id = $2
        `, { replacements: [farmers.length, report_id] });
        
        logger.info(`Disease alert sent to ${farmers.length} farmers in ${county} county`);
    }
    
    async notifyExtensionOfficers({ disease_name, crop_type, county, severity }) {
        const officers = await sequelize.query(`
            SELECT u.id, u.email, u.phone, eo.county, eo.organization
            FROM extension_officers eo
            JOIN users u ON u.id = eo.user_id
            WHERE eo.county = $1 AND eo.is_active = true
        `, { replacements: [county], type: sequelize.QueryTypes.SELECT });
        
        for (const officer of officers) {
            const message = `🚨 URGENT: ${disease_name} outbreak reported on ${crop_type} in ${county}. Severity: ${severity}. Immediate investigation required.`;
            
            await createNotification({
                userId: officer.id,
                type: 'extension_alert',
                title: `🚨 Disease Outbreak Alert`,
                message: message,
                data: { disease_name, crop_type, county, severity },
                priority: 'critical'
            });
        }
        
        logger.info(`Extension officers notified in ${county}: ${officers.length} officers`);
    }
    
    async processYieldReport(data) {
        const {
            farmer_id,
            crop_type,
            yield_kg_per_ha,
            area_ha,
            season,
            revenue_kes,
            input_cost_kes,
            recorded_at
        } = data;
        
        const year = new Date().getFullYear();
        const totalYieldKg = yield_kg_per_ha && area_ha ? yield_kg_per_ha * area_ha : null;
        const profit_kes = revenue_kes && input_cost_kes ? revenue_kes - input_cost_kes : null;
        
        const result = await sequelize.query(`
            INSERT INTO crop_yield_records (
                farmer_id, crop_type, season, year, area_ha,
                yield_kg_per_ha, yield_kg, revenue_kes, input_cost_kes, profit_kes,
                ai_assisted, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, $11)
            RETURNING id
        `, {
            replacements: [
                farmer_id, crop_type, season, year, area_ha,
                yield_kg_per_ha, totalYieldKg, revenue_kes, input_cost_kes, profit_kes,
                recorded_at || new Date()
            ]
        });
        
        const recordId = result[0][0].id;
        
        // Update farmer profile total yield stats
        await sequelize.query(`
            UPDATE farmer_profiles 
            SET total_sales = total_sales + COALESCE($1, 0)
            WHERE user_id = $2
        `, { replacements: [revenue_kes || 0, farmer_id] });
        
        return { yield_record_id: recordId, type: 'yield_report' };
    }
    
    async processFeedback(data) {
        const {
            farmer_id,
            feedback_text,
            satisfaction_score,
            recorded_at
        } = data;
        
        // Store feedback in intervention_records if linked to specific intervention
        const result = await sequelize.query(`
            INSERT INTO feedback_records (
                farmer_id, feedback_text, satisfaction_score, created_at
            ) VALUES ($1, $2, $3, $4)
            RETURNING id
        `, { 
            replacements: [farmer_id, feedback_text, satisfaction_score, recorded_at || new Date()],
            type: sequelize.QueryTypes.SELECT
        });
        
        return { feedback_id: result[0]?.id, type: 'feedback' };
    }
    
    async storeGenericFarmerData(farmerId, data, payloadId) {
        await sequelize.query(`
            INSERT INTO farmer_data_store (farmer_id, payload_id, data, stored_at)
            VALUES ($1, $2, $3, NOW())
        `, { replacements: [farmerId, payloadId, data] });
        
        return { type: 'generic_data' };
    }
}

module.exports = new FarmerProcessor();