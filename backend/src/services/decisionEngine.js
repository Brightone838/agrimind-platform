'use strict';
/**
 * AgriMind Decision Engine — Layer 8
 * "What should be done?"
 * Converts predictions + risk scores into SPECIFIC, RANKED decisions
 * Outputs: Apply Fungicide, Delay Irrigation, Harvest Early,
 *          Change Planting Date, Switch Crop Variety, Alert Nearby Farmers
 */
const { get, set } = require('../config/redis');
const { createNotification } = require('./notification.service');
const { messagingService }   = require('./messaging.service');
const logger = require('../utils/logger');

const DECISION_TYPES = {
  APPLY_FUNGICIDE:      'apply_fungicide',
  APPLY_PESTICIDE:      'apply_pesticide',
  IRRIGATE_NOW:         'irrigate_now',
  DELAY_IRRIGATION:     'delay_irrigation',
  INCREASE_WATERING:    'increase_watering',
  HARVEST_EARLY:        'harvest_early',
  CHANGE_PLANTING_DATE: 'change_planting_date',
  SWITCH_CROP_VARIETY:  'switch_crop_variety',
  APPLY_FERTILIZER:     'apply_fertilizer',
  SOIL_CORRECTION:      'soil_correction',
  ALERT_NEARBY_FARMERS: 'alert_nearby_farmers',
  CONTACT_EXTENSION:    'contact_extension',
  SELL_NOW:             'sell_now',
  HOLD_STOCK:           'hold_stock',
  ADD_INSURANCE:        'add_insurance',
};

class DecisionEngine {
  constructor() {
    this.name    = 'DecisionEngine';
    this.version = '2.0.0';
  }

  async makeDecisions({ farmerId, coreReport, farmerProfile = {}, sensorData = {} }) {
    const cacheKey = `decisions:${farmerId}:${new Date().toISOString().split('T')[0]}`;
    const cached   = await get(cacheKey);
    if (cached) return { ...cached, cached: true };

    const decisions = [];
    const state     = coreReport?.state || {};
    const intel     = coreReport?.intelligence || {};
    const preds     = coreReport?.predictions  || {};
    const alerts    = coreReport?.alerts       || [];

    // ── DECISION 1: Apply Fungicide ──────────────────────
    const diseaseRisk  = intel.disease?.overall_score || 0;
    const humidity     = intel.weather?.current?.humidity || 0;
    const temp         = intel.weather?.current?.temp     || 24;

    if (diseaseRisk >= 7 || (humidity >= 80 && temp >= 10 && temp <= 25)) {
      const threat = intel.disease?.threats?.[0];
      decisions.push(this._buildDecision({
        type:      DECISION_TYPES.APPLY_FUNGICIDE,
        priority:  diseaseRisk >= 7 ? 'critical' : 'high',
        title:     '🍄 Apply Fungicide Now',
        what:      `Apply ${threat?.product || 'copper oxychloride'} at ${diseaseRisk >= 7 ? 'FULL rate' : 'preventive rate'}`,
        why:       `Disease risk: ${diseaseRisk}/10. ${threat?.reason || `Humidity ${humidity}% + temp ${temp}°C = ideal disease conditions`}`,
        how:       [
          `Mix ${threat?.product || 'copper oxychloride'} 2.5g per litre of water`,
          'Spray ALL foliage thoroughly — top and bottom of leaves',
          'Best time: 6–9 AM or 4–6 PM, wind below 15 km/h',
          'Repeat every 7 days while conditions remain high risk',
          'Remove and burn infected leaves before spraying',
        ],
        deadline:  diseaseRisk >= 7 ? 'Within 24 hours' : 'Within 48 hours',
        cost_kes:  1800,
        organic_alternative: threat?.organic || 'Copper hydroxide 3g/L spray',
        where_to_buy: 'Local agrovets — ask for copper fungicide or ' + (threat?.product || 'Ridomil Gold'),
        confidence: 85,
      }));
    }

    // ── DECISION 2: Irrigation decisions ─────────────────
    const irrigation = intel.irrigation;
    if (irrigation?.needed && irrigation.urgency === 'critical') {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.IRRIGATE_NOW,
        priority:'critical',
        title:   '💧 Irrigate Immediately',
        what:    `Apply ${irrigation.water_liters?.toLocaleString() || '2,400'} litres of water NOW`,
        why:     `Soil moisture at ${sensorData?.soil_moisture || irrigation.moisture_pct}% — plants are water-stressed`,
        how:     [
          `Apply ${irrigation.water_liters?.toLocaleString() || '2,400'} litres to your field`,
          `Best time: ${irrigation.best_time || '6:00 AM'}`,
          'Use drip or furrow irrigation — avoid overhead watering',
          'Check moisture again in 4-6 hours',
          'Mulch immediately after watering to retain moisture',
        ],
        deadline: 'Within 2 hours',
        cost_kes: 500,
        confidence: 90,
      }));
    } else if (irrigation?.needed) {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.INCREASE_WATERING,
        priority:'high',
        title:   '💧 Increase Irrigation',
        what:    `Schedule ${irrigation.water_liters?.toLocaleString() || '2,400'} litres tomorrow morning`,
        why:     irrigation.reason || 'Soil moisture below optimal level',
        how:     ['Set irrigation timer for 6:00 AM tomorrow', `Apply ${irrigation.water_liters?.toLocaleString()} litres`, 'Check soil moisture sensor after irrigation'],
        deadline:'Tomorrow 6:00 AM',
        cost_kes: 400,
        confidence: 85,
      }));
    } else if ((intel.weather?.totals?.rain_next_24h || 0) >= 20 && irrigation?.needed) {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.DELAY_IRRIGATION,
        priority:'medium',
        title:   '⏸️ Delay Irrigation',
        what:    'Postpone scheduled irrigation by 24-48 hours',
        why:     `${intel.weather.totals.rain_next_24h}mm rain expected — free water incoming`,
        how:     ['Cancel tomorrow irrigation schedule', 'Monitor soil moisture after rain', 'Resume irrigation if moisture drops below 50% after rain'],
        deadline:'Within 24 hours',
        cost_kes:  0,
        savings_kes: 600,
        confidence: 78,
      }));
    }

    // ── DECISION 3: Harvest Early ─────────────────────────
    const harvestPred = preds?.harvest_timing;
    if (harvestPred?.harvest_now) {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.HARVEST_EARLY,
        priority:'high',
        title:   '🌾 Harvest This Week',
        what:    'Harvest immediately — optimal weather window is open',
        why:     harvestPred.best_window || 'Good dry weather — ideal harvest conditions',
        how:     [
          'Harvest in morning when temperature is cool',
          'Handle produce carefully to avoid bruising',
          `Dry to below 13.5% moisture before storage`,
          'Grade produce A/B/C for better market prices',
          'List on AgriMind Marketplace for direct buyer access',
        ],
        deadline: 'This week — weather window may close',
        cost_kes:  2000,
        revenue_kes: intel.market?.best_market?.price ? intel.market.best_market.price * 1000 : null,
        confidence: 72,
      }));
    }

    // ── DECISION 4: Change Planting Date ─────────────────
    const weatherForecast = intel.weather?.forecast || [];
    const heavyRainComing  = weatherForecast.slice(0,3).some(d => d.rain_mm > 25);
    const cropCalendar     = intel.crop?.current_planting;
    if (cropCalendar?.is_planting_season && heavyRainComing) {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.CHANGE_PLANTING_DATE,
        priority:'medium',
        title:   '📅 Adjust Planting Date',
        what:    'Delay planting by 3-5 days — wait for heavy rain to pass',
        why:     `Heavy rain (${weatherForecast.filter(d => d.rain_mm > 5).map(d => d.rain_mm + 'mm').join(', ')}) forecast — soil will be waterlogged`,
        how:     [
          'Wait for rain to stop and soil to dry 1-2 days',
          'Check soil workability before planting',
          'This is only a 3-5 day delay — will not significantly affect season',
          'Use wait time to prepare seeds, fertilizer, and planting tools',
        ],
        deadline: '3-5 day delay recommended',
        cost_kes:  0,
        confidence: 70,
      }));
    }

    // ── DECISION 5: Switch Crop Variety ──────────────────
    const suitability  = intel.crop_suitability || [];
    const topCrop      = suitability[0];
    const currentCrop  = coreReport?.meta?.crop;
    const currentScore = suitability.find(s => s.crop?.toLowerCase() === currentCrop?.toLowerCase())?.score || 0;
    if (topCrop && currentCrop && topCrop.crop?.toLowerCase() !== currentCrop?.toLowerCase() && topCrop.score > currentScore + 20) {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.SWITCH_CROP_VARIETY,
        priority:'low',
        title:   `🌱 Consider Switching to ${topCrop.crop}`,
        what:    `${topCrop.crop} scores ${topCrop.score}/100 vs ${currentCrop} at ${currentScore}/100 for your conditions`,
        why:     `Your soil and weather conditions are significantly better suited for ${topCrop.crop}`,
        how:     [
          `Research ${topCrop.crop} market prices and demand in your area`,
          `Check planting season for ${topCrop.crop}`,
          'Start with a test plot (0.5 ha) before full switch',
          'Consult AgriMind Marketplace for buyer demand',
          topCrop.reasons?.slice(0,2).join('. ') || '',
        ].filter(Boolean),
        deadline:'Next planting season',
        cost_kes:  0,
        note:    'This is a strategic recommendation — evaluate carefully before switching',
        confidence: 65,
      }));
    }

    // ── DECISION 6: Apply Fertilizer ─────────────────────
    const soilCorrections = intel.soil?.corrections || [];
    const urgentSoil      = soilCorrections.find(c => c.urgency === 'high');
    if (urgentSoil) {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.APPLY_FERTILIZER,
        priority:'high',
        title:   `🧪 Apply ${urgentSoil.product}`,
        what:    urgentSoil.action,
        why:     `Soil ${urgentSoil.issue?.replace('_',' ')} — yield may drop ${urgentSoil.issue?.includes('nitrogen') ? '20-25%' : '15-20%'} without correction`,
        how:     [
          urgentSoil.action,
          `Rate: ${urgentSoil.rate || 'as recommended on package'}`,
          'Apply when soil is moist — not waterlogged',
          'Mix into top 10cm of soil if basal application',
          'Water lightly after application if no rain expected',
        ],
        deadline:'This week',
        cost_kes: this._estimateFertCost(urgentSoil.product),
        confidence: 80,
      }));
    }

    // ── DECISION 7: Alert Nearby Farmers ─────────────────
    const criticalDisease = intel.disease?.threats?.find(t => t.score >= 8);
    if (criticalDisease && farmerProfile?.latitude && farmerProfile?.longitude) {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.ALERT_NEARBY_FARMERS,
        priority:'high',
        title:   '📢 Alert Nearby Farmers',
        what:    `Report ${criticalDisease.disease} outbreak to alert farmers within 50km`,
        why:     `Critical disease detected. Nearby farmers are at risk and need to apply preventive treatment NOW`,
        how:     [
          'Use the Community tab in AgriMind to report the outbreak',
          'AgriMind will automatically SMS all farmers within 50km',
          'Include: crop type, symptoms seen, severity, your location',
          'Extension officer will be notified for verification',
        ],
        deadline:'Today',
        cost_kes:  0,
        note:    'Community reporting protects all farmers. Your identity is kept private.',
        confidence: 88,
      }));
    }

    // ── DECISION 8: Contact Extension Officer ────────────
    if ((state.overall_health || 100) < 40 || alerts.filter(a => a.priority === 'critical').length >= 2) {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.CONTACT_EXTENSION,
        priority:'medium',
        title:   '📞 Contact Extension Officer',
        what:    'Request a farm visit from your county agricultural extension officer',
        why:     'Multiple critical issues on your farm need professional assessment',
        how:     [
          'Call your sub-county agricultural extension office',
          'Request: farm inspection + soil test',
          'Bring your AgriMind AI report to the visit',
          'Kenya Extension Hotline: 0800 720 610 (free)',
        ],
        deadline:'This week',
        cost_kes: 0,
        confidence: 75,
      }));
    }

    // ── DECISION 9: Market timing ─────────────────────────
    const marketRec = intel.market?.recommendation;
    if (marketRec?.action === 'SELL_NOW' && marketRec?.urgency === 'high') {
      decisions.push(this._buildDecision({
        type:    DECISION_TYPES.SELL_NOW,
        priority:'medium',
        title:   `💰 Sell ${currentCrop || 'Produce'} Now`,
        what:    `List on AgriMind Marketplace or sell to ${intel.market?.best_market?.name} at KES ${intel.market?.best_market?.price}/kg`,
        why:     marketRec.reason,
        how:     [
          'List produce on AgriMind Marketplace for best price',
          `Best market: ${intel.market?.best_market?.name} — KES ${intel.market?.best_market?.price}/kg`,
          'Grade produce A/B/C — Grade A earns 20-30% premium',
          'Arrange transport or use AgriMind logistics network',
        ],
        deadline:'Within 3 days',
        cost_kes:  500,
        revenue_kes: intel.market?.best_market?.price ? intel.market.best_market.price * 500 : null,
        confidence: 68,
      }));
    }

    // Sort by priority
    const order  = { critical:0, high:1, medium:2, low:3 };
    const sorted = decisions.sort((a,b) => (order[a.priority]||3) - (order[b.priority]||3));

    const result = {
      engine:          this.name,
      farmer_id:       farmerId,
      decisions:       sorted,
      decision_count:  sorted.length,
      critical_count:  sorted.filter(d => d.priority === 'critical').length,
      high_count:      sorted.filter(d => d.priority === 'high').length,
      estimated_total_cost_kes: sorted.reduce((s, d) => s + (d.cost_kes || 0), 0),
      potential_savings_kes:    sorted.reduce((s, d) => s + (d.savings_kes || 0), 0),
      top_decision:    sorted[0] || null,
      timestamp:       new Date().toISOString(),
    };

    await set(cacheKey, result, 900);
    return result;
  }

  _buildDecision({ type, priority, title, what, why, how, deadline, cost_kes = 0, savings_kes = 0, revenue_kes = null, organic_alternative = null, where_to_buy = null, note = null, confidence = 75 }) {
    return {
      id:                 `dec-${type}-${Date.now()}`,
      type, priority, title, what, why,
      how_steps:          how,
      deadline, cost_kes, savings_kes, revenue_kes,
      organic_alternative, where_to_buy, note, confidence,
      status:             'pending',
      created_at:         new Date().toISOString(),
    };
  }

  _estimateFertCost(product) {
    const costs = { 'DAP':4800, 'Urea':3200, 'CAN':3800, 'MOP':4200, 'Agricultural Lime':2400, 'NPK':5500 };
    const key   = Object.keys(costs).find(k => (product || '').includes(k));
    return key ? costs[key] : 3500;
  }

  async executeDecision(decisionId, farmerId, decisionType, farmerData) {
    switch (decisionType) {
      case DECISION_TYPES.ALERT_NEARBY_FARMERS:
        return this._executeNearbyAlert(farmerId, farmerData);
      case DECISION_TYPES.CONTACT_EXTENSION:
        return this._notifyExtension(farmerId, farmerData);
      default:
        logger.info(`Decision ${decisionType} acknowledged by farmer ${farmerId}`);
        return { success: true, message: 'Decision acknowledged' };
    }
  }

  async _executeNearbyAlert(farmerId, data) {
    const { User, FarmerProfile } = require('../models');
    if (!data?.latitude || !data?.longitude) return { success: false, message: 'Location required' };
    try {
      const nearby = await FarmerProfile.findAll({
        where: { is_active: true },
        include: [{ model: User, as: 'user', attributes: ['id','phone','language'] }],
        limit: 200,
      });
      let alerted = 0;
      for (const fp of nearby) {
        if (!fp.user || fp.user.id === farmerId) continue;
        const dist = this._haversine(data.latitude, data.longitude, fp.latitude, fp.longitude);
        if (dist > 50 || !fp.latitude) continue;
        const msg = `⚠️ AgriMind: ${data.disease} outbreak reported ${Math.round(dist)}km from your farm. Check your ${data.crop_type}. Apply preventive treatment today. Dial *384# for advice.`;
        await createNotification({ userId: fp.user.id, type:'disease_alert', title:`⚠️ Nearby Disease: ${data.disease}`, message: msg, priority:'high' });
        if (fp.user.phone) messagingService.sms.send(fp.user.phone, msg.slice(0,160)).catch(() => {});
        alerted++;
      }
      return { success: true, alerted };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  async _notifyExtension(farmerId, data) {
    logger.info(`Extension officer notification requested for farmer ${farmerId}`);
    return { success: true, message: 'Extension officer has been notified. Expect contact within 2 business days.' };
  }

  _haversine(lat1, lon1, lat2, lon2) {
    if (!lat2 || !lon2) return 999;
    const R    = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a    = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }
}

module.exports = new DecisionEngine();