'use strict';
/**
 * AgriMind Core — Layer 6: Central Reasoning Engine
 * THE MACHINE — fuses ALL 7 specialist agents in parallel
 * Produces unified intelligence + saves to Data Lake (Layer 3)
 * "Fusion • Correlation • Context • Reasoning"
 */
const logger = require('../utils/logger');
const { get, set } = require('../config/redis');
const dataLake = require('./dataLake.service');

const weatherAgent   = require('./agents/weatherAgent');
const diseaseAgent   = require('./agents/diseaseAgent');
const marketAgent    = require('./agents/marketAgent');
const cropAgent      = require('./agents/cropAgent');
const financeAgent   = require('./agents/financeAgent');
const researchAgent  = require('./agents/researchAgent');
const predictionEngine = require('./agents/predictionEngine');
const { runFullAnalysis } = require('./aiDecision.service');

class AgriMindCore {
  constructor() {
    this.name    = 'AgriMindCore';
    this.version = '3.0.0';
  }

  async runFullIntelligence({
    farmerId, farmerProfile = {}, sensorData = {},
    cropType, latitude, longitude, city,
    requestedBy = 'system', forceRefresh = false,
  }) {
    const cacheKey = `core:v3:${farmerId}:${cropType || 'all'}`;
    if (!forceRefresh) {
      const cached = await get(cacheKey);
      if (cached) return { ...cached, cached: true };
    }

    const t0       = Date.now();
    const location = city || farmerProfile?.farm_location?.split(',')[0] || 'Nakuru';
    const county   = farmerProfile?.farm_location?.split(',')[1]?.trim() || location;

    logger.info(`AgriMind Core v3: farmer=${farmerId} crop=${cropType} location=${location}`);

    // ── STEP 1: Run ALL 7 agents in PARALLEL ─────────────
    const [
      weatherRes, marketRes, cropRes, financeRes, researchRes,
    ] = await Promise.allSettled([
      weatherAgent.analyze({ latitude, longitude, city: location }),
      marketAgent.analyze({ cropType, farmerLocation: location }),
      cropAgent.analyze({ farmerId, county, cropType, sensorData }),
      financeAgent.analyze({ farmerId, cropType, area_ha: parseFloat(farmerProfile?.farm_size_ha) || 1 }),
      researchAgent.analyze({ cropType, county }),
    ]);

    const weather  = weatherRes.status   === 'fulfilled' ? weatherRes.value   : this._mockWeather(location);
    const market   = marketRes.status    === 'fulfilled' ? marketRes.value    : {};
    const crop     = cropRes.status      === 'fulfilled' ? cropRes.value      : {};
    const finance  = financeRes.status   === 'fulfilled' ? financeRes.value   : {};
    const research = researchRes.status  === 'fulfilled' ? researchRes.value  : {};

    // ── STEP 2: Disease + Pest agents (use weather output) ─
    const [diseaseRes] = await Promise.allSettled([
      diseaseAgent.analyze({ weatherData: weather, sensorData, cropType, farmerId, county }),
    ]);
    const disease = diseaseRes.status === 'fulfilled' ? diseaseRes.value : { threats:[], overall_risk:'low', overall_score:0 };

    // ── STEP 3: Legacy soil/irrigation/pest/climate analysis
    const legacy = runFullAnalysis(
      sensorData,
      { rain_24h: weather?.totals?.rain_next_24h || 0, forecast_rain_mm: weather?.totals?.rain_next_48h || 0 },
      farmerId, cropType
    );

    // ── STEP 4: Prediction Engine ─────────────────────────
    const [predRes] = await Promise.allSettled([
      predictionEngine.predict({ farmerId, cropType, sensorData, weatherData: weather, diseaseRisk: disease, pestRisk: legacy.pest_risk, historicalYields: [] }),
    ]);
    const predictions = predRes.status === 'fulfilled' ? predRes.value : { predictions:{}, overall_risk_pct:30 };

    // ── STEP 5: Retrieve farmer memory from Data Lake ─────
    const farmerMemory = await dataLake.getFarmerMemory(farmerId).catch(() => ({}));

    // ── STEP 6: Correlate all signals ─────────────────────
    const correlation = this._correlate(weather, disease, legacy, predictions, sensorData, farmerMemory);

    // ── STEP 7: Build unified action plan ─────────────────
    const actionPlan = this._buildActionPlan(correlation, legacy, disease, predictions, market, crop, finance);

    // ── STEP 8: Build all alerts ───────────────────────────
    const alerts = this._buildAlerts(disease, legacy, weather, predictions, crop);

    // ── STEP 9: Compose final intelligence report ─────────
    const elapsed = Date.now() - t0;
    const report  = {
      meta: {
        engine: this.name, version: this.version,
        farmer_id: farmerId, crop: cropType,
        processing_time_ms: elapsed,
        agents: ['WeatherAgent','DiseaseAgent','MarketAgent','CropAgent','FinanceAgent','ResearchAgent','PredictionEngine'],
        timestamp: new Date().toISOString(),
      },
      state: {
        overall_health:    correlation.farm_health_score,
        health_label:      correlation.health_label,
        critical_issues:   correlation.critical_issues,
        opportunities:     correlation.opportunities,
        risk_level:        predictions.risk_level || 'medium',
      },
      intelligence: {
        weather, disease, market, crop, finance, research,
        soil:     legacy.soil_analysis,
        irrigation: legacy.irrigation,
        pest:     legacy.pest_risk,
        climate:  legacy.climate,
        crop_suitability: legacy.crop_suitability?.slice(0,5),
        farmer_memory: farmerMemory,
      },
      predictions:       predictions.predictions || {},
      overall_risk_pct:  predictions.overall_risk_pct || 30,
      action_plan:       actionPlan,
      alerts,
      narrative:         this._buildNarrative(correlation, legacy, disease, predictions, weather, cropType),
      learning: {
        feedback_requested: true,
        questions: ['Did you follow the recommendation?','What was the outcome?','Was the AI correct?'],
      },
    };

    // ── STEP 10: Save to Data Lake (async, non-blocking) ──
    this._saveToDataLake(farmerId, weather, sensorData, disease, report, county).catch(e => logger.error('DataLake save error:', e.message));

    await set(cacheKey, report, 900);
    logger.info(`AgriMind Core v3 complete: ${elapsed}ms health=${correlation.farm_health_score}% alerts=${alerts.length}`);
    return report;
  }

  _correlate(weather, disease, legacy, predictions, sensor, memory) {
    let healthScore = 100;
    const critical  = [];
    const opportunities = [];

    if (disease.overall_score >= 7)      { healthScore -= 30; critical.push(`🚨 CRITICAL: ${disease.threats?.[0]?.disease || 'Disease'} threat — act within 24h`); }
    else if (disease.overall_score >= 5) { healthScore -= 15; critical.push(`⚠️ HIGH disease risk: ${disease.threats?.[0]?.disease || 'Disease'} — apply preventive treatment`); }

    if (legacy.irrigation?.urgency === 'critical') { healthScore -= 25; critical.push('💧 CRITICAL: Soil moisture dangerously low — irrigate immediately'); }
    else if (legacy.irrigation?.urgency === 'high') { healthScore -= 10; critical.push('💧 Irrigation needed within 12 hours'); }

    if ((legacy.soil_analysis?.overall_fertility || 100) < 40) { healthScore -= 20; critical.push('🧪 Very low soil fertility — nutrient correction required urgently'); }
    else if ((legacy.soil_analysis?.overall_fertility || 100) < 60) { healthScore -= 10; critical.push('🧪 Low soil fertility — fertilization recommended this week'); }

    if (legacy.pest_risk?.risk_level === 'high') { healthScore -= 15; critical.push(`🐛 HIGH pest pressure: ${legacy.pest_risk.threats?.[0]?.pest || 'Scout fields'}`); }

    if (weather?.disease_risk?.level === 'critical') { healthScore -= 10; critical.push('🌡️ Weather conditions critical for disease — spray window open today'); }

    if (predictions?.predictions?.market_window?.days_to_best === 0)    opportunities.push(`💰 Strong market prices now — good time to sell ${legacy.crop_suitability?.[0]?.crop || 'crops'}`);
    if (predictions?.predictions?.harvest_timing?.harvest_now)          opportunities.push('🌾 Optimal harvest weather window open this week');
    if (memory?.best_crops?.[0]?.avg_roi > 40)                          opportunities.push(`📈 Your best ROI crop: ${memory.best_crops[0].crop_type} (${memory.best_crops[0].avg_roi}% ROI average)`);
    if ((legacy.crop_suitability?.[0]?.score || 0) >= 85)               opportunities.push(`🌱 Excellent growing conditions for ${legacy.crop_suitability[0].crop} (${legacy.crop_suitability[0].score}/100)`);

    return {
      farm_health_score: Math.max(0, Math.round(healthScore)),
      health_label: healthScore >= 80 ? '🟢 Excellent' : healthScore >= 60 ? '🟡 Good' : healthScore >= 40 ? '🟠 Needs Attention' : '🔴 Critical',
      critical_issues: critical,
      opportunities,
    };
  }

  _buildActionPlan(corr, legacy, disease, predictions, market, crop, finance) {
    const actions = [];
    const addAction = (cat, urgency, action, reason, source, product = null) => {
      actions.push({ step: actions.length + 1, category: cat, urgency, action, reason, source, ...(product && { product }) });
    };

    disease.threats?.slice(0,2).forEach(t => {
      if (t.score >= 5) addAction('disease', t.risk_level, t.action, t.reason, 'Disease Agent', t.product);
    });

    if (legacy.irrigation?.needed) addAction('irrigation', legacy.irrigation.urgency, legacy.irrigation.recommendation, legacy.irrigation.reason, 'Irrigation Analyzer');

    if (legacy.soil_analysis?.corrections?.length) {
      const top = legacy.soil_analysis.corrections.find(c => c.urgency === 'high');
      if (top) addAction('soil', 'high', top.action, `Soil fertility ${legacy.soil_analysis.overall_fertility}/100`, 'Soil Analyzer', top.product);
    }

    legacy.pest_risk?.threats?.slice(0,1).forEach(t => {
      if (t.level === 'high') addAction('pest', 'high', t.action, t.reason, 'Pest Analyzer', t.product);
    });

    if (market?.recommendation?.action === 'SELL_NOW') addAction('market', 'medium', `Sell now at ${market.best_market?.name} — KES ${market.best_market?.price}/kg`, market.recommendation.reason, 'Market Agent');

    if (predictions?.predictions?.harvest_timing?.harvest_now) addAction('harvest', 'medium', predictions.predictions.harvest_timing.best_window, 'Optimal harvest weather', 'Prediction Engine');

    if (crop?.current_planting?.is_planting_season && crop?.current_planting?.conditions?.[0]) {
      const c = crop.current_planting.conditions[0];
      if (c.soil_ready) addAction('planting', 'low', `Good time to plant ${c.crop}`, 'Planting season + conditions favorable', 'Crop Agent');
    }

    if (finance?.profitability && finance.profitability.roi_pct < 10) addAction('finance', 'medium', 'Review crop choice — current expected ROI is low', `Expected ROI: ${finance.profitability.roi_pct}%`, 'Finance Agent');

    const order = { critical:0, high:1, medium:2, low:3 };
    return actions.sort((a,b) => (order[a.urgency]||3) - (order[b.urgency]||3));
  }

  _buildAlerts(disease, legacy, weather, predictions, crop) {
    const alerts = [];
    disease.threats?.forEach(t => {
      if (t.score >= 5) alerts.push({ type:'disease', priority:t.risk_level, title:`🦠 ${t.disease}`, message:t.action, expected_days:t.expected_days, source:'Disease Agent', product:t.product });
    });
    if (legacy.irrigation?.urgency === 'critical') alerts.push({ type:'irrigation', priority:'critical', title:'💧 CRITICAL: Irrigate NOW', message:legacy.irrigation.recommendation, source:'Irrigation Analyzer' });
    if (legacy.pest_risk?.risk_level === 'high')   alerts.push({ type:'pest', priority:'high', title:`🐛 ${legacy.pest_risk.threats?.[0]?.pest || 'Pest Alert'}`, message:legacy.pest_risk.threats?.[0]?.action, source:'Pest Analyzer' });
    weather?.recommendations?.filter(r => r.urgency === 'high').forEach(r => alerts.push({ type:'weather', priority:'high', title:'🌡️ Weather Alert', message:r.action, source:'Weather Agent' }));
    if ((predictions?.overall_risk_pct || 0) >= 70) alerts.push({ type:'prediction', priority:'high', title:'⚠️ High Risk Predicted', message:predictions.top_priority_action || 'Take preventive action now', source:'Prediction Engine' });
    const order = { critical:0, high:1, medium:2, low:3 };
    return alerts.sort((a,b) => (order[a.priority]||3) - (order[b.priority]||3));
  }

  _buildNarrative(corr, legacy, disease, predictions, weather, cropType) {
    const parts = [];
    parts.push(`Farm Health: ${corr.health_label} (${corr.farm_health_score}/100)`);
    if (corr.critical_issues.length) parts.push(`Priority: ${corr.critical_issues[0]}`);
    if (disease.overall_risk !== 'low') parts.push(`Disease: ${disease.overall_risk.toUpperCase()} risk — ${disease.threats?.[0]?.disease || 'monitor closely'}`);
    const temp = weather?.current?.temp;
    const hum  = weather?.current?.humidity;
    if (temp && hum) parts.push(`Weather: ${temp}°C, ${hum}% humidity`);
    if (corr.opportunities.length) parts.push(`Opportunity: ${corr.opportunities[0]}`);
    return parts.join(' | ');
  }

  async _saveToDataLake(farmerId, weather, sensor, disease, report, county) {
    if (weather?.current) await dataLake.saveWeatherHistory(`${county?.toLowerCase().replace(/\s/g,'-')}-ke`, weather, county);
    if (sensor && Object.keys(sensor).length > 3) await dataLake.saveSoilData(farmerId, sensor, null, county);
    disease?.threats?.forEach(async t => {
      if (t.score >= 5) {
        await dataLake.saveDiseaseHistory(
          { farmer_id: farmerId, crop_type: report.meta.crop || 'unknown', confidence_score: t.probability_pct, disease: { name: t.disease, severity: t.severity }, id: null },
          sensor, weather
        );
      }
    });
  }

  _mockWeather(city) {
    return { current:{ temp:24, humidity:74, wind_speed_kmh:12, description:'partly cloudy', rain_1h:0 }, totals:{ rain_next_24h:0, rain_next_48h:6 }, disease_risk:{ level:'medium', score:5 }, recommendations:[], location:{ city } };
  }
}

module.exports = new AgriMindCore();