'use strict';
const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const {
  SensorDevice, SensorReading, AIFarmDecision,
  IrrigationSchedule, CropSuitabilityAnalysis, PestTrapEvent,
} = require('../models/iot.models');
const { AppError } = require('../middleware/errorHandler');
const { get, set, del } = require('../config/redis');
const { toUser } = require('../config/socket');
const { createNotification } = require('../services/notification.service');
const { runFullAnalysis } = require('../services/aiDecision.service');
const logger = require('../utils/logger');

// ── DEVICES ───────────────────────────────────────────────
exports.getDevices = async (req, res) => {
  const farmerId = req.user.role === 'admin' ? (req.query.farmer_id || undefined) : req.user.id;
  const where = { ...(farmerId && { farmer_id: farmerId }), is_active: true };
  const devices = await SensorDevice.findAll({
    where, order:[['created_at','DESC']],
    attributes:{ exclude:['deleted_at'] },
  });
  res.json({ success:true, data:{ devices, total:devices.length, online: devices.filter(d => d.is_online).length } });
};

exports.registerDevice = async (req, res) => {
  const { device_uid, name, type, field_name, latitude, longitude, alert_thresholds } = req.body;
  if (!device_uid || !name || !type) throw new AppError('device_uid, name and type are required', 400);
  const existing = await SensorDevice.findOne({ where:{ device_uid } });
  if (existing) throw new AppError(`Device ${device_uid} already registered`, 409);
  const device = await SensorDevice.create({
    farmer_id: req.user.id, device_uid, name, type, field_name,
    latitude, longitude, alert_thresholds,
  });
  logger.info(`Device registered: ${device_uid} by farmer ${req.user.id}`);
  res.status(201).json({ success:true, data:{ device } });
};

exports.updateDevice = async (req, res) => {
  const where = { id:req.params.id, ...(req.user.role !== 'admin' && { farmer_id:req.user.id }) };
  const device = await SensorDevice.findOne({ where });
  if (!device) throw new AppError('Device not found', 404);
  const allowed = ['name','field_name','latitude','longitude','is_active','config','alert_thresholds','calibration'];
  const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
  await device.update(updates);
  await del(`iot:dashboard:${req.user.id}`);
  res.json({ success:true, message:'Device updated', data:{ device } });
};

exports.deleteDevice = async (req, res) => {
  const where = { id:req.params.id, ...(req.user.role !== 'admin' && { farmer_id:req.user.id }) };
  const device = await SensorDevice.findOne({ where });
  if (!device) throw new AppError('Device not found', 404);
  await device.update({ is_active:false, is_online:false });
  res.json({ success:true, message:'Device deactivated' });
};

// ── SENSOR READINGS ───────────────────────────────────────
exports.ingestReading = async (req, res) => {
  const { device_uid, ...readingData } = req.body;
  if (!device_uid) throw new AppError('device_uid required', 400);

  const device = await SensorDevice.findOne({ where:{ device_uid, is_active:true } });
  if (!device) throw new AppError(`Device ${device_uid} not found or inactive`, 404);

  // Apply calibration offsets if set
  const calib = device.calibration || {};
  const calibrated = { ...readingData };
  if (calib.moisture_offset && calibrated.soil_moisture) calibrated.soil_moisture = parseFloat((calibrated.soil_moisture + calib.moisture_offset).toFixed(2));
  if (calib.ph_offset      && calibrated.soil_ph)       calibrated.soil_ph       = parseFloat((calibrated.soil_ph + calib.ph_offset).toFixed(2));
  if (calib.temp_offset    && calibrated.air_temperature) calibrated.air_temperature = parseFloat((calibrated.air_temperature + calib.temp_offset).toFixed(2));

  const reading = await SensorReading.create({
    device_id: device.id, farmer_id: device.farmer_id, ...calibrated,
    battery_at_read: req.body.battery_level,
    recorded_at: req.body.recorded_at || new Date(),
  });

  // Update device last_seen, battery, signal
  await device.update({
    last_seen: new Date(), is_online: true,
    battery_level: req.body.battery_level || device.battery_level,
    signal_strength: req.body.signal_strength || device.signal_strength,
  });

  // Emit to WebSocket
  toUser(device.farmer_id, 'sensor_reading', { deviceId:device.id, deviceUid:device_uid, reading:calibrated, ts:new Date().toISOString() });

  // Check thresholds and create alerts
  await checkThresholdsAndAlert(device, calibrated);

  // Cache latest reading
  await set(`iot:latest:${device.id}`, { ...calibrated, device_uid, recorded_at:new Date().toISOString() }, 3600);
  await del(`iot:dashboard:${device.farmer_id}`);

  res.status(201).json({ success:true, data:{ reading_id:reading.id, device_uid, calibrated }, message:'Reading ingested' });
};

exports.addManualReading = async (req, res) => {
  const farmerId = req.user.id;
  const device   = await SensorDevice.findOne({ where:{ farmer_id:farmerId, is_active:true }, order:[['created_at','ASC']] });
  const reading  = await SensorReading.create({
    device_id: device?.id || null, farmer_id: farmerId, ...req.body, recorded_at: new Date(),
  });
  await del(`iot:dashboard:${farmerId}`);
  res.status(201).json({ success:true, data:{ reading }, message:'Manual reading added' });
};

exports.getReadings = async (req, res) => {
  const { device_id, field_name, hours = 24, limit = 100 } = req.query;
  const farmerId = req.user.role === 'admin' ? undefined : req.user.id;
  const since    = new Date(Date.now() - parseInt(hours) * 3600 * 1000);
  const where = {
    ...(farmerId && { farmer_id:farmerId }),
    ...(device_id && { device_id }),
    recorded_at: { [Op.gte]: since },
  };
  const readings = await SensorReading.findAll({
    where, order:[['recorded_at','DESC']], limit:parseInt(limit),
    include:[{ model:SensorDevice, as:'device', attributes:['device_uid','name','type','field_name'] }],
  });
  res.json({ success:true, data:{ readings, count:readings.length, period_hours:parseInt(hours) } });
};

// ── SENSOR DASHBOARD ──────────────────────────────────────
exports.getSensorDashboard = async (req, res) => {
  const farmerId = req.user.id;
  const cacheKey = `iot:dashboard:${farmerId}`;
  const cached   = await get(cacheKey);
  if (cached) return res.json({ success:true, data:cached, cached:true });

  const devices = await SensorDevice.findAll({ where:{ farmer_id:farmerId, is_active:true } });

  // Get latest reading per device
  const latest_readings = {};
  const aggregated      = {};

  for (const device of devices) {
    const reading = await SensorReading.findOne({
      where:{ device_id:device.id },
      order:[['recorded_at','DESC']],
      attributes:{ exclude:['raw_payload'] },
    });
    if (reading) {
      latest_readings[device.id] = { device:{ id:device.id, uid:device.device_uid, name:device.name, type:device.type, field_name:device.field_name, battery_level:device.battery_level, is_online:device.is_online }, ...reading.toJSON() };
    }
  }

  // Aggregate across all devices
  const fields = ['soil_moisture','soil_ph','soil_temperature','ec','nitrogen','phosphorus','potassium','air_temperature','air_humidity','rainfall','wind_speed','uv_index','co2_ppm'];
  fields.forEach(f => {
    const vals = Object.values(latest_readings).map(r => r[f]).filter(v => v !== null && v !== undefined);
    if (vals.length) aggregated[f] = parseFloat((vals.reduce((a,b) => a+b, 0) / vals.length).toFixed(2));
  });

  // Active AI decisions
  const ai_decisions = await AIFarmDecision.findAll({
    where:{ farmer_id:farmerId, status:'active' },
    order:[['created_at','DESC']], limit:5,
  });

  // Active irrigation schedules
  const schedules = await IrrigationSchedule.findAll({
    where:{ farmer_id:farmerId, is_active:true }, limit:3,
  });

  const data = {
    devices:{ total:devices.length, online:devices.filter(d => d.is_online).length, offline:devices.filter(d => !d.is_online).length },
    latest_readings, aggregated, ai_decisions, schedules,
    last_updated: new Date().toISOString(),
  };

  await set(cacheKey, data, 60);
  res.json({ success:true, data });
};

// ── AI ANALYSIS ───────────────────────────────────────────
exports.runAIAnalysis = async (req, res) => {
  const farmerId = req.user.id;
  const { use_latest_sensor = true, sensor_data, weather_data, crop_type, field_name } = req.body;

  let sensorSnapshot = sensor_data || {};

  if (use_latest_sensor) {
    const latest = await SensorReading.findOne({
      where:{ farmer_id:farmerId },
      order:[['recorded_at','DESC']],
      attributes:{ exclude:['raw_payload','id','created_at'] },
    });
    if (latest) sensorSnapshot = { ...latest.toJSON(), ...sensorSnapshot };
  }

  if (!Object.keys(sensorSnapshot).length) {
    sensorSnapshot = { soil_moisture:60, soil_ph:6.5, nitrogen:65, phosphorus:35, potassium:80, air_temperature:24, air_humidity:70 };
  }

  const weatherSnapshot = weather_data || {};
  const analysis = runFullAnalysis(sensorSnapshot, weatherSnapshot, farmerId, crop_type);

  const decision = await AIFarmDecision.create({
    farmer_id: farmerId, decision_type: analysis.decision_type, priority: analysis.priority,
    status: 'active', sensor_snapshot: sensorSnapshot, weather_snapshot: weatherSnapshot,
    summary: analysis.summary, actions: analysis.actions, crop_suitability: analysis.crop_suitability,
    risk_scores: analysis.risk_scores, confidence: analysis.confidence, model_version: analysis.model_version,
    irrigation_needed: analysis.irrigation_needed, water_quantity_liters: analysis.water_quantity_liters,
    irrigation_duration_min: analysis.irrigation_duration_min, irrigation_timing: analysis.irrigation_timing,
  });

  // WebSocket push
  toUser(farmerId, 'ai_decision', { ...analysis, decision_id:decision.id });
  if (analysis.priority === 'critical' || analysis.priority === 'high') {
    toUser(farmerId, 'ai_alert', { priority:analysis.priority, summary:analysis.summary, decision_id:decision.id });
    await createNotification({
      userId: farmerId, type:'system',
      title: `🤖 ${analysis.priority === 'critical' ? '🚨 ' : ''}AI Farm Alert`,
      message: analysis.summary, data:{ decision_id:decision.id, priority:analysis.priority },
      priority: analysis.priority,
    });
  }

  await del(`iot:dashboard:${farmerId}`);
  logger.info(`AI analysis: farmer=${farmerId} priority=${analysis.priority} confidence=${analysis.confidence}%`);

  res.status(201).json({ success:true, data:{ analysis, decision_id:decision.id } });
};

exports.getAIDecisions = async (req, res) => {
  const farmerId = req.user.role === 'admin' ? (req.query.farmer_id || undefined) : req.user.id;
  const { status, priority, limit=10, page=1 } = req.query;
  const where = {
    ...(farmerId && { farmer_id:farmerId }),
    ...(status   && { status }),
    ...(priority && { priority }),
  };
  const { count, rows } = await AIFarmDecision.findAndCountAll({
    where, order:[['created_at','DESC']], limit:parseInt(limit), offset:(parseInt(page)-1)*parseInt(limit),
  });
  res.json({ success:true, data:{ decisions:rows, pagination:{ total:count, page:parseInt(page), pages:Math.ceil(count/parseInt(limit)) } } });
};

exports.getActiveAlerts = async (req, res) => {
  const farmerId = req.user.id;
  const alerts   = await AIFarmDecision.findAll({
    where:{ farmer_id:farmerId, status:'active', priority:{ [Op.in]:['critical','high'] } },
    order:[['created_at','DESC']], limit:10,
  });
  res.json({ success:true, data:{ alerts, count:alerts.length } });
};

exports.submitDecisionFeedback = async (req, res) => {
  const { feedback, status='acknowledged' } = req.body;
  const decision = await AIFarmDecision.findOne({ where:{ id:req.params.id, farmer_id:req.user.id } });
  if (!decision) throw new AppError('Decision not found', 404);
  await decision.update({ farmer_feedback:feedback, status, ...(status==='resolved' && { resolved_at:new Date() }) });
  res.json({ success:true, message:'Feedback recorded. Thank you!' });
};

// ── SOIL ANALYSIS ─────────────────────────────────────────
exports.analyzeSoil = async (req, res) => {
  const { analyzeSoil } = require('../services/aiDecision.service');
  const reading = req.body;
  const analysis = analyzeSoil(reading);
  res.json({ success:true, data:{ analysis, recommendations:analysis.corrections, fertility_score:analysis.overall_fertility } });
};

// ── CROP SUITABILITY ──────────────────────────────────────
exports.getCropSuitability = async (req, res) => {
  const farmerId = req.user.id;
  const { use_latest_sensor=true, sensor_data, weather_data, field_name } = req.body;
  const { analyzeCropSuitability } = require('../services/aiDecision.service');

  let sensorSnapshot = sensor_data || {};
  if (use_latest_sensor) {
    const latest = await SensorReading.findOne({ where:{ farmer_id:farmerId }, order:[['recorded_at','DESC']] });
    if (latest) sensorSnapshot = { ...latest.toJSON(), ...sensorSnapshot };
  }

  const results = analyzeCropSuitability(sensorSnapshot, weather_data || {});
  const top     = results[0];

  const analysis = await CropSuitabilityAnalysis.create({
    farmer_id: farmerId, field_name,
    input_data: sensorSnapshot, results,
    top_recommendation: top?.crop,
    ai_narrative: `Based on your soil pH ${sensorSnapshot.soil_ph || 6.5} and moisture ${sensorSnapshot.soil_moisture || 55}%, ${top?.crop || 'maize'} scores highest at ${top?.score || 88}/100. ${top?.reasons?.join('. ') || ''}`,
    valid_until: new Date(Date.now() + 7 * 24 * 3600 * 1000),
  });

  res.json({ success:true, data:{ analysis_id:analysis.id, results, top_recommendation:top, ai_narrative:analysis.ai_narrative } });
};

exports.getSuitabilityHistory = async (req, res) => {
  const analyses = await CropSuitabilityAnalysis.findAll({
    where:{ farmer_id:req.user.id }, order:[['created_at','DESC']], limit:10,
  });
  res.json({ success:true, data:{ analyses } });
};

// ── IRRIGATION ────────────────────────────────────────────
exports.getIrrigationSchedules = async (req, res) => {
  const schedules = await IrrigationSchedule.findAll({
    where:{ farmer_id:req.user.id }, order:[['next_run','ASC']],
  });
  res.json({ success:true, data:{ schedules } });
};

exports.createIrrigationSchedule = async (req, res) => {
  const schedule = await IrrigationSchedule.create({ ...req.body, farmer_id:req.user.id });
  res.status(201).json({ success:true, data:{ schedule } });
};

exports.updateIrrigationSchedule = async (req, res) => {
  const s = await IrrigationSchedule.findOne({ where:{ id:req.params.id, farmer_id:req.user.id } });
  if (!s) throw new AppError('Schedule not found', 404);
  await s.update(req.body);
  res.json({ success:true, data:{ schedule:s } });
};

exports.checkIrrigationNeeded = async (req, res) => {
  const farmerId = req.user.id;
  const { analyzeIrrigation } = require('../services/aiDecision.service');
  const latest   = await SensorReading.findOne({ where:{ farmer_id:farmerId }, order:[['recorded_at','DESC']] });
  const sensor   = latest?.toJSON() || req.body?.sensor_data || {};
  const weather  = req.body?.weather_data || {};
  const analysis = analyzeIrrigation(sensor, weather);
  res.json({ success:true, data:{ irrigation:analysis, sensor_moisture:sensor.soil_moisture, timestamp:new Date().toISOString() } });
};

exports.irrigationOverride = async (req, res) => {
  const { action='start', duration_minutes=30, reason='' } = req.body;
  const s = await IrrigationSchedule.findOne({ where:{ id:req.params.id, farmer_id:req.user.id } });
  if (!s) throw new AppError('Schedule not found', 404);
  await s.update({ override_active: action === 'start', ...(action === 'stop' && { override_active:false }) });
  toUser(req.user.id, 'irrigation_override', { scheduleId:s.id, action, duration_minutes, reason });
  logger.info(`Irrigation override: ${action} schedule=${req.params.id} farmer=${req.user.id}`);
  res.json({ success:true, message:`Irrigation ${action === 'start' ? 'started' : 'stopped'} manually`, data:{ action, schedule_id:s.id } });
};

// ── PEST MONITORING ───────────────────────────────────────
exports.getPestRisk = async (req, res) => {
  const farmerId = req.user.id;
  const { analyzePestRisk } = require('../services/aiDecision.service');
  const latest   = await SensorReading.findOne({ where:{ farmer_id:farmerId }, order:[['recorded_at','DESC']] });
  const sensor   = latest?.toJSON() || {};
  const risk     = analyzePestRisk(sensor, {});
  const recent   = await PestTrapEvent.findAll({ where:{ farmer_id:farmerId, recorded_at:{ [Op.gte]: new Date(Date.now()-7*24*3600*1000) } }, order:[['recorded_at','DESC']], limit:10 });
  res.json({ success:true, data:{ risk, recent_events:recent } });
};

exports.logPestEvent = async (req, res) => {
  const event = await PestTrapEvent.create({ ...req.body, farmer_id:req.user.id });
  if (req.body.severity === 'critical' || req.body.severity === 'high') {
    await createNotification({
      userId:req.user.id, type:'pest_alert',
      title:`🐛 ${req.body.severity === 'critical' ? 'CRITICAL ' : ''}Pest Alert: ${req.body.pest_detected}`,
      message:`${req.body.count || 'Multiple'} ${req.body.pest_detected} detected in ${req.body.field_name || 'your field'}. Immediate action required.`,
      data:{ event_id:event.id }, priority: req.body.severity === 'critical' ? 'urgent' : 'high',
    });
  }
  res.status(201).json({ success:true, data:{ event } });
};

// ── ANALYTICS ─────────────────────────────────────────────
exports.getSensorTrends = async (req, res) => {
  const farmerId = req.user.id;
  const { hours=24, field='soil_moisture', device_id } = req.query;
  const since = new Date(Date.now() - parseInt(hours) * 3600 * 1000);
  const where = { farmer_id:farmerId, recorded_at:{ [Op.gte]:since }, ...(device_id && { device_id }) };
  const readings = await SensorReading.findAll({
    where, order:[['recorded_at','ASC']], limit:200,
    attributes:['recorded_at', field, 'device_id'],
  });
  res.json({ success:true, data:{ field, period_hours:parseInt(hours), points:readings.length, readings } });
};

exports.getSensorSummary = async (req, res) => {
  const farmerId = req.user.id;
  const cacheKey = `iot:summary:${farmerId}`;
  const cached   = await get(cacheKey);
  if (cached) return res.json({ success:true, data:cached, cached:true });
  const since7d  = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [moisture, temp, decisions] = await Promise.all([
    sequelize.query(`SELECT ROUND(AVG(soil_moisture),1) avg, ROUND(MIN(soil_moisture),1) min, ROUND(MAX(soil_moisture),1) max FROM sensor_readings WHERE farmer_id=:fid AND recorded_at>=:since AND soil_moisture IS NOT NULL`, { replacements:{ fid:farmerId, since:since7d }, type:sequelize.QueryTypes.SELECT }),
    sequelize.query(`SELECT ROUND(AVG(air_temperature),1) avg, ROUND(MIN(air_temperature),1) min, ROUND(MAX(air_temperature),1) max FROM sensor_readings WHERE farmer_id=:fid AND recorded_at>=:since AND air_temperature IS NOT NULL`, { replacements:{ fid:farmerId, since:since7d }, type:sequelize.QueryTypes.SELECT }),
    AIFarmDecision.count({ where:{ farmer_id:farmerId, status:'active' } }),
  ]);
  const data = {
    period:'7d', moisture:moisture[0], temperature:temp[0],
    active_decisions:decisions, last_updated:new Date().toISOString(),
  };
  await set(cacheKey, data, 300);
  res.json({ success:true, data });
};

// ── HELPERS ───────────────────────────────────────────────
async function checkThresholdsAndAlert(device, reading) {
  try {
    const thresholds = device.alert_thresholds || {};
    const alerts     = [];

    const check = (field, label, unit, swMsg, enMsg) => {
      const t = thresholds[field];
      const v = reading[field];
      if (v === undefined || v === null || !t) return;
      if (v < t.min) alerts.push({ field, value:v, threshold:t.min, type:'below', label, unit, sw:swMsg(v), en:enMsg(v) });
      if (v > t.max) alerts.push({ field, value:v, threshold:t.max, type:'above', label, unit, sw:swMsg(v), en:enMsg(v) });
    };

    check('soil_moisture', 'Soil Moisture', '%',
      v => `Unyevu wa udongo uko chini sana: ${v}%. Mwagilia haraka.`,
      v => `Soil moisture critically low: ${v}%. Irrigate immediately.`);
    check('soil_ph', 'Soil pH', '',
      v => `pH ya udongo iko nje ya mipaka: ${v}. Fanya marekebisho.`,
      v => `Soil pH out of range: ${v}. Apply lime or sulfur.`);
    check('air_temperature', 'Temperature', '°C',
      v => `Joto ni ${v}°C. Hatua ya haraka inahitajika.`,
      v => `Temperature ${v}°C. Immediate action required.`);

    for (const alert of alerts) {
      logger.warn(`Threshold alert: device=${device.device_uid} field=${alert.field} value=${alert.value}`);
      await createNotification({
        userId: device.farmer_id, type:'system',
        title:  `⚠️ Sensor Alert: ${alert.label}`,
        message: alert.en, data:{ device_uid:device.device_uid, field:alert.field, value:alert.value, threshold:alert.threshold },
        priority: alert.field === 'soil_moisture' ? 'high' : 'medium',
      });
      toUser(device.farmer_id, 'sensor_alert', { ...alert, device_uid:device.device_uid, field_name:device.field_name });
    }
  } catch (err) {
    logger.error('Threshold check error:', err.message);
  }
}