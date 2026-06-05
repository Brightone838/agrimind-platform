'use strict';
/**
 * LAYER 2: DATA INGESTION BUS - API ROUTES
 * Endpoints for data ingestion, monitoring, and administration
 */
const router = require('express').Router();
const ingestionService = require('./ingestion.service');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

// ============================================================
// DATA INGESTION ENDPOINTS
// ============================================================

// Main ingestion endpoint - accepts data from any source
router.post('/ingest/:sourceId', authenticate, async (req, res) => {
    const { sourceId } = req.params;
    const { payload, geo_tag, metadata, source_record_id } = req.body;
    
    if (!payload) {
        throw new AppError('payload is required', 400);
    }
    
    const result = await ingestionService.ingest(sourceId, payload, {
        geo_tag,
        metadata: { 
            ...metadata, 
            ingested_by: req.user?.id || 'api',
            ip_address: req.ip,
            user_agent: req.headers['user-agent']
        },
        sourceRecordId: source_record_id
    });
    
    res.status(202).json({
        success: true,
        message: 'Data accepted for ingestion',
        data: result
    });
});

// Bulk ingestion endpoint for multiple records
router.post('/ingest/:sourceId/bulk', authenticate, authorize('admin'), async (req, res) => {
    const { sourceId } = req.params;
    const { records } = req.body;
    
    if (!records || !Array.isArray(records) || records.length === 0) {
        throw new AppError('records array is required', 400);
    }
    
    const results = [];
    for (const record of records) {
        const result = await ingestionService.ingest(sourceId, record.payload, {
            geo_tag: record.geo_tag,
            metadata: { ...record.metadata, ingested_by: req.user.id, bulk: true },
            sourceRecordId: record.source_record_id
        });
        results.push(result);
    }
    
    res.status(202).json({
        success: true,
        message: `${results.length} records accepted for ingestion`,
        data: { accepted: results.length, results }
    });
});

// ============================================================
// QUERY 1: Fetch Latest Ingested Records
// ============================================================
router.get('/ingestion/latest', authenticate, authorize('admin'), async (req, res) => {
    const { limit = 50 } = req.query;
    const records = await ingestionService.getLatestIngested(parseInt(limit));
    res.json({ success: true, data: records });
});

// ============================================================
// QUERY 3: Row Counts by Table
// ============================================================
router.get('/ingestion/row-counts', authenticate, authorize('admin'), async (req, res) => {
    const counts = await ingestionService.getRowCountsByTable();
    res.json({ success: true, data: counts });
});

// ============================================================
// QUERY 4: Row Counts for Key Tables
// ============================================================
router.get('/ingestion/row-counts/key', authenticate, authorize('admin'), async (req, res) => {
    const counts = await ingestionService.getRowCountsByTable();
    const keyTables = ['raw_payload', 'weather_readings', 'sensor_readings_processed', 
                       'market_prices_processed', 'detections', 'users', 'farmer_profiles'];
    const filtered = counts.filter(c => keyTables.includes(c.table));
    res.json({ success: true, data: filtered });
});

// ============================================================
// QUERY 5: Fetch All Weather Readings
// ============================================================
router.get('/ingestion/weather', authenticate, async (req, res) => {
    const { county, days = 7, limit = 100 } = req.query;
    
    let query = `
        SELECT * FROM weather_readings 
        WHERE recorded_at > NOW() - INTERVAL '${days} days'
    `;
    const params = [];
    
    if (county) {
        query += ` AND county = $${params.length + 1}`;
        params.push(county);
    }
    
    query += ` ORDER BY recorded_at DESC LIMIT $${params.length + 1}`;
    params.push(parseInt(limit));
    
    const readings = await sequelize.query(query, { 
        replacements: params, 
        type: sequelize.QueryTypes.SELECT 
    });
    
    res.json({ success: true, data: readings });
});

// ============================================================
// QUERY 6: Insert Weather Reading (Manual)
// ============================================================
router.post('/ingestion/weather/manual', authenticate, authorize('farmer', 'admin'), async (req, res) => {
    const { temperature_c, humidity_pct, wind_speed_kmh, rainfall_mm, description, county, city } = req.body;
    
    const payload = { temp_c: temperature_c, humidity_pct, wind_speed_kmh, rainfall_mm, description, county, city };
    
    const result = await ingestionService.ingest('weather_manual', payload, {
        geo_tag: { county, city },
        metadata: { farmer_id: req.user.id, source: 'manual_entry' }
    });
    
    res.status(202).json({ success: true, data: result });
});

// ============================================================
// QUERY 7: High-Risk Farm View
// ============================================================
router.get('/ingestion/high-risk-farms', authenticate, authorize('admin', 'extension_worker'), async (req, res) => {
    const farms = await ingestionService.getHighRiskFarms();
    res.json({ success: true, data: farms });
});

// ============================================================
// QUERY 8: Latest Weather by County
// ============================================================
router.get('/ingestion/weather-by-county', authenticate, async (req, res) => {
    const weather = await ingestionService.getLatestWeatherByCounty();
    res.json({ success: true, data: weather });
});

// ============================================================
// QUERY 13: Retrieve All Data Sources
// ============================================================
router.get('/ingestion/data-sources', authenticate, authorize('admin'), async (req, res) => {
    const sources = await sequelize.query(
        `SELECT * FROM data_sources ORDER BY priority, source_name`,
        { type: sequelize.QueryTypes.SELECT }
    );
    res.json({ success: true, data: sources });
});

// ============================================================
// QUERY 14: Insert Data Sources Seed Records
// ============================================================
router.post('/ingestion/data-sources/seed', authenticate, authorize('admin'), async (req, res) => {
    // This seeds the data_sources table (run once)
    const sources = [
        { source_name: 'weather_openweather', source_type: 'api', description: 'OpenWeatherMap API', ingestion_frequency_minutes: 30, priority: 1 },
        { source_name: 'weather_manual', source_type: 'manual', description: 'Manual weather entry', ingestion_frequency_minutes: 0, priority: 8 },
        { source_name: 'iot_soil_moisture', source_type: 'sensor', description: 'Soil moisture sensors', ingestion_frequency_minutes: 15, priority: 2 },
        { source_name: 'iot_soil_ph', source_type: 'sensor', description: 'Soil pH sensors', ingestion_frequency_minutes: 60, priority: 2 },
        { source_name: 'iot_npk', source_type: 'sensor', description: 'NPK nutrient sensors', ingestion_frequency_minutes: 60, priority: 2 },
        { source_name: 'market_nairobi', source_type: 'api', description: 'Nairobi market prices', ingestion_frequency_minutes: 60, priority: 3 },
        { source_name: 'farmer_disease_report', source_type: 'manual', description: 'Farmer disease reports', ingestion_frequency_minutes: 0, priority: 4 },
        { source_name: 'farmer_yield_report', source_type: 'manual', description: 'Farmer yield reports', ingestion_frequency_minutes: 0, priority: 5 },
        { source_name: 'satellite_sentinel', source_type: 'api', description: 'Sentinel-2 satellite imagery', ingestion_frequency_minutes: 4320, priority: 4 }
    ];
    
    for (const source of sources) {
        await sequelize.query(`
            INSERT INTO data_sources (source_name, source_type, description, ingestion_frequency_minutes, priority, is_active)
            VALUES ($1, $2, $3, $4, $5, true)
            ON CONFLICT (source_name) DO UPDATE SET
                description = EXCLUDED.description,
                updated_at = NOW()
        `, { replacements: [source.source_name, source.source_type, source.description, source.ingestion_frequency_minutes, source.priority] });
    }
    
    res.json({ success: true, message: 'Data sources seeded successfully' });
});

// ============================================================
// QUERY 15: Agri Data Pipeline & Farm Integration Dashboard
// ============================================================
router.get('/ingestion/pipeline-dashboard', authenticate, authorize('admin'), async (req, res) => {
    const dashboard = await ingestionService.getPipelineDashboard();
    res.json({ success: true, data: dashboard });
});

// ============================================================
// INGESTION STATISTICS & MONITORING
// ============================================================

router.get('/ingestion/stats', authenticate, authorize('admin'), async (req, res) => {
    const { hours = 24 } = req.query;
    const stats = await ingestionService.getIngestionStats(parseInt(hours));
    res.json({ success: true, data: stats });
});

router.get('/ingestion/pipeline-status', authenticate, authorize('admin'), async (req, res) => {
    const status = await ingestionService.getPipelineStatus();
    res.json({ success: true, data: status });
});

router.post('/ingestion/:payloadId/retry', authenticate, authorize('admin'), async (req, res) => {
    const result = await ingestionService.retryFailed(req.params.payloadId);
    res.json({ success: true, data: result });
});

// Get raw payload by ID for debugging
router.get('/ingestion/payload/:payloadId', authenticate, authorize('admin'), async (req, res) => {
    const payload = await ingestionService.getRawPayload(req.params.payloadId);
    if (!payload) throw new AppError('Payload not found', 404);
    res.json({ success: true, data: payload });
});

module.exports = router;