'use strict';
const cron     = require('node-cron');
const logger   = require('./logger');
const { del, delPattern } = require('../config/redis');
const dataLake = require('../services/dataLake.service');

const startCronJobs = () => {

  // Every 10 min — clear analytics cache
  cron.schedule('*/10 * * * *', async () => {
    await delPattern('analytics:*');
    logger.debug('[Cron] Analytics cache cleared');
  });

  // Every 30 min — refresh weather caches
  cron.schedule('*/30 * * * *', async () => {
    await delPattern('weather:*');
    await delPattern('agent:weather:*');
    logger.debug('[Cron] Weather caches cleared');
  });

  // Every hour — clear intelligence & decision caches
  cron.schedule('0 * * * *', async () => {
    await delPattern('core:v3:*');
    await delPattern('decisions:*');
    await delPattern('prediction:*');
    await delPattern('agent:disease:*');
    await delPattern('agent:crop:*');
    logger.debug('[Cron] Intelligence caches cleared');
  });

  // Every 2 hours — aggregate daily sensor summaries
  cron.schedule('0 */2 * * *', async () => {
    try {
      const { SensorDevice } = require('../models/iot.models');
      const today   = new Date().toISOString().split('T')[0];
      const devices = await SensorDevice.findAll({
        where: { is_active: true },
        attributes: ['id','farmer_id'],
        limit: 500,
      });
      let done = 0;
      for (const device of devices) {
        await dataLake.aggregateDailySensorSummary(device.id, device.farmer_id, today);
        done++;
      }
      logger.info(`[Cron] Sensor summaries aggregated: ${done} devices`);
    } catch (e) {
      logger.error('[Cron] Sensor aggregation error:', e.message);
    }
  });

  // Every 6 hours — refresh materialized views
  cron.schedule('0 */6 * * *', async () => {
    try {
      await dataLake.refreshMaterializedViews();
      logger.info('[Cron] Materialized views refreshed');
    } catch (e) {
      logger.error('[Cron] Materialized view refresh error:', e.message);
    }
  });

  // Daily at 2 AM — clean old notifications
  cron.schedule('0 2 * * *', async () => {
    try {
      const { sequelize } = require('../config/database');
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [, affected] = await sequelize.query(
        'DELETE FROM notifications WHERE created_at < :cutoff',
        { replacements: { cutoff } }
      );
      logger.info(`[Cron] Cleaned old notifications: ${affected || 0} removed`);
    } catch (e) {
      logger.error('[Cron] Cleanup error:', e.message);
    }
  });

  // Daily at 3 AM — create farm snapshots for data lake
  cron.schedule('0 3 * * *', async () => {
    try {
      const { sequelize }  = require('../config/database');
      const { User }       = require('../models');
      const { AIFarmDecision } = require('../models/iot.models');
      const today   = new Date().toISOString().split('T')[0];
      const farmers = await User.findAll({
        where: { role:'farmer', is_active:true },
        attributes: ['id'], limit: 5000,
      });
      let snapped = 0;
      for (const f of farmers) {
        try {
          const alerts = await AIFarmDecision.count({ where: { farmer_id:f.id, status:'active' } });
          const [scans]= await sequelize.query(
            "SELECT COUNT(*) c FROM detections WHERE farmer_id=:uid AND DATE(created_at)=:today AND deleted_at IS NULL",
            { replacements:{ uid:f.id, today }, type:sequelize.QueryTypes.SELECT }
          );
          await sequelize.query(`
            INSERT INTO farm_snapshots (farmer_id, snapshot_date, active_alerts, ai_scans_count, year, season)
            VALUES (:uid, :date, :alerts, :scans, :year, :season)
            ON CONFLICT (farmer_id, snapshot_date) DO UPDATE SET
              active_alerts  = EXCLUDED.active_alerts,
              ai_scans_count = EXCLUDED.ai_scans_count
          `, {
            replacements: {
              uid:    f.id,
              date:   today,
              alerts,
              scans:  parseInt(scans?.c || 0),
              year:   new Date().getFullYear(),
              season: new Date().getMonth() < 7 ? 'long_rains' : 'short_rains',
            },
          });
          snapped++;
        } catch {}
      }
      logger.info(`[Cron] Farm snapshots: ${snapped} created`);
    } catch (e) {
      logger.error('[Cron] Farm snapshot error:', e.message);
    }
  });

  // Daily at 7 AM — proactive irrigation + disease alerts
  cron.schedule('0 7 * * *', async () => {
    try {
      const { SensorReading, SensorDevice } = require('../models/iot.models');
      const { User } = require('../models');
      const { Op }   = require('sequelize');
      const { createNotification } = require('../services/notification.service');
      const { messagingService }   = require('../services/messaging.service');

      const since    = new Date(Date.now() - 4 * 3600000);
      const critical = await SensorReading.findAll({
        where: { recorded_at: { [Op.gte]: since }, soil_moisture: { [Op.lt]: 30 } },
        include: [{ model: SensorDevice, as:'device', attributes:['farmer_id','field_name'] }],
        limit: 100,
      });

      for (const reading of critical) {
        if (!reading.device?.farmer_id) continue;
        const user = await User.findByPk(reading.device.farmer_id, {
          attributes: ['id','phone','language','notification_prefs'],
        });
        if (!user) continue;

        await createNotification({
          userId:   user.id,
          type:     'system',
          title:    '💧 URGENT: Soil Moisture Critical',
          message:  `Soil moisture is ${reading.soil_moisture}% in ${reading.device.field_name || 'your field'}. Irrigate immediately.`,
          data:     { soil_moisture: reading.soil_moisture },
          priority: 'urgent',
        });

        if (user.phone && user.notification_prefs?.sms !== false) {
          await messagingService.sendSoilMoistureAlert(
            { id: user.id, phone: user.phone, language: user.language },
            { moisture: reading.soil_moisture, water_liters: 2400, field: reading.device.field_name, best_time:'Now' }
          ).catch(() => {});
        }
      }

      logger.info(`[Cron] Morning alerts: ${critical.length} irrigation alerts sent`);
    } catch (e) {
      logger.error('[Cron] Morning alerts error:', e.message);
    }
  });

  // Weekly Sunday midnight — follow-up feedback reminders
  cron.schedule('0 0 * * 0', async () => {
    try {
      const { sequelize } = require('../config/database');
      const { Op }        = require('sequelize');
      const { createNotification } = require('../services/notification.service');

      // Find pending interventions past follow_up_due date
      const past = await sequelize.query(`
        SELECT id, farmer_id, type, crop_type, recommendation, follow_up_due
        FROM intervention_records
        WHERE outcome_status = 'pending'
          AND follow_up_due < NOW()
          AND follow_up_due > NOW() - INTERVAL '7 days'
        LIMIT 500
      `, { type: sequelize.QueryTypes.SELECT });

      for (const intervention of past) {
        await createNotification({
          userId:   intervention.farmer_id,
          type:     'system',
          title:    '🔄 Feedback Reminder',
          message:  `You received advice about "${intervention.recommendation.slice(0,80)}...". Did it work? Please record the outcome in AgriMind.`,
          data:     { intervention_id: intervention.id },
          priority: 'low',
        });
      }
      logger.info(`[Cron] Weekly follow-up reminders: ${past.length} sent`);
    } catch (e) {
      logger.error('[Cron] Weekly reminder error:', e.message);
    }
  });

  // Weekly Sunday 10 PM — clear market agent cache for fresh data
  cron.schedule('0 22 * * 0', async () => {
    await delPattern('agent:market:*');
    await delPattern('dl:market_trends:*');
    await delPattern('market:prices:*');
    logger.debug('[Cron] Market caches cleared for weekly refresh');
  });

  logger.info('✅ All 9 cron jobs started');
};

module.exports = { startCronJobs };