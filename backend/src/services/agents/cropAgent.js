'use strict';
/**
 * Crop Agent — Layer 5 Specialist Agent
 * Expert in crop management, planting calendars,
 * variety selection, and agronomic practices
 */
const { get, set } = require('../../config/redis');
const dataLake = require('../dataLake.service');

const CROP_CALENDAR = {
  kenya: {
    maize: [
      { season: 'Long Rains', plant_months: [3, 4], harvest_months: [7, 8], variety: 'H614D, DK8031, PH4', notes: 'Best season. 90-120 days.' },
      { season: 'Short Rains', plant_months: [10, 11], harvest_months: [1, 2], variety: 'H614D, Pioneer 30G19', notes: 'Slightly lower yields. 90 days.' },
    ],
    tomato: [
      { season: 'Any', plant_months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], harvest_months: [], variety: 'Faulu F1, Tylka F1, Eden F1', notes: 'Year-round with irrigation. 75-90 days.' },
    ],
    beans: [
      { season: 'Short Rains', plant_months: [10, 11], harvest_months: [12, 1], variety: 'Rosecoco, Canadian Wonder, Lyamungu', notes: 'Good bean season. 60 days.' },
      { season: 'Long Rains', plant_months: [3, 4], harvest_months: [6, 7], variety: 'Rosecoco, Lyamungu', notes: '60 days.' },
    ],
    kale: [
      { season: 'Year-round', plant_months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], harvest_months: [], variety: 'Thousand Headed, Marrow Stem', notes: 'Harvest starts 45 days after transplanting.' },
    ],
    potato: [
      { season: 'Long Rains', plant_months: [2, 3], harvest_months: [5, 6, 7], variety: 'Shangi, Kenya Baraka, Tigoni', notes: 'Best yields. 90-120 days.' },
      { season: 'Short Rains', plant_months: [9, 10], harvest_months: [12, 1], variety: 'Shangi, Kenya Baraka', notes: '90-120 days.' },
    ],
    coffee: [
      { season: 'Perennial', plant_months: [3, 4, 10, 11], harvest_months: [10, 11, 12, 1, 2], variety: 'SL28, SL34, Ruiru 11, Batian', notes: 'Flowering 3-4 years. Annual harvest.' },
    ],
    cassava: [
      { season: 'Long Rains', plant_months: [3, 4, 5], harvest_months: [9, 10, 11, 12], variety: 'MM8, Migyera, Kibandameno', notes: '9-12 months to harvest. Drought tolerant.' },
    ],
  },
};

const VARIETY_RECOMMENDATIONS = {
  maize: {
    drought_tolerant: ['WEMA varieties (H513DE)', 'DH02', 'DUMA 43'],
    high_yield: ['Pioneer 30G19', 'DK8031', 'H614D'],
    disease_resistant: ['H614D (Streak resistant)', 'SEEDCO SC403'],
    short_season: ['DH04 (75 days)', 'Longe 10H (80 days)'],
  },
  tomato: {
    blight_resistant: ['Tylka F1', 'Rambo F1', 'Eden F1'],
    high_yield: ['Faulu F1', 'Kilele F1', 'Anna F1'],
    processing: ['Roma VF', 'Heinz 1370'],
    cherry: ['Sweet Million F1', 'Gardener\'s Delight'],
  },
  potato: {
    blight_resistant: ['Kenya Baraka', 'Tigoni', 'Sherekea'],
    high_yield: ['Shangi', 'Dutch Robjin', 'Markies'],
    drought_tolerant: ['Asante'],
  },
};

class CropAgent {
  constructor() {
    this.name = 'CropAgent';
    this.version = '1.0.0';
  }

  async analyze({ farmerId, county, cropType, sensorData = {}, weatherData = {}, question = null }) {
    const cacheKey = `agent:crop:${farmerId}:${cropType || 'all'}:${new Date().toISOString().split('T')[0]}`;
    const cached = await get(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const month = new Date().getMonth() + 1;
    const result = {
      agent: this.name,
      crop: cropType,
      planting_calendar: this._getCalendar(county, month),
      current_planting: this._currentPlantingAdvice(month, sensorData, weatherData, county),
      variety_recommendations: cropType ? this._getVarieties(cropType, sensorData, weatherData) : null,
      intercropping_options: cropType ? this._getIntercrops(cropType) : null,
      harvest_estimate: cropType ? this._estimateHarvest(cropType, sensorData) : null,
      agronomic_calendar: this._buildAgronomicCalendar(cropType, month),
      knowledge_notes: await this._getKnowledgeNotes(cropType),
      timestamp: new Date().toISOString(),
    };

    if (question) {
      result.question_answer = this._answerQuestion(question, cropType, sensorData, weatherData);
    }

    await set(cacheKey, result, 3600);
    return result;
  }

  _getCalendar(county, currentMonth) {
    const calendar = CROP_CALENDAR.kenya;
    const recommendations = [];
    
    for (const [crop, seasons] of Object.entries(calendar)) {
      for (const season of seasons) {
        if (season.plant_months.includes(currentMonth)) {
          recommendations.push({
            crop: crop,
            season: season.season,
            action: 'PLANT NOW',
            variety: season.variety,
            notes: season.notes,
            urgency: 'medium',
          });
        } else if (season.harvest_months.includes(currentMonth)) {
          recommendations.push({
            crop: crop,
            season: season.season,
            action: 'HARVEST NOW',
            variety: season.variety,
            notes: season.notes,
            urgency: 'high',
          });
        }
        const nextMonth = (currentMonth % 12) + 1;
        if (season.plant_months.includes(nextMonth)) {
          recommendations.push({
            crop: crop,
            season: season.season,
            action: 'PREPARE TO PLANT (next month)',
            variety: season.variety,
            notes: season.notes,
            urgency: 'low',
          });
        }
      }
    }
    return recommendations;
  }

  _currentPlantingAdvice(month, sensor, weather, county) {
    const temp = (weather && weather.current && weather.current.temp) || (sensor && sensor.air_temperature) || 24;
    const moisture = (sensor && sensor.soil_moisture) || 60;
    const rain48h = (weather && weather.totals && weather.totals.rain_next_48h) || 0;
    const advice = [];

    if (moisture >= 50 && moisture <= 80) {
      advice.push({ crop: 'Maize', action: 'Good conditions for planting', soil_ready: true });
    }
    if (temp >= 15 && temp <= 30) {
      advice.push({ crop: 'Tomato', action: 'Good transplanting conditions', soil_ready: true });
    }
    if (rain48h > 10) {
      advice.push({ crop: 'All', action: 'Good time to plant — rain coming', soil_ready: true });
    }
    if (moisture < 40) {
      advice.push({ crop: 'All', action: 'Wait — soil too dry for planting', soil_ready: false });
    }
    
    return {
      month: month,
      is_planting_season: advice.some(function(a) { return a.soil_ready; }),
      conditions: advice,
    };
  }

  _getVarieties(cropType, sensor, weather) {
    const crop = cropType.toLowerCase();
    const humid = (weather && weather.current && weather.current.humidity) || 65;
    const recs = VARIETY_RECOMMENDATIONS[crop] || {};
    const result = { crop: cropType, varieties: [] };

    if (recs.blight_resistant && humid > 70) {
      result.varieties.push({
        category: 'Disease Resistant (recommended for high humidity)',
        options: recs.blight_resistant,
        why: 'Current humidity ' + humid + '% increases fungal disease risk',
      });
    }
    if (recs.drought_tolerant && ((sensor && sensor.soil_moisture) || 60) < 40) {
      result.varieties.push({
        category: 'Drought Tolerant (recommended for dry conditions)',
        options: recs.drought_tolerant,
        why: 'Soil moisture low — drought tolerant varieties will perform better',
      });
    }
    if (recs.high_yield) {
      result.varieties.push({
        category: 'High Yield (standard conditions)',
        options: recs.high_yield,
        why: 'Good general performance in East Africa',
      });
    }
    return result;
  }

  _getIntercrops(cropType) {
    const intercropping = {
      maize: [
        { crop: 'Beans', benefit: 'Nitrogen fixation increases soil fertility. Reduces weeding costs. Extra income.', spacing: '1 bean plant between every 2 maize' },
        { crop: 'Desmodium', benefit: 'Push-pull technology repels Fall Armyworm and Striga. Fixes nitrogen.', spacing: '1 row Desmodium between 2 rows maize' },
        { crop: 'Pumpkin', benefit: 'Ground cover reduces weeds and moisture evaporation.', spacing: '1 pumpkin per 6m²' },
      ],
      tomato: [
        { crop: 'Basil', benefit: 'Natural pest repellent, especially for aphids and whitefly.', spacing: 'Plant every 3-4 tomato plants' },
        { crop: 'Marigold', benefit: 'Repels nematodes and whitefly. Attracts beneficial insects.', spacing: 'Border planting around tomato field' },
      ],
      beans: [
        { crop: 'Maize', benefit: 'Provides support for climbing beans. Complementary nutrient use.', spacing: 'Standard intercrop spacing' },
      ],
      kale: [
        { crop: 'Onion', benefit: 'Strong smell deters pests.', spacing: 'Alternate rows' },
      ],
    };
    const cropKey = cropType.toLowerCase();
    return intercropping[cropKey] || [];
  }

  _estimateHarvest(cropType, sensor) {
    const daysToCrop = { maize: 90, tomato: 75, beans: 60, kale: 45, potato: 100, cassava: 270 };
    const days = daysToCrop[cropType.toLowerCase()] || 90;
    const harvestDate = new Date(Date.now() + days * 86400000);
    return {
      crop: cropType,
      days_from_planting: days,
      estimated_harvest: harvestDate.toLocaleDateString('en-KE'),
      notes: 'If planted today, harvest expected around ' + harvestDate.toLocaleDateString('en-KE', { month: 'long', day: 'numeric', year: 'numeric' }),
    };
  }

  _buildAgronomicCalendar(cropType, currentMonth) {
    const events = [];
    if (!cropType) {
      return events;
    }
    const crop = cropType.toLowerCase();
    const activities = {
      maize: [
        { week: 1, activity: 'Land preparation — deep plow, apply basal fertilizer (DAP 50kg/ha)' },
        { week: 2, activity: 'Planting — 75cm x 25cm spacing, 2 seeds per hole, cover with soil' },
        { week: 3, activity: 'Germination check — replant missing hills' },
        { week: 4, activity: '1st weeding — remove all weeds before knee-height stage' },
        { week: 5, activity: 'Scout for Fall Armyworm in whorls. Apply pesticide if >20% affected' },
        { week: 6, activity: 'Top-dress CAN fertilizer 50kg/ha at knee height. Weed again.' },
        { week: 8, activity: 'Scout for streak virus (yellow streaking on leaves). Rogue infected plants.' },
        { week: 12, activity: 'Tasseling/silking — critical water stage. Irrigate if dry.' },
        { week: 14, activity: 'Physiological maturity — husks turning brown. Check moisture.' },
        { week: 16, activity: 'HARVEST when grain moisture <20%. Dry to <13.5% for storage.' },
      ],
    };
    const cropActivities = activities[crop];
    if (cropActivities) {
      for (let i = 0; i < cropActivities.length; i++) {
        const e = cropActivities[i];
        events.push({
          week: e.week,
          activity: e.activity,
          target_date: new Date(Date.now() + e.week * 7 * 86400000).toLocaleDateString('en-KE'),
        });
      }
    }
    return events;
  }

  async _getKnowledgeNotes(cropType) {
    if (!cropType) {
      return [];
    }
    try {
      const results = await dataLake.searchKnowledge(cropType, { crop_type: cropType });
      return results;
    } catch (err) {
      return [];
    }
  }

  _answerQuestion(question, cropType, sensor, weather) {
    const q = question.toLowerCase();
    if (q.includes('plant') || q.includes('when')) {
      const month = new Date().getMonth() + 1;
      const calendar = CROP_CALENDAR.kenya[cropType ? cropType.toLowerCase() : ''];
      if (calendar) {
        const current = calendar.find(function(s) { return s.plant_months.includes(month); });
        if (current) {
          return 'Now is a good time to plant ' + cropType + ' — ' + current.season + '. Recommended variety: ' + current.variety;
        }
        return 'This is not the ideal planting time for ' + cropType + '. Check the planting calendar for optimal timing.';
      }
    }
    if (q.includes('variety') || q.includes('seed')) {
      const varieties = VARIETY_RECOMMENDATIONS[cropType ? cropType.toLowerCase() : ''];
      if (varieties && varieties.high_yield) {
        return 'Recommended high-yield varieties for ' + cropType + ': ' + varieties.high_yield.join(', ');
      }
    }
    return 'Please use the AgriMind AI chat for detailed crop advice on ' + (cropType || 'your crops') + '.';
  }
}

module.exports = new CropAgent();