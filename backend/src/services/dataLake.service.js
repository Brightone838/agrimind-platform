'use strict';
/**
 * AgriMind Data Lake Service — Layer 3: Memory
 * Manages all 9 memory stores
 * "The Machine Remembers Everything"
 */
const { sequelize } = require('../config/database');
const { get, set } = require('../config/redis');
const logger = require('../utils/logger');

class DataLakeService {
  // ── MEMORY STORE 1: Save weather to history ────────────
  async saveWeatherHistory(locationKey, weatherData, county = null) {
    try {
      const { current, location } = weatherData;
      if (!current || !locationKey) return;
      const today = new Date().toISOString().split('T')[0];
      const hour  = new Date().getHours();
      await sequelize.query(`
        INSERT INTO weather_history
          (location_key, county, latitude, longitude, recorded_date, recorded_hour,
           temp_c, humidity_pct, wind_speed_kmh, rainfall_mm, pressure_hpa, description,
           disease_risk_score, disease_risk_level, blight_risk, armyworm_risk, drought_risk, source)
        VALUES
          (:loc, :county, :lat, :lon, :date, :hour,
           :temp, :hum, :wind, :rain, :pressure, :desc,
           :risk_score, :risk_level, :blight, :armyworm, :drought, 'openweather')
        ON CONFLICT (location_key, recorded_date, recorded_hour) DO UPDATE SET
          temp_c = EXCLUDED.temp_c, humidity_pct = EXCLUDED.humidity_pct,
          rainfall_mm = EXCLUDED.rainfall_mm, disease_risk_score = EXCLUDED.disease_risk_score
      `, {
        replacements: {
          loc:      locationKey,
          county:   county || location?.city,
          lat:      location?.lat,
          lon:      location?.lon,
          date:     today,
          hour,
          temp:     current.temp,
          hum:      current.humidity,
          wind:     current.wind_speed_kmh,
          rain:     current.rain_1h || 0,
          pressure: current.pressure_hpa,
          desc:     current.description,
          risk_score: weatherData.disease_risk?.score || 0,
          risk_level: weatherData.disease_risk?.level || 'low',
          blight:   (weatherData.disease_risk?.score || 0) >= 5,
          armyworm: current.temp >= 25 && current.temp <= 30,
          drought:  current.humidity < 40 && (!current.rain_1h || current.rain_1h === 0),
        },
      });
    } catch (e) {
      logger.error('DataLake saveWeather error:', e.message);
    }
  }

  // ── MEMORY STORE 2: Save disease detection to history ──
  async saveDiseaseHistory(detection, sensorData = {}, weather = {}) {
    try {
      if (!detection?.detected_disease_id) return;
      const today = new Date().toISOString().split('T')[0];
      await sequelize.query(`
        INSERT INTO disease_history
          (detection_id, farmer_id, crop_type, disease_name, disease_class,
           severity, confidence_pct, humidity_pct, temperature_c, rainfall_24h_mm,
           soil_ph, soil_moisture_pct, month_of_year, year, source, detection_date)
        VALUES
          (:det_id, :farmer_id, :crop_type, :disease_name, :disease_class,
           :severity, :confidence, :humidity, :temp, :rain,
           :ph, :moisture, :month, :year, 'ai_detection', :date)
        ON CONFLICT DO NOTHING
      `, {
        replacements: {
          det_id:       detection.id,
          farmer_id:    detection.farmer_id,
          crop_type:    detection.crop_type,
          disease_name: detection.disease?.name || 'Unknown',
          disease_class: detection.ai_result?.predictions?.[0]?.class_name,
          severity:     detection.disease?.severity,
          confidence:   detection.confidence_score,
          humidity:     weather?.current?.humidity || sensorData?.air_humidity,
          temp:         weather?.current?.temp     || sensorData?.air_temperature,
          rain:         weather?.totals?.rain_next_24h || 0,
          ph:           sensorData?.soil_ph,
          moisture:     sensorData?.soil_moisture,
          month:        new Date().getMonth() + 1,
          year:         new Date().getFullYear(),
          date:         today,
        },
      });
    } catch (e) {
      logger.error('DataLake saveDiseaseHistory error:', e.message);
    }
  }

  // ── MEMORY STORE 3: Save crop performance record ───────
  async saveCropPerformance(farmerId, performanceData) {
    try {
      const {
        crop_type, variety, season, planting_date, harvest_date,
        area_ha, yield_kg, revenue_kes, input_cost_kes, county,
        diseases, ai_assisted, sale_price_kes_per_kg,
      } = performanceData;

      const yield_kg_per_ha = area_ha && yield_kg ? yield_kg / area_ha : null;
      const profit_kes      = revenue_kes && input_cost_kes ? revenue_kes - input_cost_kes : null;
      const roi_pct         = input_cost_kes > 0 ? ((profit_kes / input_cost_kes) * 100) : null;
      const year            = new Date().getFullYear();

      const [result] = await sequelize.query(`
        INSERT INTO crop_performance
          (farmer_id, county, crop_type, variety, season, planting_date, harvest_date,
           area_ha, yield_kg, yield_kg_per_ha, revenue_kes, input_cost_kes,
           profit_kes, roi_pct, sale_price_kes_per_kg, disease_incidence,
           disease_names, ai_assisted, year, created_at)
        VALUES
          (:farmer_id, :county, :crop_type, :variety, :season, :planting_date, :harvest_date,
           :area_ha, :yield_kg, :yield_kg_per_ha, :revenue_kes, :input_cost_kes,
           :profit_kes, :roi_pct, :sale_price, :disease_incidence,
           :disease_names, :ai_assisted, :year, NOW())
        RETURNING id
      `, {
        replacements: {
          farmer_id: farmerId, county, crop_type, variety: variety || null,
          season: season || null, planting_date: planting_date || null,
          harvest_date: harvest_date || null, area_ha, yield_kg,
          yield_kg_per_ha, revenue_kes, input_cost_kes, profit_kes, roi_pct,
          sale_price: sale_price_kes_per_kg || null,
          disease_incidence: !!(diseases?.length),
          disease_names: diseases?.length ? `{${diseases.join(',')}}` : '{}',
          ai_assisted: ai_assisted !== false, year,
        },
      });
      return result[0]?.id;
    } catch (e) {
      logger.error('DataLake saveCropPerformance error:', e.message);
      return null;
    }
  }

  // ── MEMORY STORE 4: Save soil reading to data lake ─────
  async saveSoilData(farmerId, soilData, fieldName = null, county = null) {
    try {
      const today = new Date().toISOString().split('T')[0];
      const fertility = this._calcFertilityScore(soilData);
      await sequelize.query(`
        INSERT INTO soil_data_lake
          (farmer_id, field_name, county, latitude, longitude,
           ph, nitrogen_ppm, phosphorus_ppm, potassium_ppm,
           organic_matter_pct, moisture_pct, temperature_c, ec_us_cm,
           fertility_score, ph_status, nitrogen_status, phosphorus_status,
           ai_recommendations, reading_date, year, source)
        VALUES
          (:farmer_id, :field_name, :county, :lat, :lon,
           :ph, :n, :p, :k,
           :om, :moisture, :temp, :ec,
           :fertility, :ph_status, :n_status, :p_status,
           :recs, :date, :year, 'sensor')
        ON CONFLICT DO NOTHING
      `, {
        replacements: {
          farmer_id: farmerId, field_name: fieldName, county,
          lat: soilData.latitude, lon: soilData.longitude,
          ph: soilData.soil_ph, n: soilData.nitrogen, p: soilData.phosphorus, k: soilData.potassium,
          om: soilData.organic_matter, moisture: soilData.soil_moisture,
          temp: soilData.soil_temperature, ec: soilData.ec,
          fertility, ph_status: fertility.ph_status, n_status: fertility.n_status, p_status: fertility.p_status,
          recs: JSON.stringify(fertility.recommendations),
          date: today, year: new Date().getFullYear(),
        },
      });
    } catch (e) {
      logger.error('DataLake saveSoilData error:', e.message);
    }
  }

  // ── MEMORY STORE 5: Save market price trend ────────────
  async saveMarketTrend(cropType, marketName, priceData) {
    try {
      const today = new Date().toISOString().split('T')[0];
      await sequelize.query(`
        INSERT INTO market_trends
          (crop_type, market_name, county, price_kes_per_kg, quality_grade,
           trend_direction, month_of_year, year, recorded_date, source)
        VALUES
          (:crop, :market, :county, :price, :grade,
           :trend, :month, :year, :date, :source)
        ON CONFLICT DO NOTHING
      `, {
        replacements: {
          crop:   cropType, market: marketName,
          county: priceData.county || marketName,
          price:  priceData.price_kes_per_kg,
          grade:  priceData.quality_grade || 'A',
          trend:  priceData.trend_direction || 'stable',
          month:  new Date().getMonth() + 1,
          year:   new Date().getFullYear(),
          date:   today,
          source: priceData.source || 'farmer_report',
        },
      });
    } catch (e) {
      logger.error('DataLake saveMarketTrend error:', e.message);
    }
  }

  // ── MEMORY STORE 7: Save AI learning signal ────────────
  async saveLearningSignal(signalType, prediction, actual, inputFeatures, meta = {}) {
    try {
      const was_correct = this._isCorrect(prediction, actual, signalType);
      const error_pct   = this._calcError(prediction.value, actual.value);
      await sequelize.query(`
        INSERT INTO ai_learning_signals
          (signal_type, crop_type, county, season, prediction_made,
           predicted_value, prediction_confidence, actual_outcome, actual_value,
           was_correct, accuracy_error_pct, input_features, farmer_id, intervention_id)
        VALUES
          (:type, :crop, :county, :season, :prediction,
           :pred_val, :confidence, :actual_outcome, :actual_val,
           :correct, :error_pct, :features, :farmer_id, :intervention_id)
      `, {
        replacements: {
          type:            signalType,
          crop:            meta.crop_type || null,
          county:          meta.county    || null,
          season:          meta.season    || null,
          prediction:      prediction.text,
          pred_val:        prediction.value,
          confidence:      prediction.confidence,
          actual_outcome:  actual.text,
          actual_val:      actual.value,
          correct:         was_correct,
          error_pct:       error_pct,
          features:        JSON.stringify(inputFeatures),
          farmer_id:       meta.farmer_id       || null,
          intervention_id: meta.intervention_id || null,
        },
      });
    } catch (e) {
      logger.error('DataLake saveLearningSignal error:', e.message);
    }
  }

  // ── MEMORY STORE 8: Create/update sensor daily summary ─
  async aggregateDailySensorSummary(deviceId, farmerId, date = null) {
    try {
      const summaryDate = date || new Date().toISOString().split('T')[0];
      const startOfDay  = `${summaryDate} 00:00:00`;
      const endOfDay    = `${summaryDate} 23:59:59`;
      const [summary]   = await sequelize.query(`
        SELECT
          COUNT(*) as reading_count,
          AVG(soil_moisture) as avg_soil_moisture, MIN(soil_moisture) as min_soil_moisture, MAX(soil_moisture) as max_soil_moisture,
          AVG(soil_ph) as avg_soil_ph, AVG(soil_temperature) as avg_soil_temp,
          AVG(nitrogen) as avg_n, AVG(phosphorus) as avg_p, AVG(potassium) as avg_k, AVG(ec) as avg_ec,
          AVG(air_temperature) as avg_air_temp, MIN(air_temperature) as min_air_temp, MAX(air_temperature) as max_air_temp,
          AVG(air_humidity) as avg_humidity, MAX(air_humidity) as max_humidity,
          SUM(rainfall) as total_rain, AVG(wind_speed) as avg_wind
        FROM sensor_readings
        WHERE device_id = :device_id AND recorded_at BETWEEN :start AND :end
      `, { replacements: { device_id: deviceId, start: startOfDay, end: endOfDay }, type: sequelize.QueryTypes.SELECT });

      if (parseInt(summary.reading_count) === 0) return;

      await sequelize.query(`
        INSERT INTO sensor_daily_summaries
          (device_id, farmer_id, summary_date, reading_count,
           avg_soil_moisture, min_soil_moisture, max_soil_moisture,
           avg_soil_ph, avg_soil_temp_c, avg_nitrogen_ppm, avg_phosphorus_ppm,
           avg_potassium_ppm, avg_ec_us_cm, avg_air_temp_c, min_air_temp_c,
           max_air_temp_c, avg_humidity_pct, max_humidity_pct,
           total_rainfall_mm, avg_wind_speed_kmh)
        VALUES
          (:device_id, :farmer_id, :date, :count,
           :avg_sm, :min_sm, :max_sm,
           :avg_ph, :avg_st, :avg_n, :avg_p,
           :avg_k, :avg_ec, :avg_at, :min_at,
           :max_at, :avg_hum, :max_hum,
           :total_rain, :avg_wind)
        ON CONFLICT (device_id, summary_date) DO UPDATE SET
          avg_soil_moisture = EXCLUDED.avg_soil_moisture,
          avg_humidity_pct  = EXCLUDED.avg_humidity_pct,
          reading_count     = EXCLUDED.reading_count
      `, {
        replacements: {
          device_id: deviceId, farmer_id: farmerId, date: summaryDate,
          count:   parseInt(summary.reading_count),
          avg_sm:  summary.avg_soil_moisture, min_sm: summary.min_soil_moisture, max_sm: summary.max_soil_moisture,
          avg_ph:  summary.avg_soil_ph, avg_st: summary.avg_soil_temp,
          avg_n:   summary.avg_n,  avg_p: summary.avg_p, avg_k: summary.avg_k, avg_ec: summary.avg_ec,
          avg_at:  summary.avg_air_temp, min_at: summary.min_air_temp, max_at: summary.max_air_temp,
          avg_hum: summary.avg_humidity, max_hum: summary.max_humidity,
          total_rain: summary.total_rain || 0, avg_wind: summary.avg_wind,
        },
      });
    } catch (e) {
      logger.error('DataLake aggregateDailySensor error:', e.message);
    }
  }

  // ── MEMORY STORE 9: Knowledge base search ─────────────
  async searchKnowledge(query, filters = {}) {
    const cacheKey = `kb:search:${query}:${JSON.stringify(filters)}`;
    const cached   = await get(cacheKey);
    if (cached) return cached;

    try {
      const conditions = ['is_active = TRUE'];
      const params     = { query };

      if (filters.category)  { conditions.push('category = :category');      params.category  = filters.category; }
      if (filters.crop_type) { conditions.push(':crop_type = ANY(crop_types)'); params.crop_type = filters.crop_type; }
      if (filters.disease)   { conditions.push(':disease = ANY(disease_names)'); params.disease = filters.disease; }

      const where = conditions.join(' AND ');
      const results = await sequelize.query(`
        SELECT id, title, category, summary_en, summary_sw, crop_types, disease_names,
               treatments, organic_controls, chemical_controls, source, confidence_score,
               helpful_count, view_count,
               ts_rank(search_vector, plainto_tsquery('english', :query)) as relevance
        FROM knowledge_base
        WHERE ${where}
          AND (search_vector @@ plainto_tsquery('english', :query) OR title ILIKE '%' || :query || '%')
        ORDER BY relevance DESC, confidence_score DESC, helpful_count DESC
        LIMIT 10
      `, { replacements: params, type: sequelize.QueryTypes.SELECT });

      if (results.length) {
        await sequelize.query('UPDATE knowledge_base SET ai_retrieval_count = ai_retrieval_count + 1 WHERE id = ANY(:ids)', {
          replacements: { ids: results.map(r => r.id) },
        });
      }

      await set(cacheKey, results, 3600);
      return results;
    } catch (e) {
      logger.error('DataLake searchKnowledge error:', e.message);
      return [];
    }
  }

  async getKnowledgeBySymptoms(symptoms = [], cropType = null) {
    try {
      const results = await sequelize.query(`
        SELECT id, title, category, summary_en, content_en, treatments, organic_controls, chemical_controls
        FROM knowledge_base
        WHERE is_active = TRUE
          AND (:crop_type IS NULL OR :crop_type = ANY(crop_types))
          AND symptoms && :symptoms
        ORDER BY confidence_score DESC
        LIMIT 5
      `, {
        replacements: { crop_type: cropType, symptoms: `{${symptoms.join(',')}}` },
        type: sequelize.QueryTypes.SELECT,
      });
      return results;
    } catch (e) {
      logger.error('DataLake getKnowledgeBySymptoms error:', e.message);
      return [];
    }
  }

  // ── ANALYTICS: Get insights from data lake ─────────────
  async getWeatherPatterns(locationKey, months = 12) {
    const cacheKey = `dl:weather_patterns:${locationKey}`;
    const cached   = await get(cacheKey);
    if (cached) return cached;
    try {
      const patterns = await sequelize.query(`
        SELECT
          month_of_year, COUNT(*) records,
          AVG(temp_c) avg_temp, AVG(humidity_pct) avg_humidity,
          SUM(rainfall_mm) total_rain, AVG(disease_risk_score) avg_disease_risk,
          SUM(CASE WHEN blight_risk THEN 1 ELSE 0 END)::float / COUNT(*) blight_probability,
          SUM(CASE WHEN drought_risk THEN 1 ELSE 0 END)::float / COUNT(*) drought_probability
        FROM weather_history
        WHERE location_key = :loc AND recorded_date >= NOW() - INTERVAL ':months months'
        GROUP BY month_of_year
        ORDER BY month_of_year
      `, { replacements: { loc: locationKey, months }, type: sequelize.QueryTypes.SELECT });
      await set(cacheKey, patterns, 86400);
      return patterns;
    } catch (e) {
      logger.error('DataLake getWeatherPatterns error:', e.message);
      return [];
    }
  }

  async getDiseasePatterns(county, cropType = null) {
    const cacheKey = `dl:disease_patterns:${county}:${cropType || 'all'}`;
    const cached   = await get(cacheKey);
    if (cached) return cached;
    try {
      const patterns = await sequelize.query(`
        SELECT disease_name, crop_type, severity,
               COUNT(*) occurrence_count, AVG(humidity_pct) avg_humidity,
               AVG(temperature_c) avg_temp, month_of_year,
               MAX(detection_date) last_seen
        FROM disease_history
        WHERE county = :county
          ${cropType ? 'AND crop_type = :crop_type' : ''}
          AND detection_date >= NOW() - INTERVAL '2 years'
        GROUP BY disease_name, crop_type, severity, month_of_year
        ORDER BY occurrence_count DESC
        LIMIT 20
      `, { replacements: { county, crop_type: cropType }, type: sequelize.QueryTypes.SELECT });
      await set(cacheKey, patterns, 3600);
      return patterns;
    } catch (e) {
      logger.error('DataLake getDiseasePatterns error:', e.message);
      return [];
    }
  }

  async getMarketTrends(cropType, months = 6) {
    const cacheKey = `dl:market_trends:${cropType}:${months}m`;
    const cached   = await get(cacheKey);
    if (cached) return cached;
    try {
      const trends = await sequelize.query(`
        SELECT market_name, AVG(price_kes_per_kg) avg_price,
               MIN(price_kes_per_kg) min_price, MAX(price_kes_per_kg) max_price,
               month_of_year, COUNT(*) data_points
        FROM market_trends
        WHERE crop_type = :crop_type
          AND recorded_date >= NOW() - INTERVAL ':months months'
        GROUP BY market_name, month_of_year
        ORDER BY month_of_year, avg_price DESC
      `, { replacements: { crop_type: cropType, months }, type: sequelize.QueryTypes.SELECT });
      await set(cacheKey, trends, 3600);
      return trends;
    } catch (e) {
      logger.error('DataLake getMarketTrends error:', e.message);
      return [];
    }
  }

  async getFarmerMemory(farmerId) {
    const cacheKey = `dl:farmer_memory:${farmerId}`;
    const cached   = await get(cacheKey);
    if (cached) return cached;
    try {
      const [crops, soil, diseases, market, yields] = await Promise.all([
        sequelize.query(`SELECT crop_type, COUNT(*) seasons, AVG(yield_kg_per_ha) avg_yield, AVG(roi_pct) avg_roi FROM crop_performance WHERE farmer_id=:fid GROUP BY crop_type ORDER BY avg_yield DESC LIMIT 5`, { replacements:{ fid:farmerId }, type:sequelize.QueryTypes.SELECT }),
        sequelize.query(`SELECT AVG(ph) avg_ph, AVG(nitrogen_ppm) avg_n, AVG(phosphorus_ppm) avg_p, AVG(potassium_ppm) avg_k, AVG(fertility_score) avg_fertility FROM soil_data_lake WHERE farmer_id=:fid AND reading_date >= NOW()-INTERVAL '6 months'`, { replacements:{ fid:farmerId }, type:sequelize.QueryTypes.SELECT }),
        sequelize.query(`SELECT disease_name, crop_type, COUNT(*) occurrences FROM disease_history WHERE farmer_id=:fid GROUP BY disease_name, crop_type ORDER BY occurrences DESC LIMIT 5`, { replacements:{ fid:farmerId }, type:sequelize.QueryTypes.SELECT }),
        sequelize.query(`SELECT crop_type, AVG(price_kes_per_kg) avg_recent_price FROM market_trends WHERE recorded_date >= NOW()-INTERVAL '30 days' GROUP BY crop_type`, { type:sequelize.QueryTypes.SELECT }),
        sequelize.query(`SELECT SUM(yield_kg) total_yield, SUM(revenue_kes) total_revenue, SUM(profit_kes) total_profit FROM crop_performance WHERE farmer_id=:fid AND year=:year`, { replacements:{ fid:farmerId, year:new Date().getFullYear() }, type:sequelize.QueryTypes.SELECT }),
      ]);
      const memory = {
        best_crops:     crops,
        soil_health:    soil[0] || {},
        disease_history: diseases,
        market_prices:  market,
        ytd_performance: yields[0] || {},
        retrieved_at:   new Date().toISOString(),
      };
      await set(cacheKey, memory, 1800);
      return memory;
    } catch (e) {
      logger.error('DataLake getFarmerMemory error:', e.message);
      return {};
    }
  }

  async refreshMaterializedViews() {
    try {
      await sequelize.query('REFRESH MATERIALIZED VIEW CONCURRENTLY disease_outbreak_patterns');
      await sequelize.query('REFRESH MATERIALIZED VIEW CONCURRENTLY regional_crop_benchmarks');
      await sequelize.query('REFRESH MATERIALIZED VIEW CONCURRENTLY market_price_analysis');
      logger.info('Materialized views refreshed');
    } catch (e) {
      logger.error('refreshMaterializedViews error:', e.message);
    }
  }

  // ── Helpers ───────────────────────────────────────────
  _calcFertilityScore(soil) {
    let score = 100;
    const recs = [];
    const ph   = soil.soil_ph || soil.ph;
    const n    = soil.nitrogen;
    const p    = soil.phosphorus;
    const k    = soil.potassium;

    let ph_status = 'optimal', n_status = 'adequate', p_status = 'adequate';
    if (ph) {
      if (ph < 5.5)      { score -= 20; ph_status = 'very_acidic';  recs.push({ type:'ph', action:'Apply lime 2t/ha' }); }
      else if (ph < 6.0) { score -= 8;  ph_status = 'acidic'; }
      else if (ph > 7.5) { score -= 10; ph_status = 'alkaline'; recs.push({ type:'ph', action:'Apply sulfur 200kg/ha' }); }
    }
    if (n) {
      if (n < 20) { score -= 25; n_status = 'critical'; recs.push({ type:'nitrogen', action:'Apply urea 50kg/ha urgently' }); }
      else if (n < 40) { score -= 12; n_status = 'low'; recs.push({ type:'nitrogen', action:'Apply CAN 100kg/ha' }); }
    }
    if (p) {
      if (p < 15) { score -= 20; p_status = 'critical'; recs.push({ type:'phosphorus', action:'Apply DAP 100kg/ha + foliar MAP 5g/L' }); }
      else if (p < 30) { score -= 8; p_status = 'low'; recs.push({ type:'phosphorus', action:'Apply DAP 50kg/ha at planting' }); }
    }
    return { score: Math.max(0, score), ph_status, n_status, p_status, recommendations: recs };
  }

  _isCorrect(prediction, actual, type) {
    if (!actual.value && actual.value !== false) return null;
    if (type === 'disease_prediction') return prediction.probability >= 50 === (actual.occurred === true);
    if (type === 'irrigation_rec')     return Math.abs((prediction.value||0) - (actual.value||0)) < 500;
    if (type === 'yield_forecast')     return Math.abs(((prediction.value||0)-(actual.value||0))/(actual.value||1)) < 0.2;
    return null;
  }

  _calcError(predicted, actual) {
    if (!predicted || !actual) return null;
    return parseFloat((Math.abs(predicted - actual) / actual * 100).toFixed(2));
  }
}

const dataLakeService = new DataLakeService();
module.exports = dataLakeService;