'use strict';
/**
 * Weather Agent — Specialist AI Agent
 * Responsible for all weather intelligence
 * Runs independently, feeds into AgriMind Core
 */
const axios  = require('axios');
const { get, set } = require('../../config/redis');
const logger = require('../../utils/logger');

const API_KEY = process.env.OPENWEATHER_API_KEY;

class WeatherAgent {
  constructor() {
    this.name    = 'WeatherAgent';
    this.version = '1.0.0';
  }

  // ── Fetch current + 5-day forecast ────────────────────
  async analyze({ latitude, longitude, city = 'Nakuru', country = 'KE' }) {
    const cacheKey = `agent:weather:${latitude || city}:${longitude || ''}`;
    const cached   = await get(cacheKey);
    if (cached) return { ...cached, cached: true };

    const result = await this._fetchWeather(latitude, longitude, city, country);
    await set(cacheKey, result, 1800); // 30min cache
    return result;
  }

  async _fetchWeather(lat, lon, city, country) {
    if (!API_KEY) return this._mockWeather(city);
    try {
      const params = lat && lon
        ? `lat=${lat}&lon=${lon}`
        : `q=${city},${country}`;
      const [cur, fore] = await Promise.all([
        axios.get(`https://api.openweathermap.org/data/2.5/weather?${params}&appid=${API_KEY}&units=metric`),
        axios.get(`https://api.openweathermap.org/data/2.5/forecast?${params}&appid=${API_KEY}&units=metric&cnt=40`),
      ]);

      const c   = cur.data;
      const hum = c.main.humidity;
      const tmp = c.main.temp;

      // Disease risk scoring from weather conditions
      const diseaseRiskScore = this._calcDiseaseRisk(tmp, hum, c.rain?.['1h'] || 0);

      // Spray window assessment
      const sprayWindow = this._assessSprayWindow(tmp, hum, c.wind?.speed || 0);

      // 5-day farming summary
      const forecast = fore.data.list.slice(0, 8).map(f => ({
        time:        new Date(f.dt * 1000).toISOString(),
        temp:        Math.round(f.main.temp),
        humidity:    f.main.humidity,
        rain_mm:     f.rain?.['3h'] || 0,
        wind_kmh:    Math.round(f.wind.speed * 3.6),
        description: f.weather[0]?.description,
        spray_safe:  f.wind.speed < 5 && f.main.humidity < 80,
        disease_risk: this._calcDiseaseRisk(f.main.temp, f.main.humidity, f.rain?.['3h'] || 0),
      }));

      const totalRain48h = forecast.slice(0,3).reduce((s,f) => s + f.rain_mm, 0);

      return {
        agent: this.name,
        location: { city: c.name, country: c.sys.country, lat: c.coord.lat, lon: c.coord.lon },
        current: {
          temp: Math.round(tmp), humidity: hum,
          wind_speed_kmh: Math.round((c.wind?.speed || 0) * 3.6),
          description: c.weather[0]?.description,
          clouds: c.clouds?.all,
          pressure_hpa: c.main.pressure,
          visibility_km: Math.round((c.visibility || 10000) / 1000),
          rain_1h: c.rain?.['1h'] || 0,
          feels_like: Math.round(c.main.feels_like),
        },
        disease_risk: {
          score: diseaseRiskScore,
          level: diseaseRiskScore >= 7 ? 'critical' : diseaseRiskScore >= 5 ? 'high' : diseaseRiskScore >= 3 ? 'medium' : 'low',
          main_threat: this._identifyMainThreat(tmp, hum),
        },
        spray_window: sprayWindow,
        forecast,
        totals: {
          rain_next_24h: forecast.slice(0,3).reduce((s,f) => s+f.rain_mm, 0),
          rain_next_48h: totalRain48h,
          max_temp_24h:  Math.max(...forecast.slice(0,3).map(f => f.temp)),
          min_temp_24h:  Math.min(...forecast.slice(0,3).map(f => f.temp)),
        },
        recommendations: this._generateWeatherRecs(tmp, hum, c.wind?.speed || 0, totalRain48h),
        timestamp: new Date().toISOString(),
      };
    } catch (e) {
      logger.warn(`WeatherAgent API failed: ${e.message} — using mock`);
      return this._mockWeather(city);
    }
  }

  _calcDiseaseRisk(temp, humidity, rain) {
    let score = 0;
    if (humidity > 85) score += 3;
    else if (humidity > 75) score += 2;
    else if (humidity > 65) score += 1;
    if (temp >= 15 && temp <= 25) score += 2;
    else if (temp >= 10 && temp <= 30) score += 1;
    if (rain > 10) score += 3;
    else if (rain > 5) score += 2;
    else if (rain > 0) score += 1;
    return Math.min(score, 10);
  }

  _assessSprayWindow(temp, humidity, windSpeed) {
    const windKmh = windSpeed * 3.6;
    return {
      is_safe: windKmh < 15 && humidity < 85 && temp < 32,
      wind_ok: windKmh < 15,
      humidity_ok: humidity < 85,
      temp_ok: temp < 32,
      best_time: temp < 22 ? '6:00–9:00 AM' : '4:00–6:00 PM',
      notes: windKmh >= 15
        ? `Too windy (${Math.round(windKmh)} km/h). Wait for calm conditions.`
        : humidity >= 85
          ? 'Humidity too high — spray may not dry properly. Risk of fungal spread.'
          : 'Good spray window. Apply pesticide/fungicide now.',
    };
  }

  _identifyMainThreat(temp, humidity) {
    if (humidity > 80 && temp >= 15 && temp <= 25) return 'Late Blight risk';
    if (humidity > 85 && temp >= 17 && temp <= 23) return 'Gray Mold risk';
    if (temp > 30 && humidity < 40) return 'Drought + Whitefly risk';
    if (temp >= 25 && temp <= 30) return 'Fall Armyworm activity';
    return 'Low disease risk';
  }

  _generateWeatherRecs(temp, humidity, wind, rain48h) {
    const recs = [];
    if (humidity > 75) recs.push({ urgency:'high',   action:'Apply preventive copper fungicide within 24 hours', reason:`Humidity ${humidity}% elevates late blight risk` });
    if (rain48h > 20)  recs.push({ urgency:'medium', action:'Postpone all fertilizer application until after rain', reason:`${Math.round(rain48h)}mm rain expected — fertilizer will wash away` });
    if (wind * 3.6 > 15) recs.push({ urgency:'medium', action:'Avoid all spraying operations today', reason:`Wind speed ${Math.round(wind*3.6)} km/h — above safe spray threshold` });
    if (temp > 32)     recs.push({ urgency:'high',   action:'Irrigate early morning. Apply mulch if not done.', reason:`High temperature ${Math.round(temp)}°C increases water stress` });
    if (temp < 10)     recs.push({ urgency:'high',   action:'Cover frost-sensitive crops tonight', reason:`Temperature dropping to ${Math.round(temp)}°C` });
    if (!recs.length)  recs.push({ urgency:'low', action:'Good farming weather. Proceed with scheduled activities.', reason:'Weather conditions within normal range' });
    return recs;
  }

  _mockWeather(city) {
    return {
      agent: this.name, cached: false, mock: true,
      location: { city, country: 'KE', lat: -0.3031, lon: 36.08 },
      current: { temp:24, humidity:74, wind_speed_kmh:12, description:'partly cloudy', rain_1h:0, feels_like:23 },
      disease_risk: { score:5, level:'high', main_threat:'Late Blight risk' },
      spray_window: { is_safe:true, best_time:'6:00–9:00 AM', notes:'Good spray window' },
      forecast: Array.from({length:5},(_,i) => ({ time:new Date(Date.now()+(i+1)*86400000).toISOString(), temp:22+i, humidity:70+i, rain_mm:i===1?6:0, spray_safe:i!==1 })),
      totals: { rain_next_24h:0, rain_next_48h:6, max_temp_24h:26, min_temp_24h:18 },
      recommendations: [{ urgency:'high', action:'Apply preventive copper fungicide', reason:'Humidity 74% — Late Blight conditions active' }],
      timestamp: new Date().toISOString(),
    };
  }
}

module.exports = new WeatherAgent();