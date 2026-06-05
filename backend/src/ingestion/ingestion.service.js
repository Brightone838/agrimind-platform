'use strict';
/**
 * LAYER 2: DATA INGESTION BUS - MAIN ENGINE
 * Central ingestion service that processes all incoming data
 * Handles: Collect → Validate → Clean → Normalize → Geo-tag → Route → Store
 */
const { v4: uuidv4 } = require('uuid');
const { sequelize } = require('../config/database');
const { get, set, del } = require('../config/redis');
const logger = require('../utils/logger');
const { AppError } = require('../middleware/errorHandler');

// Processor imports
const weatherProcessor = require('./processors/weather.processor');
const sensorProcessor = require('./processors/sensor.processor');
const marketProcessor = require('./processors/market.processor');
const farmerProcessor = require('./processors/farmer.processor');
const satelliteProcessor = require('./processors/satellite.processor');

class IngestionService {
    constructor() {
        this.sourceProcessors = {
            // Weather sources
            'weather_openweather': weatherProcessor,
            'weather_manual': weatherProcessor,
            // IoT Sensor sources
            'iot_soil_moisture': sensorProcessor,
            'iot_soil_ph': sensorProcessor,
            'iot_npk': sensorProcessor,
            'iot_weather_station': sensorProcessor,
            // Market sources
            'market_nairobi': marketProcessor,
            'market_kisumu': marketProcessor,
            'market_mombasa': marketProcessor,
            'market_manual': marketProcessor,
            // Farmer report sources
            'farmer_disease_report': farmerProcessor,
            'farmer_yield_report': farmerProcessor,
            // Satellite sources
            'satellite_sentinel': satelliteProcessor,
            'drone_survey': satelliteProcessor,
            // Government sources
            'government_kalro': null, // TODO: implement
            'government_moa': null
        };
        
        // County coordinates lookup (Kenya counties)
        this.countyCoords = {
            'Nakuru': { lat: -0.3031, lng: 36.0800 },
            'Kisumu': { lat: -0.0917, lng: 34.7680 },
            'Nairobi': { lat: -1.2921, lng: 36.8219 },
            'Kiambu': { lat: -1.1711, lng: 36.8300 },
            'Machakos': { lat: -1.5177, lng: 37.2634 },
            'Uasin Gishu': { lat: 0.5143, lng: 35.2698 },
            'Trans Nzoia': { lat: 1.0130, lng: 34.9900 },
            'Bungoma': { lat: 0.5695, lng: 34.5583 },
            'Kakamega': { lat: 0.2827, lng: 34.7519 },
            'Vihiga': { lat: 0.0760, lng: 34.7400 },
            'Siaya': { lat: -0.0617, lng: 34.2880 },
            'Homa Bay': { lat: -0.5274, lng: 34.4570 },
            'Migori': { lat: -1.0682, lng: 34.4730 },
            'Kisii': { lat: -0.6773, lng: 34.7660 },
            'Nyamira': { lat: -0.5635, lng: 34.9350 },
            'Kericho': { lat: -0.3677, lng: 35.2830 },
            'Bomet': { lat: -0.7800, lng: 35.3400 },
            'Narok': { lat: -1.0908, lng: 35.8710 },
            'Kajiado': { lat: -1.8515, lng: 36.7890 },
            'Makueni': { lat: -1.8037, lng: 37.6260 },
            'Kitui': { lat: -1.3667, lng: 38.0167 },
            'Meru': { lat: 0.0500, lng: 37.6500 },
            'Tharaka Nithi': { lat: -0.3031, lng: 37.9667 },
            'Embu': { lat: -0.5312, lng: 37.4480 },
            'Kirinyaga': { lat: -0.4919, lng: 37.2830 },
            'Murang\'a': { lat: -0.7217, lng: 37.1528 },
            'Nyeri': { lat: -0.4167, lng: 36.9500 },
            'Laikipia': { lat: 0.0724, lng: 36.7129 },
            'Samburu': { lat: 1.0720, lng: 36.6570 },
            'Isiolo': { lat: 0.3546, lng: 37.5820 },
            'Marsabit': { lat: 2.3340, lng: 37.9900 },
            'Turkana': { lat: 3.3177, lng: 35.6110 },
            'West Pokot': { lat: 1.4500, lng: 35.2500 },
            'Elgeyo Marakwet': { lat: 0.7500, lng: 35.5000 },
            'Nandi': { lat: 0.1000, lng: 35.0833 },
            'Baringo': { lat: 0.6500, lng: 36.0000 }
        };
    }

    // ──────────────────────────────────────────────────────────
    // MAIN INGESTION ENTRY POINT
    // ──────────────────────────────────────────────────────────
    async ingest(sourceId, payload, options = {}) {
        const startTime = Date.now();
        const { geo_tag = null, metadata = {}, sourceRecordId = null } = options;
        
        logger.info(`Ingestion started: source=${sourceId}, record_id=${sourceRecordId}`);
        
        // Validate source exists and is active
        const source = await this.getSourceConfig(sourceId);
        if (!source) {
            throw new AppError(`Unknown data source: ${sourceId}`, 400);
        }
        if (!source.is_active) {
            throw new AppError(`Data source ${sourceId} is currently inactive`, 503);
        }
        
        // Check for duplicate within last 24 hours
        const isDuplicate = await this.checkDuplicate(payload, sourceId);
        if (isDuplicate) {
            logger.info(`Duplicate payload rejected: source=${sourceId}`);
            await this.logIngestion(sourceId, null, 'duplicate', 'Duplicate payload within 24 hours');
            return { success: false, duplicate: true, message: 'Duplicate payload rejected' };
        }
        
        // Create raw payload record
        const payloadId = uuidv4();
        await this.createRawPayload({
            id: payloadId,
            source_id: sourceId,
            source_record_id: sourceRecordId,
            raw_payload: payload,
            geo_tag,
            metadata: { ...metadata, ingested_by: options.ingested_by || 'api' },
            status: 'pending',
            pipeline_step: 'collect'
        });
        
        // Process asynchronously
        setImmediate(() => this.processAsync(payloadId, sourceId, startTime));
        
        return { 
            success: true, 
            payload_id: payloadId, 
            status: 'pending',
            message: 'Data accepted for processing'
        };
    }
    
    // ──────────────────────────────────────────────────────────
    // ASYNC PROCESSING PIPELINE
    // ──────────────────────────────────────────────────────────
    async processAsync(payloadId, sourceId, startTime) {
        try {
            logger.info(`Processing payload: ${payloadId} from ${sourceId}`);
            
            // Step 1: VALIDATE
            await this.updatePayloadStatus(payloadId, 'validating', 'validate');
            const validation = await this.validatePayload(payloadId, sourceId);
            if (!validation.isValid) {
                await this.markFailed(payloadId, validation.errors);
                return;
            }
            
            // Step 2: CLEAN
            await this.updatePayloadStatus(payloadId, 'processing', 'clean');
            const cleaned = await this.cleanPayload(payloadId);
            
            // Step 3: NORMALIZE
            await this.updatePayloadStatus(payloadId, 'processing', 'normalize');
            const normalized = await this.normalizePayload(payloadId, cleaned);
            
            // Step 4: GEO-TAG
            await this.updatePayloadStatus(payloadId, 'processing', 'geo_tag');
            const geoTagged = await this.geoTagPayload(payloadId, normalized);
            
            // Step 5: ROUTE to specific processor
            await this.updatePayloadStatus(payloadId, 'processing', 'route');
            const processor = this.sourceProcessors[sourceId];
            
            if (processor && typeof processor.process === 'function') {
                await processor.process(geoTagged, payloadId, { sourceId });
            } else {
                logger.warn(`No processor found for source: ${sourceId}`);
                await this.storeGenericPayload(payloadId, geoTagged);
            }
            
            // Step 6: COMPLETE
            const processingTime = Date.now() - startTime;
            await this.completePayload(payloadId, processingTime);
            
            // Update source statistics
            await this.updateSourceStats(sourceId, true);
            
            logger.info(`Payload processed successfully: ${payloadId} in ${processingTime}ms`);
            
        } catch (error) {
            logger.error(`Processing failed for ${payloadId}:`, error.message);
            await this.markFailed(payloadId, [{ step: 'processing', error: error.message, stack: error.stack }]);
            await this.updateSourceStats(sourceId, false);
        }
    }
    
    // ──────────────────────────────────────────────────────────
    // STEP 1: VALIDATION PIPELINE
    // ──────────────────────────────────────────────────────────
    async validatePayload(payloadId, sourceId) {
        const payload = await this.getRawPayload(payloadId);
        const errors = [];
        
        // Determine source type for rules
        const sourceType = sourceId.split('_')[0];
        
        // Get quality rules for this source type
        const rules = await this.getQualityRules(sourceType);
        
        for (const rule of rules) {
            const value = this.getValueByPath(payload.raw_payload, rule.field_path);
            
            switch (rule.rule_type) {
                case 'required':
                    if (value === undefined || value === null || value === '') {
                        errors.push({ 
                            field: rule.field_path, 
                            message: rule.error_message,
                            value: value
                        });
                    }
                    break;
                    
                case 'range':
                    const { min, max } = rule.rule_value;
                    if (value !== undefined && value !== null && (value < min || value > max)) {
                        errors.push({ 
                            field: rule.field_path, 
                            message: rule.error_message, 
                            value: value,
                            expected_range: `${min}-${max}`
                        });
                    }
                    break;
                    
                case 'pattern':
                    const regex = new RegExp(rule.rule_value.pattern, 'i');
                    if (value && typeof value === 'string' && !regex.test(value)) {
                        errors.push({ 
                            field: rule.field_path, 
                            message: rule.error_message,
                            value: value,
                            expected_pattern: rule.rule_value.pattern
                        });
                    }
                    break;
                    
                case 'enum':
                    const allowedValues = rule.rule_value.values || [];
                    if (value && !allowedValues.includes(value)) {
                        errors.push({
                            field: rule.field_path,
                            message: rule.error_message,
                            value: value,
                            allowed_values: allowedValues
                        });
                    }
                    break;
            }
        }
        
        if (errors.length > 0) {
            await this.recordValidationErrors(payloadId, errors);
            return { isValid: false, errors };
        }
        
        return { isValid: true };
    }
    
    // ──────────────────────────────────────────────────────────
    // STEP 2: CLEANING PIPELINE
    // ──────────────────────────────────────────────────────────
    async cleanPayload(payloadId) {
        const payload = await this.getRawPayload(payloadId);
        let cleaned = JSON.parse(JSON.stringify(payload.raw_payload));
        
        // Remove null/undefined values
        const removeNulls = (obj) => {
            if (obj === null || obj === undefined) return null;
            if (typeof obj !== 'object') return obj;
            if (Array.isArray(obj)) {
                return obj.map(removeNulls).filter(v => v !== null);
            }
            const result = {};
            for (const [key, value] of Object.entries(obj)) {
                const cleanedValue = removeNulls(value);
                if (cleanedValue !== null && cleanedValue !== undefined) {
                    result[key] = cleanedValue;
                }
            }
            return result;
        };
        cleaned = removeNulls(cleaned);
        
        // Trim all string values
        const trimStrings = (obj) => {
            if (obj === null || obj === undefined) return obj;
            if (typeof obj === 'string') return obj.trim();
            if (Array.isArray(obj)) return obj.map(trimStrings);
            if (typeof obj === 'object') {
                const result = {};
                for (const [key, value] of Object.entries(obj)) {
                    result[key] = trimStrings(value);
                }
                return result;
            }
            return obj;
        };
        cleaned = trimStrings(cleaned);
        
        // Remove HTML tags from text fields
        const stripHtml = (obj) => {
            if (obj === null || obj === undefined) return obj;
            if (typeof obj === 'string') {
                return obj.replace(/<[^>]*>/g, '');
            }
            if (Array.isArray(obj)) return obj.map(stripHtml);
            if (typeof obj === 'object') {
                const result = {};
                for (const [key, value] of Object.entries(obj)) {
                    result[key] = stripHtml(value);
                }
                return result;
            }
            return obj;
        };
        cleaned = stripHtml(cleaned);
        
        // Remove special characters from field names (keep alphanumeric and underscore)
        const sanitizeKeys = (obj) => {
            if (!obj || typeof obj !== 'object') return obj;
            if (Array.isArray(obj)) return obj.map(sanitizeKeys);
            
            const result = {};
            for (const [key, value] of Object.entries(obj)) {
                const newKey = key.replace(/[^a-zA-Z0-9_]/g, '_');
                result[newKey] = sanitizeKeys(value);
            }
            return result;
        };
        cleaned = sanitizeKeys(cleaned);
        
        await this.updateRawPayload(payloadId, { cleaned_payload: cleaned });
        return cleaned;
    }
    
    // ──────────────────────────────────────────────────────────
    // STEP 3: NORMALIZATION PIPELINE
    // ──────────────────────────────────────────────────────────
    async normalizePayload(payloadId, cleaned) {
        const normalized = JSON.parse(JSON.stringify(cleaned));
        
        // Unit conversions
        // Temperature: Fahrenheit to Celsius
        if (normalized.temp_f !== undefined) {
            normalized.temp_c = (normalized.temp_f - 32) * 5/9;
            delete normalized.temp_f;
        }
        
        // Rainfall: inches to mm
        if (normalized.rain_inches !== undefined) {
            normalized.rainfall_mm = normalized.rain_inches * 25.4;
            delete normalized.rain_inches;
        }
        
        // Wind speed: mph to km/h
        if (normalized.wind_mph !== undefined) {
            normalized.wind_speed_kmh = normalized.wind_mph * 1.60934;
            delete normalized.wind_mph;
        }
        
        // Standardize field names (map variations to standard schema)
        const fieldMapping = {
            'soil_humidity': 'soil_moisture_pct',
            'air_humidity': 'humidity_pct',
            'air_temperature': 'temperature_c',
            'precipitation': 'rainfall_mm',
            'wind_speed': 'wind_speed_kmh',
            'crop': 'crop_type',
            'crop_variety': 'variety',
            'disease': 'disease_name',
            'treatment': 'treatment_recommended',
            'yield': 'yield_kg_per_ha',
            'revenue': 'revenue_kes',
            'cost': 'input_cost_kes'
        };
        
        for (const [oldKey, newKey] of Object.entries(fieldMapping)) {
            if (normalized[oldKey] !== undefined) {
                normalized[newKey] = normalized[oldKey];
                delete normalized[oldKey];
            }
        }
        
        // Standardize units in values
        if (normalized.soil_moisture_pct !== undefined) {
            // Ensure it's a percentage (0-100)
            normalized.soil_moisture_pct = Math.min(100, Math.max(0, parseFloat(normalized.soil_moisture_pct)));
        }
        
        if (normalized.humidity_pct !== undefined) {
            normalized.humidity_pct = Math.min(100, Math.max(0, parseFloat(normalized.humidity_pct)));
        }
        
        if (normalized.price_kes_per_unit !== undefined) {
            normalized.price_kes_per_unit = Math.abs(parseFloat(normalized.price_kes_per_unit));
        }
        
        // Ensure timestamps are in ISO format
        if (normalized.timestamp) {
            normalized.recorded_at = new Date(normalized.timestamp).toISOString();
            delete normalized.timestamp;
        } else if (normalized.date) {
            normalized.recorded_at = new Date(normalized.date).toISOString();
            delete normalized.date;
        } else if (!normalized.recorded_at) {
            normalized.recorded_at = new Date().toISOString();
        }
        
        await this.updateRawPayload(payloadId, { normalized_payload: normalized });
        return normalized;
    }
    
    // ──────────────────────────────────────────────────────────
    // STEP 4: GEO-TAGGING PIPELINE
    // ──────────────────────────────────────────────────────────
    async geoTagPayload(payloadId, normalized) {
        const payload = await this.getRawPayload(payloadId);
        let geo_tag = payload.geo_tag || {};
        
        // Extract coordinates from normalized payload
        let lat = normalized.latitude || normalized.lat;
        let lng = normalized.longitude || normalized.lng || normalized.lon;
        
        // If coordinates found, use them
        if (lat && lng) {
            geo_tag = {
                ...geo_tag,
                latitude: parseFloat(lat),
                longitude: parseFloat(lng)
            };
            delete normalized.latitude;
            delete normalized.lat;
            delete normalized.longitude;
            delete normalized.lng;
            delete normalized.lon;
        }
        
        // If county name provided, look up coordinates
        const county = normalized.county || normalized.county_name;
        if (county && !geo_tag.latitude) {
            const coords = this.countyCoords[county];
            if (coords) {
                geo_tag = {
                    ...geo_tag,
                    latitude: coords.lat,
                    longitude: coords.lng,
                    county: county,
                    source: 'county_lookup'
                };
            }
        }
        
        // If city provided, try to get coordinates (simplified - use API in production)
        const city = normalized.city || normalized.town;
        if (city && !geo_tag.latitude) {
            // For production, call geocoding API here
            geo_tag = {
                ...geo_tag,
                city: city,
                county_estimated: this.estimateCountyFromCity(city),
                source: 'city_estimate'
            };
        }
        
        // If farmer_id in metadata, get farm location
        const farmerId = payload.metadata?.farmer_id || normalized.farmer_id;
        if (farmerId && !geo_tag.latitude) {
            const farmLocation = await this.getFarmLocation(farmerId);
            if (farmLocation) {
                geo_tag = {
                    ...geo_tag,
                    latitude: farmLocation.latitude,
                    longitude: farmLocation.longitude,
                    farmer_id: farmerId,
                    source: 'farmer_profile'
                };
            }
        }
        
        // Add accuracy estimate
        if (geo_tag.latitude) {
            geo_tag.accuracy_m = geo_tag.source === 'county_lookup' ? 5000 : 
                                 geo_tag.source === 'city_estimate' ? 1000 : 100;
        }
        
        await this.updateRawPayload(payloadId, { geo_tag });
        
        return { ...normalized, geo_tag };
    }
    
    // ──────────────────────────────────────────────────────────
    // HELPER: Estimate county from city name
    // ──────────────────────────────────────────────────────────
    estimateCountyFromCity(city) {
        const cityCountyMap = {
            'Nakuru': 'Nakuru', 'Naivasha': 'Nakuru', 'Gilgil': 'Nakuru',
            'Kisumu': 'Kisumu', 'Ahero': 'Kisumu', 'Muhoroni': 'Kisumu',
            'Nairobi': 'Nairobi', 'Ngong': 'Kajiado', 'Karen': 'Nairobi',
            'Eldoret': 'Uasin Gishu', 'Kapsabet': 'Nandi', 'Iten': 'Elgeyo Marakwet',
            'Kitale': 'Trans Nzoia', 'Bungoma': 'Bungoma', 'Kakamega': 'Kakamega',
            'Meru': 'Meru', 'Embu': 'Embu', 'Nyeri': 'Nyeri',
            'Thika': 'Kiambu', 'Limuru': 'Kiambu', 'Ruaka': 'Kiambu',
            'Machakos': 'Machakos', 'Kitui': 'Kitui', 'Mwingi': 'Kitui',
            'Mombasa': 'Mombasa', 'Kilifi': 'Kilifi', 'Malindi': 'Kilifi'
        };
        return cityCountyMap[city] || null;
    }
    
    // ──────────────────────────────────────────────────────────
    // HELPER: Get farm location from farmer ID
    // ──────────────────────────────────────────────────────────
    async getFarmLocation(farmerId) {
        const result = await sequelize.query(
            `SELECT latitude, longitude, county, farm_location 
             FROM farmer_profiles 
             WHERE user_id = $1 AND latitude IS NOT NULL`,
            { replacements: [farmerId], type: sequelize.QueryTypes.SELECT }
        );
        return result[0] || null;
    }
    
    // ──────────────────────────────────────────────────────────
    // STORE GENERIC PAYLOAD (when no specific processor)
    // ──────────────────────────────────────────────────────────
    async storeGenericPayload(payloadId, normalized) {
        await sequelize.query(
            `INSERT INTO generic_data_store (payload_id, data, stored_at)
             VALUES ($1, $2, NOW())`,
            { replacements: [payloadId, normalized] }
        );
    }
    
    // ──────────────────────────────────────────────────────────
    // DATABASE OPERATIONS
    // ──────────────────────────────────────────────────────────
    async createRawPayload(data) {
        const query = `
            INSERT INTO raw_payload (id, source_id, source_record_id, raw_payload, geo_tag, metadata, status, pipeline_step)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `;
        await sequelize.query(query, {
            replacements: [
                data.id, data.source_id, data.source_record_id, 
                data.raw_payload, data.geo_tag, data.metadata, 
                data.status, data.pipeline_step
            ]
        });
    }
    
    async updatePayloadStatus(payloadId, status, step) {
        await sequelize.query(
            `UPDATE raw_payload SET status = $1, pipeline_step = $2, updated_at = NOW() WHERE id = $3`,
            { replacements: [status, step, payloadId] }
        );
    }
    
    async updateRawPayload(payloadId, updates) {
        const fields = Object.keys(updates).map((k, i) => `${k} = $${i + 2}`).join(', ');
        const values = Object.values(updates);
        await sequelize.query(
            `UPDATE raw_payload SET ${fields} WHERE id = $1`,
            { replacements: [payloadId, ...values] }
        );
    }
    
    async getRawPayload(payloadId) {
        const result = await sequelize.query(
            `SELECT * FROM raw_payload WHERE id = $1`,
            { replacements: [payloadId], type: sequelize.QueryTypes.SELECT }
        );
        return result[0];
    }
    
    async recordValidationErrors(payloadId, errors) {
        await sequelize.query(
            `UPDATE raw_payload SET validation_errors = $1 WHERE id = $2`,
            { replacements: [errors, payloadId] }
        );
    }
    
    async markFailed(payloadId, errors) {
        const errorMsg = errors[0]?.message || 'Validation failed';
        await sequelize.query(
            `UPDATE raw_payload SET status = 'failed', validation_errors = $1, pipeline_step_error_msg = $2, updated_at = NOW() WHERE id = $3`,
            { replacements: [errors, errorMsg, payloadId] }
        );
        await this.logIngestion(null, payloadId, 'failed', errorMsg);
    }
    
    async completePayload(payloadId, processingTimeMs) {
        await sequelize.query(
            `UPDATE raw_payload SET status = 'completed', processed_at = NOW(), processing_time_ms = $1 WHERE id = $2`,
            { replacements: [processingTimeMs, payloadId] }
        );
        await this.logIngestion(null, payloadId, 'completed', `Processed in ${processingTimeMs}ms`);
    }
    
    async getSourceConfig(sourceId) {
        const result = await sequelize.query(
            `SELECT * FROM data_sources WHERE source_name = $1`,
            { replacements: [sourceId], type: sequelize.QueryTypes.SELECT }
        );
        return result[0] || null;
    }
    
    async getQualityRules(sourceType) {
        const result = await sequelize.query(
            `SELECT * FROM data_quality_rules WHERE source_type = $1 AND is_active = true ORDER BY priority`,
            { replacements: [sourceType], type: sequelize.QueryTypes.SELECT }
        );
        return result;
    }
    
    async logIngestion(sourceId, payloadId, eventType, message) {
        await sequelize.query(
            `INSERT INTO ingestion_logs (source_id, payload_id, event_type, message, created_at) 
             VALUES ($1, $2, $3, $4, NOW())`,
            { replacements: [sourceId, payloadId, eventType, message] }
        );
    }
    
    async checkDuplicate(payload, sourceId) {
        // Simplified duplicate check - in production, use payload_hash
        const result = await sequelize.query(
            `SELECT id FROM raw_payload 
             WHERE source_id = $1 
             AND received_at > NOW() - INTERVAL '24 hours' 
             AND status != 'failed' 
             LIMIT 1`,
            { replacements: [sourceId], type: sequelize.QueryTypes.SELECT }
        );
        return result.length > 0;
    }
    
    async updateSourceStats(sourceId, success) {
        const field = success ? 'total_ingested' : 'total_failed';
        const timeField = success ? 'last_success_at' : 'last_error_at';
        await sequelize.query(
            `UPDATE data_sources 
             SET ${field} = ${field} + 1, 
                 ${timeField} = NOW(), 
                 last_ingestion_at = NOW(),
                 updated_at = NOW()
             WHERE source_name = $1`,
            { replacements: [sourceId] }
        );
    }
    
    // ──────────────────────────────────────────────────────────
    // UTILITY: Get value from nested object by dot notation path
    // ──────────────────────────────────────────────────────────
    getValueByPath(obj, path) {
        if (!obj || !path) return undefined;
        return path.split('.').reduce((o, p) => o?.[p], obj);
    }
    
    // ──────────────────────────────────────────────────────────
    // STATISTICS & MONITORING (Your leader's queries)
    // ──────────────────────────────────────────────────────────
    async getIngestionStats(periodHours = 24) {
        const stats = await sequelize.query(`
            SELECT 
                source_id,
                COUNT(*) as total_records,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                ROUND(AVG(CASE WHEN processing_time_ms IS NOT NULL THEN processing_time_ms ELSE 0 END), 2) as avg_processing_ms,
                MIN(received_at) as earliest,
                MAX(received_at) as latest
            FROM raw_payload
            WHERE received_at > NOW() - INTERVAL '${periodHours} hours'
            GROUP BY source_id
            ORDER BY total_records DESC
        `, { type: sequelize.QueryTypes.SELECT });
        
        return stats;
    }
    
    async getPipelineStatus() {
        const status = await sequelize.query(`
            SELECT pipeline_step, status, COUNT(*) as count
            FROM raw_payload
            WHERE received_at > NOW() - INTERVAL '1 hour'
            GROUP BY pipeline_step, status
            ORDER BY pipeline_step
        `, { type: sequelize.QueryTypes.SELECT });
        
        return status;
    }
    
    async getRowCountsByTable() {
        const tables = ['raw_payload', 'weather_readings', 'sensor_readings_processed', 
                        'market_prices_processed', 'detections', 'soil_readings', 'users', 'farmer_profiles'];
        
        const results = [];
        for (const table of tables) {
            const result = await sequelize.query(
                `SELECT COUNT(*) as count FROM ${table}`,
                { type: sequelize.QueryTypes.SELECT }
            );
            results.push({ table, count: parseInt(result[0].count) });
        }
        return results;
    }
    
    async getHighRiskFarms() {
        const farms = await sequelize.query(
            `SELECT * FROM high_risk_farms ORDER BY risk_confidence DESC LIMIT 50`,
            { type: sequelize.QueryTypes.SELECT }
        );
        return farms;
    }
    
    async retryFailed(payloadId) {
        const payload = await this.getRawPayload(payloadId);
        if (!payload || payload.status !== 'failed') {
            throw new AppError('Payload not found or not failed', 404);
        }
        
        if (payload.retry_count >= payload.max_retries) {
            throw new AppError(`Max retries (${payload.max_retries}) exceeded`, 400);
        }
        
        await sequelize.query(
            `UPDATE raw_payload 
             SET status = 'pending', 
                 pipeline_step = 'collect', 
                 retry_count = retry_count + 1,
                 validation_errors = NULL,
                 pipeline_step_error_msg = NULL,
                 updated_at = NOW()
             WHERE id = $1`,
            { replacements: [payloadId] }
        );
        
        // Reprocess asynchronously
        setImmediate(() => this.processAsync(payloadId, payload.source_id, Date.now()));
        
        return { success: true, payload_id: payloadId, retry_count: payload.retry_count + 1 };
    }
    
    async getLatestIngested(limit = 50) {
        const payloads = await sequelize.query(
            `SELECT id, source_id, status, pipeline_step, received_at, metadata, geo_tag
             FROM raw_payload 
             ORDER BY received_at DESC 
             LIMIT $1`,
            { replacements: [limit], type: sequelize.QueryTypes.SELECT }
        );
        return payloads;
    }
    
    async getLatestWeatherByCounty() {
        const weather = await sequelize.query(
            `SELECT * FROM latest_weather_by_county ORDER BY county`,
            { type: sequelize.QueryTypes.SELECT }
        );
        return weather;
    }
    
    async getPipelineDashboard() {
        const dashboard = await sequelize.query(
            `SELECT * FROM agri_pipeline_dashboard ORDER BY total_records_24h DESC`,
            { type: sequelize.QueryTypes.SELECT }
        );
        return dashboard;
    }
}

module.exports = new IngestionService();