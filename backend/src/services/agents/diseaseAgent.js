'use strict';
/**
 * Disease Agent — Specialist AI Agent
 * Predicts disease outbreaks 7 days ahead
 * Uses weather + soil + history to predict
 */
const { get, set } = require('../../config/redis');
const logger = require('../../utils/logger');

class DiseaseAgent {
  constructor() {
    this.name    = 'DiseaseAgent';
    this.version = '1.0.0';
  }

  async analyze({ weatherData, sensorData, cropType, farmerId, county }) {
    const cacheKey = `agent:disease:${farmerId}:${cropType || 'all'}`;
    const cached   = await get(cacheKey);
    if (cached) return { ...cached, cached: true };

    const result = this._runDiseaseAnalysis(weatherData, sensorData, cropType, county);
    await set(cacheKey, result, 900); // 15min cache
    return result;
  }

  _runDiseaseAnalysis(weather, sensor, cropType, county) {
    const humidity = weather?.current?.humidity || sensor?.air_humidity || 65;
    const temp     = weather?.current?.temp     || sensor?.air_temperature || 24;
    const rain     = weather?.totals?.rain_next_24h || 0;
    const soil_ph  = sensor?.soil_ph || 6.5;

    const threats = [];

    // ── Late Blight ────────────────────────────────────
    if (!cropType || ['tomato','potato'].includes(cropType.toLowerCase())) {
      const risk  = this._lateBlight(temp, humidity, rain);
      if (risk.score >= 4) threats.push(risk);
    }

    // ── Fall Armyworm ──────────────────────────────────
    if (!cropType || ['maize','sorghum','rice'].includes(cropType.toLowerCase())) {
      const risk = this._fallArmyworm(temp, humidity);
      if (risk.score >= 3) threats.push(risk);
    }

    // ── Powdery Mildew ─────────────────────────────────
    if (!cropType || ['tomato','beans','kale','cucumber'].includes(cropType?.toLowerCase() || '')) {
      const risk = this._powderyMildew(temp, humidity);
      if (risk.score >= 3) threats.push(risk);
    }

    // ── Cassava Mosaic ─────────────────────────────────
    if (!cropType || cropType.toLowerCase() === 'cassava') {
      const risk = this._cassavaMosaic(temp, humidity);
      if (risk.score >= 2) threats.push(risk);
    }

    // ── Root Rot (waterlogged soil) ────────────────────
    if ((sensor?.soil_moisture || 0) > 85) {
      threats.push({
        disease: 'Root Rot / Pythium',
        score: 7, risk_level: 'high',
        probability_pct: 72,
        expected_days: 3,
        affected_crops: ['Tomato','Maize','Beans','Potato'],
        action: 'Improve drainage immediately. Stop all irrigation.',
        product: 'Metalaxyl drench',
        reason: `Soil waterlogged at ${sensor.soil_moisture}%`,
        organic: 'Improve drainage + Trichoderma soil drench',
      });
    }

    // Overall disease pressure score
    const maxScore = threats.length ? Math.max(...threats.map(t => t.score)) : 0;

    // 7-day outbreak prediction
    const outbreakForecast = this._forecastOutbreak(weather?.forecast || [], cropType);

    return {
      agent: this.name,
      overall_risk: maxScore >= 7 ? 'critical' : maxScore >= 5 ? 'high' : maxScore >= 3 ? 'medium' : 'low',
      overall_score: maxScore,
      threats: threats.sort((a,b) => b.score - a.score),
      outbreak_forecast: outbreakForecast,
      conditions_summary: { humidity, temp, rain_24h: rain },
      community_reports_nearby: 0, // TODO: pull from community_disease_reports
      preventive_actions: this._preventiveActions(threats),
      timestamp: new Date().toISOString(),
    };
  }

  _lateBlight(temp, humidity, rain) {
    let score = 0;
    if (humidity > 90) score += 4;
    else if (humidity > 80) score += 3;
    else if (humidity > 70) score += 2;
    if (temp >= 12 && temp <= 18) score += 3;
    else if (temp >= 18 && temp <= 25) score += 2;
    if (rain > 10) score += 3;
    else if (rain > 5) score += 2;
    const probability = Math.min(95, score * 12);
    return {
      disease: 'Late Blight (Phytophthora infestans)',
      score: Math.min(score, 10),
      risk_level: score >= 7 ? 'critical' : score >= 5 ? 'high' : score >= 3 ? 'medium' : 'low',
      probability_pct: probability,
      expected_days: score >= 7 ? 1 : score >= 5 ? 3 : 5,
      affected_crops: ['Tomato', 'Potato'],
      action: 'Apply copper oxychloride 2.5g/L IMMEDIATELY. Remove infected tissue.',
      product: 'Copper Oxychloride / Ridomil Gold MZ',
      organic: 'Copper hydroxide spray + remove infected leaves',
      reason: `Humidity ${humidity}%, Temp ${temp}°C — ideal Late Blight conditions`,
      severity: 'critical',
    };
  }

  _fallArmyworm(temp, humidity) {
    let score = 0;
    if (temp >= 25 && temp <= 30) score += 4;
    else if (temp >= 20 && temp <= 35) score += 2;
    if (humidity < 60) score += 2;
    if (humidity < 40) score += 1;
    return {
      disease: 'Fall Armyworm (Spodoptera frugiperda)',
      score: Math.min(score, 10),
      risk_level: score >= 6 ? 'high' : score >= 3 ? 'medium' : 'low',
      probability_pct: Math.min(85, score * 11),
      expected_days: 2,
      affected_crops: ['Maize', 'Sorghum', 'Rice'],
      action: 'Scout maize whorls for frass. Apply Coragen 60ml/20L if >20% affected.',
      product: 'Coragen (Chlorantraniliprole)',
      organic: 'Neem oil 5ml/L + Bt (Bacillus thuringiensis) spray',
      reason: `Temperature ${temp}°C optimal for FAW development`,
      severity: 'high',
    };
  }

  _powderyMildew(temp, humidity) {
    let score = 0;
    if (humidity >= 50 && humidity <= 70) score += 3;
    if (temp >= 20 && temp <= 30) score += 3;
    return {
      disease: 'Powdery Mildew',
      score: Math.min(score, 10),
      risk_level: score >= 5 ? 'medium' : 'low',
      probability_pct: Math.min(70, score * 10),
      expected_days: 4,
      affected_crops: ['Tomato','Beans','Kale','Cucumber'],
      action: 'Apply sulfur-based fungicide or potassium bicarbonate spray.',
      product: 'Sulphur dust / Kumulus DF',
      organic: 'Potassium bicarbonate 5g/L or diluted milk spray',
      reason: 'Warm dry conditions favour powdery mildew',
      severity: 'medium',
    };
  }

  _cassavaMosaic(temp, humidity) {
    const score = temp > 25 && humidity > 60 ? 5 : 2;
    return {
      disease: 'Cassava Mosaic Disease (CMD)',
      score,
      risk_level: 'medium',
      probability_pct: 45,
      expected_days: 14,
      affected_crops: ['Cassava'],
      action: 'Control whitefly vectors. Use certified disease-free cuttings.',
      product: 'Imidacloprid for whitefly control',
      organic: 'Yellow sticky traps + neem oil spray',
      reason: 'Warm humid conditions favour whitefly vector population',
      severity: 'high',
    };
  }

  _forecastOutbreak(forecast, cropType) {
    return forecast.slice(0, 7).map((day, i) => {
      const risk = this._calcDayRisk(day.temp, day.humidity, day.rain_mm);
      return {
        day: i + 1,
        date: day.time,
        risk_level: risk >= 7 ? 'critical' : risk >= 5 ? 'high' : risk >= 3 ? 'medium' : 'low',
        risk_score: risk,
        main_threat: risk >= 5 ? 'Late Blight' : risk >= 3 ? 'Monitor closely' : 'Low risk',
        spray_recommended: risk >= 5,
      };
    });
  }

  _calcDayRisk(temp, humidity, rain) {
    let s = 0;
    if (humidity > 80) s += 3;
    else if (humidity > 70) s += 2;
    if (temp >= 15 && temp <= 25) s += 2;
    if (rain > 5) s += 2;
    return Math.min(s, 10);
  }

  _preventiveActions(threats) {
    if (!threats.length) return ['Continue regular scouting every 3 days', 'Maintain good crop spacing for airflow'];
    const actions = [];
    if (threats.some(t => t.disease.includes('Blight'))) {
      actions.push('Apply preventive copper fungicide every 7 days during high-risk period');
      actions.push('Switch to drip irrigation — avoid overhead watering');
    }
    if (threats.some(t => t.disease.includes('Armyworm'))) {
      actions.push('Set up pheromone traps (1 per acre) for early detection');
      actions.push('Scout crop whorls every morning at 6 AM');
    }
    actions.push('Keep detailed records of disease occurrence for pattern learning');
    return actions;
  }
}

module.exports = new DiseaseAgent();