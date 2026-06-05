'use strict';
/**
 * Intelligence Controller
 * Exposes AgriMind Core + Decision Engine via REST API
 */
const agrimindCore   = require('../services/agrimindCore');
const decisionEngine = require('../services/decisionEngine');
const dataLake       = require('../services/dataLake.service');
const { AppError }   = require('../middleware/errorHandler');
const { get, set }   = require('../config/redis');
const { sequelize }  = require('../config/database');
const logger         = require('../utils/logger');

// ── Run full intelligence analysis ────────────────────────
exports.runIntelligence = async (req, res) => {
  const farmerId = req.user.id;
  const { crop_type, latitude, longitude, city, force_refresh = false } = req.body;

  const { FarmerProfile } = require('../models');
  const profile = await FarmerProfile.findOne({ where: { user_id: farmerId } });

  const { SensorReading } = require('../models/iot.models');
  const latestReading = await SensorReading.findOne({
    where: { farmer_id: farmerId },
    order: [['recorded_at', 'DESC']],
  }).catch(() => null);

  const report = await agrimindCore.runFullIntelligence({
    farmerId,
    farmerProfile:  profile?.toJSON() || {},
    sensorData:     latestReading?.toJSON() || {},
    cropType:       crop_type,
    latitude:       latitude   || profile?.latitude,
    longitude:      longitude  || profile?.longitude,
    city:           city       || profile?.farm_location?.split(',')[0] || 'Nakuru',
    requestedBy:    'manual',
    forceRefresh:   force_refresh,
  });

  res.json({ success: true, data: report });
};

// ── Get decisions only ────────────────────────────────────
exports.getDecisions = async (req, res) => {
  const farmerId = req.user.id;
  const { crop_type } = req.query;

  const { FarmerProfile } = require('../models');
  const { SensorReading } = require('../models/iot.models');

  const [profile, reading] = await Promise.all([
    FarmerProfile.findOne({ where: { user_id: farmerId } }),
    SensorReading.findOne({ where: { farmer_id: farmerId }, order: [['recorded_at','DESC']] }),
  ]);

  const coreReport = await agrimindCore.runFullIntelligence({
    farmerId, farmerProfile: profile?.toJSON() || {},
    sensorData: reading?.toJSON() || {},
    cropType: crop_type,
    city: profile?.farm_location?.split(',')[0] || 'Nakuru',
  });

  const decisions = await decisionEngine.makeDecisions({
    farmerId, coreReport, farmerProfile: profile?.toJSON() || {},
    sensorData: reading?.toJSON() || {},
  });

  res.json({ success: true, data: decisions });
};

// ── Execute a specific decision ───────────────────────────
exports.executeDecision = async (req, res) => {
  const { decision_id, decision_type, additional_data = {} } = req.body;
  const { FarmerProfile } = require('../models');
  const profile  = await FarmerProfile.findOne({ where: { user_id: req.user.id } });
  const result   = await decisionEngine.executeDecision(
    decision_id, req.user.id, decision_type,
    { ...additional_data, ...profile?.toJSON() }
  );
  res.json({ success: true, data: result });
};

// ── Data Lake endpoints ───────────────────────────────────
exports.getWeatherHistory = async (req, res) => {
  const { location, months = 12 } = req.query;
  const patterns = await dataLake.getWeatherPatterns(
    location || `nakuru-ke`, parseInt(months)
  );
  res.json({ success: true, data: { patterns, location, months: parseInt(months) } });
};

exports.getDiseasePatterns = async (req, res) => {
  const { county, crop_type } = req.query;
  const { FarmerProfile } = require('../models');
  const profile  = await FarmerProfile.findOne({ where: { user_id: req.user.id } });
  const c        = county || profile?.farm_location?.split(',')[1]?.trim() || 'Nakuru';
  const patterns = await dataLake.getDiseasePatterns(c, crop_type);
  res.json({ success: true, data: { patterns, county: c, crop_type } });
};

exports.getMarketTrends = async (req, res) => {
  const { crop_type = 'maize', months = 6 } = req.query;
  const trends = await dataLake.getMarketTrends(crop_type, parseInt(months));
  res.json({ success: true, data: { trends, crop_type, months: parseInt(months) } });
};

exports.getFarmerMemory = async (req, res) => {
  const memory = await dataLake.getFarmerMemory(req.user.id);
  res.json({ success: true, data: memory });
};

exports.saveCropPerformance = async (req, res) => {
  const id = await dataLake.saveCropPerformance(req.user.id, req.body);
  res.status(201).json({ success: true, data: { id }, message: 'Crop performance saved to memory' });
};

// ── Knowledge Base ────────────────────────────────────────
exports.searchKnowledge = async (req, res) => {
  const { q, category, crop_type, disease } = req.query;
  if (!q && !crop_type && !disease) throw new AppError('Provide search query q, crop_type, or disease', 400);
  const results = await dataLake.searchKnowledge(q || crop_type || disease, { category, crop_type, disease });
  res.json({ success: true, data: { results, count: results.length, query: q || crop_type || disease } });
};

exports.getKnowledgeEntry = async (req, res) => {
  const [rows] = await sequelize.query(
    'SELECT * FROM knowledge_base WHERE id = :id AND is_active = TRUE',
    { replacements: { id: req.params.id }, type: sequelize.QueryTypes.SELECT }
  );
  if (!rows) throw new AppError('Knowledge entry not found', 404);
  await sequelize.query('UPDATE knowledge_base SET view_count = view_count + 1 WHERE id = :id', { replacements: { id: req.params.id } });
  res.json({ success: true, data: { entry: rows } });
};

exports.rateKnowledge = async (req, res) => {
  const { helpful } = req.body;
  const col = helpful ? 'helpful_count' : 'not_helpful_count';
  await sequelize.query(
    `UPDATE knowledge_base SET ${col} = ${col} + 1 WHERE id = :id`,
    { replacements: { id: req.params.id } }
  );
  res.json({ success: true, message: 'Feedback recorded' });
};

exports.createKnowledge = async (req, res) => {
  const { title, category, content_en, crop_types, disease_names, source } = req.body;
  if (!title || !category || !content_en) throw new AppError('title, category, content_en required', 400);
  const [result] = await sequelize.query(`
    INSERT INTO knowledge_base (title, category, content_en, content_sw, crop_types, disease_names, source, confidence_score, is_active)
    VALUES (:title, :category, :content, :sw, :crops, :diseases, :source, 75, TRUE)
    RETURNING id
  `, {
    replacements: {
      title, category, content: content_en,
      sw:       req.body.content_sw || null,
      crops:    crop_types?.length    ? `{${crop_types.join(',')}}` : '{}',
      diseases: disease_names?.length ? `{${disease_names.join(',')}}` : '{}',
      source:   source || 'Community',
    },
    type: sequelize.QueryTypes.INSERT,
  });
  res.status(201).json({ success: true, data: { id: result?.[0]?.id }, message: 'Knowledge entry created' });
};

// ── Platform Stats (Layer 9 routing info) ────────────────
exports.getPlatformIntelligence = async (req, res) => {
  const cached = await get('platform:intelligence');
  if (cached) return res.json({ success: true, data: cached, cached: true });

  const [diseaseTop, marketTop, learningAccuracy] = await Promise.all([
    sequelize.query(`
      SELECT disease_name, crop_type, SUM(occurrence_count) total, AVG(avg_humidity) humidity
      FROM disease_outbreak_patterns
      GROUP BY disease_name, crop_type
      ORDER BY total DESC LIMIT 5
    `, { type: sequelize.QueryTypes.SELECT }).catch(() => []),
    sequelize.query(`
      SELECT crop_type, market_name, AVG(avg_price) price
      FROM market_price_analysis
      WHERE month_of_year = :month
      GROUP BY crop_type, market_name
      ORDER BY price DESC LIMIT 10
    `, { replacements: { month: new Date().getMonth() + 1 }, type: sequelize.QueryTypes.SELECT }).catch(() => []),
    sequelize.query(`
      SELECT signal_type, COUNT(*) total,
        SUM(CASE WHEN was_correct THEN 1 ELSE 0 END)::float / COUNT(*) * 100 accuracy
      FROM ai_learning_signals
      WHERE recorded_at >= NOW() - INTERVAL '30 days'
      GROUP BY signal_type
    `, { type: sequelize.QueryTypes.SELECT }).catch(() => []),
  ]);

  const data = {
    top_diseases:     diseaseTop,
    market_prices:    marketTop,
    ai_accuracy:      learningAccuracy,
    generated_at:     new Date().toISOString(),
  };
  await set('platform:intelligence', data, 3600);
  res.json({ success: true, data });
};