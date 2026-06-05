'use strict';
/**
 * AgriMind Prediction Engine — Layer 7
 * Predicts FUTURE outcomes using historical data + current conditions
 * "What WILL happen?"
 */
const { get, set } = require('../../config/redis');
const logger = require('../../utils/logger');

class PredictionEngine {
  constructor() {
    this.name    = 'PredictionEngine';
    this.version = '1.0.0';
  }

  async predict({
    farmerId, cropType, sensorData, weatherData,
    diseaseRisk, pestRisk, historicalYields,
  }) {
    const cacheKey = `prediction:${farmerId}:${cropType || 'farm'}`;
    const cached   = await get(cacheKey);
    if (cached) return { ...cached, cached: true };

    const result = this._runPredictions({
      farmerId, cropType, sensorData, weatherData,
      diseaseRisk, pestRisk, historicalYields,
    });
    await set(cacheKey, result, 1800);
    return result;
  }

  _runPredictions({ farmerId, cropType, sensorData, weatherData, diseaseRisk, pestRisk, historicalYields }) {
    const predictions = {
      disease_outbreak: this._predictDiseaseOutbreak(sensorData, weatherData, diseaseRisk),
      pest_attack:      this._predictPestAttack(sensorData, weatherData, pestRisk),
      yield:            this._predictYield(sensorData, weatherData, cropType, historicalYields),
      water_shortage:   this._predictWaterShortage(sensorData, weatherData),
      market_window:    this._predictBestMarketWindow(cropType, weatherData),
      harvest_timing:   this._predictOptimalHarvest(sensorData, weatherData, cropType),
    };

    // Overall farm risk score
    const riskScores = [
      predictions.disease_outbreak.probability_pct,
      predictions.pest_attack.probability_pct,
      (100 - predictions.yield.confidence_pct),
      predictions.water_shortage.probability_pct,
    ];
    const overallRisk = Math.round(riskScores.reduce((a,b) => a+b,0) / riskScores.length);

    return {
      engine:      this.name,
      farm_id:     farmerId,
      crop:        cropType,
      predictions,
      overall_risk_pct: overallRisk,
      risk_level:  overallRisk >= 70 ? 'critical' : overallRisk >= 50 ? 'high' : overallRisk >= 30 ? 'medium' : 'low',
      example_output: {
        farm_id:         farmerId,
        disease_risk_pct: predictions.disease_outbreak.probability_pct,
        expected_in_days: predictions.disease_outbreak.expected_in_days,
        confidence:       predictions.disease_outbreak.confidence_pct,
      },
      top_priority_action: this._topPriorityAction(predictions),
      timestamp: new Date().toISOString(),
    };
  }

  _predictDiseaseOutbreak(sensor, weather, currentRisk) {
    const humidity = weather?.current?.humidity || sensor?.air_humidity || 65;
    const temp     = weather?.current?.temp     || sensor?.air_temperature || 24;
    const rain48h  = weather?.totals?.rain_next_48h || 0;

    // Base probability from current risk
    let probability = currentRisk?.overall_score ? currentRisk.overall_score * 10 : 40;

    // Adjust for forecast rain
    if (rain48h > 20) probability += 20;
    else if (rain48h > 10) probability += 10;

    // Adjust for humidity trend
    if (humidity > 80) probability += 15;

    probability = Math.min(probability, 97);

    return {
      event:           'Disease Outbreak',
      probability_pct: Math.round(probability),
      expected_in_days: probability >= 70 ? 1 : probability >= 50 ? 3 : 7,
      confidence_pct:  72,
      main_disease:    humidity > 75 && temp < 25 ? 'Late Blight' : 'Early Blight',
      preventive_window_hours: probability >= 70 ? 24 : 72,
      action: probability >= 70
        ? 'URGENT: Apply copper fungicide within 24 hours'
        : probability >= 50
          ? 'Apply preventive fungicide within 3 days'
          : 'Monitor daily — conditions may worsen',
    };
  }

  _predictPestAttack(sensor, weather, currentRisk) {
    const temp    = weather?.current?.temp || sensor?.air_temperature || 24;
    const humidity = weather?.current?.humidity || sensor?.air_humidity || 65;
    let probability = currentRisk?.overall_risk === 'high' ? 65 : currentRisk?.overall_risk === 'medium' ? 40 : 20;
    if (temp >= 25 && temp <= 30) probability += 20;
    probability = Math.min(probability, 92);
    return {
      event:           'Pest Attack',
      probability_pct: Math.round(probability),
      expected_in_days: probability >= 60 ? 2 : 5,
      confidence_pct:  65,
      main_pest:       temp >= 25 ? 'Fall Armyworm' : 'Aphids',
      action: probability >= 60
        ? 'Scout fields immediately. Treat if >20% plants affected'
        : 'Set pheromone traps and check traps daily',
    };
  }

  _predictYield(sensor, weather, cropType, history) {
    const moisture    = sensor?.soil_moisture || 60;
    const ph          = sensor?.soil_ph || 6.5;
    const nitrogen    = sensor?.nitrogen || 60;
    const baseYield   = { maize:3.5, tomato:18, potato:12, beans:1.5, kale:8, cassava:14 };
    const base        = baseYield[cropType?.toLowerCase()] || 4;

    let modifier = 1.0;
    if (moisture < 40) modifier -= 0.25;
    else if (moisture > 80) modifier -= 0.10;
    if (ph < 5.5 || ph > 7.5) modifier -= 0.20;
    if (nitrogen < 30) modifier -= 0.20;
    else if (nitrogen > 60) modifier += 0.10;

    const predicted = parseFloat((base * modifier).toFixed(2));
    const variance  = parseFloat((predicted * 0.15).toFixed(2));

    return {
      event:             'Yield Forecast',
      predicted_t_per_ha: predicted,
      range_min:         parseFloat((predicted - variance).toFixed(2)),
      range_max:         parseFloat((predicted + variance).toFixed(2)),
      confidence_pct:    70,
      vs_regional_avg:   Math.round((predicted / base - 1) * 100),
      limiting_factors:  this._identifyLimitingFactors(moisture, ph, nitrogen),
      improvement_potential_pct: Math.round((1 - modifier) * 100),
      action: modifier < 0.7
        ? 'Significant yield risk — address soil and water issues immediately'
        : modifier < 0.9
          ? 'Moderate yield risk — correct identified deficiencies'
          : 'Good yield outlook — maintain current practices',
    };
  }

  _predictWaterShortage(sensor, weather) {
    const moisture   = sensor?.soil_moisture || 60;
    const rain48h    = weather?.totals?.rain_next_48h || 0;
    const evapRate   = (weather?.current?.temp || 24) > 30 ? 0.6 : 0.4; // cm/day
    const daysToEmpty = moisture > 0 ? Math.floor((moisture - 30) / (evapRate * 10)) : 0;
    const probability = daysToEmpty <= 1 ? 90 : daysToEmpty <= 3 ? 60 : daysToEmpty <= 7 ? 30 : 10;
    return {
      event:           'Water Shortage',
      probability_pct: Math.max(0, Math.round(probability - (rain48h > 10 ? 20 : 0))),
      expected_in_days: daysToEmpty,
      confidence_pct:  75,
      current_moisture_pct: moisture,
      estimated_days_to_critical: Math.max(0, daysToEmpty),
      action: daysToEmpty <= 1
        ? 'CRITICAL: Irrigate immediately'
        : daysToEmpty <= 3
          ? 'Irrigate within 24 hours'
          : 'Monitor — irrigate if no rain in 3 days',
    };
  }

  _predictBestMarketWindow(cropType, weather) {
    const crop = cropType?.toLowerCase() || 'maize';
    const windows = {
      maize:  { days_to_best:14, reason:'Prices rising — peak expected in 2 weeks', action:'Hold if you have storage' },
      tomato: { days_to_best:0,  reason:'Prices falling — sell now',                action:'Sell within 48 hours' },
      beans:  { days_to_best:0,  reason:'Strong demand — sell now',                 action:'List on AgriMind Marketplace today' },
      default:{ days_to_best:7,  reason:'Normal market conditions',                 action:'Sell when ready' },
    };
    return { event:'Optimal Selling Window', ...(windows[crop] || windows.default), confidence_pct:60 };
  }

  _predictOptimalHarvest(sensor, weather, cropType) {
    const temp = weather?.current?.temp || 24;
    const rain = weather?.totals?.rain_next_48h || 0;
    const harvestSafe = rain < 5 && temp >= 18 && temp <= 32;
    return {
      event:        'Optimal Harvest Window',
      harvest_now:  harvestSafe,
      best_window:  harvestSafe ? 'Next 48 hours — good harvest weather' : `Wait ${rain > 5 ? '3-4 days after rain' : 'for temperature to stabilize'}`,
      avoid_harvest: rain > 20 ? 'Heavy rain forecast — avoid harvest' : null,
      post_harvest_note: 'Dry produce to <13.5% moisture before storage',
      confidence_pct: 65,
    };
  }

  _identifyLimitingFactors(moisture, ph, nitrogen) {
    const factors = [];
    if (moisture < 40) factors.push('Low soil moisture — water stress');
    if (ph < 5.5) factors.push('Acidic soil — apply lime');
    if (ph > 7.5) factors.push('Alkaline soil — apply sulfur');
    if (nitrogen < 30) factors.push('Nitrogen deficiency — apply fertilizer');
    if (!factors.length) factors.push('No major limiting factors identified');
    return factors;
  }

  _topPriorityAction(predictions) {
    const all = Object.values(predictions)
      .filter(p => p.probability_pct >= 60 || p.harvest_now === false)
      .sort((a,b) => (b.probability_pct||0) - (a.probability_pct||0));
    return all[0]?.action || 'Continue regular monitoring and scouting';
  }
}

module.exports = new PredictionEngine();