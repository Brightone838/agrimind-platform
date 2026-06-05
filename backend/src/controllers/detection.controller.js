'use strict';
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const { Op } = require('sequelize');
const { Detection, Disease, User } = require('../models');
const { uploadToCloud } = require('../services/upload.service');
const { get, set, del } = require('../config/redis');
const { AppError } = require('../middleware/errorHandler');
const { toUser } = require('../config/socket');
const { createNotification } = require('../services/notification.service');
const logger = require('../utils/logger');
const { sequelize } = require('../config/database');

const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

exports.createDetection = async (req, res) => {
  const { crop_type, notes, latitude, longitude, field_id } = req.body;
  const farmerId = req.user.id;
  if (!req.file) throw new AppError('Image file required', 400);
  if (!crop_type) throw new AppError('Crop type required', 400);

  const detection = await Detection.create({
    farmer_id: farmerId, crop_type, image_url: 'pending', status: 'processing',
    notes, field_id, location: latitude ? { lat: parseFloat(latitude), lng: parseFloat(longitude) } : null,
  });

  let imageUrl, imageKey;
  try {
    const r = await uploadToCloud(req.file, `detections/${farmerId}`);
    imageUrl = r.url; imageKey = r.key;
    await detection.update({ image_url: imageUrl, image_key: imageKey });
  } catch (e) {
    logger.error('Upload failed:', e.message);
    await detection.update({ status: 'failed' });
    cleanup(req.file?.path);
    throw new AppError('Image upload failed. Please try again.', 500);
  }

  const t0 = Date.now();
  let aiResult;
  try {
    const form = new FormData();
    form.append('file', fs.createReadStream(req.file.path), { filename: req.file.originalname, contentType: req.file.mimetype });
    form.append('crop_type', crop_type);
    form.append('detection_id', detection.id);
    const resp = await axios.post(`${AI_URL}/predict`, form, {
      headers: { ...form.getHeaders(), 'X-API-Key': process.env.AI_SERVICE_API_KEY || '' },
      timeout: parseInt(process.env.AI_SERVICE_TIMEOUT) || 30000,
    });
    aiResult = resp.data;
  } catch (e) {
    logger.error('AI service error:', e.message);
    await detection.update({ status: 'failed' });
    cleanup(req.file?.path);
    throw new AppError('AI analysis unavailable. Please try again later.', 503);
  }
  cleanup(req.file?.path);

  const ms = Date.now() - t0;
  const top = aiResult.predictions?.[0];
  const confidence = parseFloat((top?.confidence || 0).toFixed(2));
  const className = top?.class_name || 'unknown';

  let disease = null;
  if (className && className.toLowerCase() !== 'healthy') {
    disease = await Disease.findOne({ where: { model_class_name: className } });
  }

  await detection.update({
    status: 'completed', ai_result: aiResult,
    detected_disease_id: disease?.id || null,
    confidence_score: confidence,
    all_predictions: aiResult.predictions || [],
    processing_time_ms: ms,
    model_version: aiResult.model_version || 'v2.0',
  });

  if (disease && confidence >= 70) {
    await createNotification({
      userId: farmerId, type: 'disease_alert',
      title: `⚠️ ${disease.severity === 'critical' ? 'CRITICAL: ' : ''}Disease Detected`,
      message: `${disease.name} on your ${crop_type} — ${confidence}% confidence. Act immediately.`,
      data: { detectionId: detection.id, diseaseId: disease.id, cropType: crop_type, confidence },
      priority: disease.severity === 'critical' ? 'urgent' : 'high',
    });
  }

  await sequelize.query('UPDATE farmer_profiles SET total_scans = total_scans + 1 WHERE user_id = :uid', { replacements: { uid: farmerId } });
  await del(`analytics:dashboard:${farmerId}`);

  const full = await Detection.findByPk(detection.id, { include: [{ model: Disease, as: 'disease' }] });
  logger.info(`Detection: ${detection.id} → ${className} (${confidence}%) in ${ms}ms`);

  res.status(201).json({
    success: true,
    data: {
      detection: full,
      summary: {
        result: className,
        is_healthy: className.toLowerCase() === 'healthy',
        disease_name: disease?.name || null,
        confidence,
        severity: disease?.severity || null,
        processing_time_ms: ms,
        treatments: disease?.treatments || [],
        prevention_tips: disease?.prevention_tips || [],
      },
    },
  });
};

exports.getDetections = async (req, res) => {
  const { page = 1, limit = 20, crop_type, status, has_disease } = req.query;
  const farmerId = req.user.role === 'admin' ? (req.query.farmer_id || undefined) : req.user.id;
  const where = { ...(farmerId && { farmer_id: farmerId }) };
  if (crop_type) where.crop_type = crop_type;
  if (status) where.status = status;
  if (has_disease === 'true') where.detected_disease_id = { [Op.ne]: null };
  if (has_disease === 'false') where.detected_disease_id = null;
  const { count, rows } = await Detection.findAndCountAll({
    where, include: [{ model: Disease, as: 'disease', attributes: ['id','name','severity'] }],
    order: [['created_at','DESC']], limit: parseInt(limit), offset: (parseInt(page)-1)*parseInt(limit),
  });
  res.json({ success: true, data: { detections: rows, pagination: { total: count, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(count/parseInt(limit)) } } });
};

exports.getDetection = async (req, res) => {
  const where = { id: req.params.id };
  if (req.user.role !== 'admin') where.farmer_id = req.user.id;
  const d = await Detection.findOne({ where, include: [{ model: Disease, as: 'disease' }, { model: User, as: 'farmer', attributes: ['first_name','last_name'] }] });
  if (!d) throw new AppError('Detection not found', 404);
  res.json({ success: true, data: { detection: d } });
};

exports.getStats = async (req, res) => {
  const uid = req.user.id;
  const cached = await get(`detection:stats:${uid}`);
  if (cached) return res.json({ success: true, data: cached, cached: true });
  const [stats] = await sequelize.query(`
    SELECT COUNT(*) as total_scans,
      COUNT(CASE WHEN detected_disease_id IS NOT NULL THEN 1 END) as diseases_found,
      COUNT(CASE WHEN detected_disease_id IS NULL AND status='completed' THEN 1 END) as healthy,
      ROUND(AVG(confidence_score),1) as avg_confidence,
      COUNT(CASE WHEN created_at >= NOW()-INTERVAL '30 days' THEN 1 END) as last_30d,
      COUNT(CASE WHEN created_at >= NOW()-INTERVAL '7 days' THEN 1 END) as last_7d
    FROM detections WHERE farmer_id=:uid AND deleted_at IS NULL
  `, { replacements: { uid }, type: sequelize.QueryTypes.SELECT });
  const crops = await sequelize.query(`
    SELECT crop_type, COUNT(*) as count FROM detections
    WHERE farmer_id=:uid AND deleted_at IS NULL
    GROUP BY crop_type ORDER BY count DESC LIMIT 5
  `, { replacements: { uid }, type: sequelize.QueryTypes.SELECT });
  const result = { ...stats, crop_breakdown: crops };
  await set(`detection:stats:${uid}`, result, 300);
  res.json({ success: true, data: result });
};

function cleanup(filePath) {
  if (filePath) fs.unlink(filePath, () => {});
}