'use strict';
/**
 * AgriAI — Smart Farm AI Decision Engine
 * Combines sensor data + weather + historical patterns to produce
 * intelligent, actionable farming recommendations.
 */

const logger = require('../utils/logger');

// ── CROP DATABASE ─────────────────────────────────────────
const CROP_DB = {
  maize:    { name:'Maize',    icon:'🌽', ph:[5.8,7.0], moisture:[50,80], temp:[18,32], nitrogen:'high',   drainage:'moderate',  water_mm_week:25, season:'long_rains',  days_to_harvest:90  },
  tomato:   { name:'Tomato',   icon:'🍅', ph:[6.0,7.0], moisture:[60,80], temp:[18,29], nitrogen:'medium', drainage:'good',      water_mm_week:30, season:'any',         days_to_harvest:75,  fungal_risk:'high' },
  beans:    { name:'Beans',    icon:'🫘', ph:[6.0,7.5], moisture:[50,70], temp:[16,27], nitrogen:'low',    drainage:'good',      water_mm_week:20, season:'short_rains', days_to_harvest:60  },
  kale:     { name:'Kale',     icon:'🥦', ph:[5.5,7.0], moisture:[55,75], temp:[10,25], nitrogen:'high',   drainage:'moderate',  water_mm_week:22, season:'any',         days_to_harvest:45  },
  potato:   { name:'Potato',   icon:'🥔', ph:[5.0,6.5], moisture:[60,80], temp:[12,22], nitrogen:'medium', drainage:'excellent', water_mm_week:35, season:'cool',        days_to_harvest:100, fungal_risk:'high' },
  cassava:  { name:'Cassava',  icon:'🥕', ph:[5.5,7.0], moisture:[30,60], temp:[20,35], nitrogen:'low',    drainage:'good',      water_mm_week:15, season:'any',         days_to_harvest:270, drought_tolerant:true },
  sorghum:  { name:'Sorghum',  icon:'🌾', ph:[5.5,7.5], moisture:[30,65], temp:[20,38], nitrogen:'medium', drainage:'moderate',  water_mm_week:18, season:'any',         days_to_harvest:100, drought_tolerant:true },
  rice:     { name:'Rice',     icon:'🍚', ph:[5.5,7.0], moisture:[80,100],temp:[22,35], nitrogen:'high',   drainage:'poor',      water_mm_week:50, season:'long_rains',  days_to_harvest:120 },
  coffee:   { name:'Coffee',   icon:'☕', ph:[6.0,6.5], moisture:[55,70], temp:[15,24], nitrogen:'medium', drainage:'good',      water_mm_week:20, season:'perennial',   days_to_harvest:365 },
  avocado:  { name:'Avocado',  icon:'🥑', ph:[5.5,7.0], moisture:[50,70], temp:[20,30], nitrogen:'medium', drainage:'excellent', water_mm_week:25, season:'perennial',   days_to_harvest:365 },
  onion:    { name:'Onion',    icon:'🧅', ph:[6.0,7.0], moisture:[50,70], temp:[15,25], nitrogen:'medium', drainage:'good',      water_mm_week:20, season:'cool',        days_to_harvest:90  },
  spinach:  { name:'Spinach',  icon:'🥬', ph:[6.0,7.5], moisture:[60,80], temp:[10,20], nitrogen:'high',   drainage:'good',      water_mm_week:22, season:'cool',        days_to_harvest:40  },
};

// ── FERTILIZER DATABASE ───────────────────────────────────
const FERTILIZER_DB = {
  dap:    { name:'DAP (Di-Ammonium Phosphate)',      npk:'18-46-0',  use:'At planting. Rich in phosphorus for root development.',          rate_kg_ha:50    },
  can:    { name:'CAN (Calcium Ammonium Nitrate)',   npk:'27-0-0',   use:'Top-dressing 3-4 weeks after planting. Boosts nitrogen.',        rate_kg_ha:100   },
  npk:    { name:'NPK 17-17-17',                     npk:'17-17-17', use:'Balanced fertilizer. Good for most crops.',                      rate_kg_ha:150   },
  urea:   { name:'Urea',                             npk:'46-0-0',   use:'High nitrogen top-dressing. Apply when soil is moist.',          rate_kg_ha:50    },
  mop:    { name:'MOP (Muriate of Potash)',           npk:'0-0-60',   use:'Corrects potassium deficiency. Improves fruit quality.',         rate_kg_ha:50    },
  lime:   { name:'Agricultural Lime',                use:'Corrects acidic soil. Apply 3 months before planting.',                          rate_kg_ha:2000  },
  manure: { name:'Well-Composted Manure',            use:'Improves soil structure and organic matter. Apply 2 weeks before planting.',     rate_kg_ha:5000  },
  foliar: { name:'Foliar Micronutrient Spray',       use:'Quick fix for deficiencies. Spray on leaves, avoid midday.',                    rate_L_ha:3      },
};

// ── PEST RECOMMENDATIONS ──────────────────────────────────
const PEST_RECS = {
  armyworm: { chemical:'Coragen (Chlorantraniliprole) 60ml/20L', organic:'Neem oil 5ml/L + chilli extract',   timing:'Early morning or evening', bio:'Bacillus thuringiensis (Bt) spray'   },
  aphids:   { chemical:'Dimethoate 400ml/100L',                  organic:'Neem oil 5ml/L or soapy water',     timing:'Morning, avoid flowering',  bio:'Release ladybird beetles'            },
  whitefly: { chemical:'Imidacloprid 10ml/20L',                  organic:'Yellow sticky traps + neem oil',    timing:'Morning',                   bio:'Encarsia formosa parasitic wasp'     },
  mites:    { chemical:'Abamectin 10ml/20L',                     organic:'Sulphur dust or neem oil',          timing:'Morning',                   bio:'Predatory mites (Phytoseiidae)'      },
  borer:    { chemical:'Chlorpyrifos 30ml/20L',                  organic:'Neem cake in soil + pheromone traps',timing:'At egg hatch stage',        bio:'Trichogramma wasps'                  },
  cutworm:  { chemical:'Cypermethrin 15ml/20L',                  organic:'Wood ash around stems',             timing:'Evening when active',       bio:'Steinernema nematodes'               },
  locust:   { chemical:'Malathion ULV spray',                    organic:'Biopesticide HUNTER (Metarhizium)', timing:'Early morning cool hours',  bio:'Metarhizium anisopliae fungus'       },
};

// ════════════════════════════════════════════════════════
// CORE AI DECISION ENGINE
// ════════════════════════════════════════════════════════

const runFullAnalysis = (sensorData, weather = {}, farmerId, cropType = null) => {
  const crop = cropType ? CROP_DB[cropType.toLowerCase()] : null;
  const ts   = new Date().toISOString();

  const soilAnalysis    = analyzeSoil(sensorData);
  const irrigAnalysis   = analyzeIrrigation(sensorData, weather, crop);
  const pestRisk        = analyzePestRisk(sensorData, weather);
  const diseaseRisk     = analyzeDiseaseRisk(sensorData, weather, cropType);
  const climateResponse = analyzeClimate(sensorData, weather, crop);
  const cropSuitability = analyzeCropSuitability(sensorData, weather);
  const fertRec         = analyzeFertilizer(sensorData, cropType);

  const actions = [];
  let priority  = 'low';

  if (irrigAnalysis.needed) {
    actions.push({
      step: actions.length + 1, category:'irrigation', urgency: irrigAnalysis.urgency,
      action: irrigAnalysis.recommendation, water_liters: irrigAnalysis.water_liters,
      timing: irrigAnalysis.best_time, reason: irrigAnalysis.reason,
    });
    if (irrigAnalysis.urgency === 'critical') priority = 'critical';
    else if (irrigAnalysis.urgency === 'high' && priority !== 'critical') priority = 'high';
  }

  diseaseRisk.alerts.forEach(a => {
    actions.push({ step: actions.length+1, category:'disease', urgency:a.risk, action:a.action, product:a.product, timing:a.timing, reason:a.reason });
    if (a.risk === 'critical' || a.risk === 'high') priority = priority === 'critical' ? 'critical' : 'high';
  });

  pestRisk.threats.forEach(t => {
    actions.push({ step: actions.length+1, category:'pest', urgency:t.level, action:t.action, product:t.product, timing:t.timing, organic:t.organic });
    if (t.level === 'high' && priority === 'low') priority = 'medium';
  });

  soilAnalysis.corrections.forEach(c => {
    actions.push({ step: actions.length+1, category:'soil', urgency:c.urgency, action:c.action, product:c.product, rate:c.rate });
  });

  if (fertRec.recommendations.length) {
    actions.push({ step: actions.length+1, category:'fertilization', urgency:fertRec.urgency, action:fertRec.summary, products:fertRec.recommendations, timing:fertRec.timing });
  }

  climateResponse.actions.forEach(a => {
    actions.push({ step: actions.length+1, category:'climate', urgency:a.urgency, action:a.action, deadline:a.deadline });
    if (a.urgency === 'critical') priority = 'critical';
  });

  const narrative = buildNarrative(sensorData, weather, irrigAnalysis, diseaseRisk, pestRisk, soilAnalysis, cropSuitability, cropType);

  const risk_scores = {
    disease:  parseFloat((diseaseRisk.overall_risk / 10).toFixed(2)),
    pest:     parseFloat((pestRisk.overall_risk / 10).toFixed(2)),
    drought:  irrigAnalysis.needed ? parseFloat(Math.min(((100 - (sensorData.soil_moisture || 50)) / 100) * 1.5, 1).toFixed(2)) : 0.1,
    heat:     sensorData.air_temperature > 35 ? 0.8 : sensorData.air_temperature > 30 ? 0.5 : 0.1,
    flood:    (weather.rain_24h || 0) > 50 ? 0.7 : 0.1,
    nutrient: soilAnalysis.overall_fertility < 40 ? 0.7 : soilAnalysis.overall_fertility < 60 ? 0.4 : 0.1,
  };

  const confidence = calculateConfidence(sensorData);

  return {
    timestamp: ts, farmer_id: farmerId, decision_type:'full_analysis',
    priority, confidence, model_version:'2.1.0',
    summary: narrative.short, detailed_narrative: narrative.full,
    actions, risk_scores,
    soil_analysis: soilAnalysis, irrigation: irrigAnalysis,
    disease_risk: diseaseRisk, pest_risk: pestRisk,
    climate: climateResponse,
    crop_suitability: cropSuitability.slice(0, 6),
    fertilizer_plan: fertRec,
    irrigation_needed: irrigAnalysis.needed,
    water_quantity_liters: irrigAnalysis.water_liters,
    irrigation_duration_min: irrigAnalysis.duration_min,
    irrigation_timing: irrigAnalysis.best_time,
    yield_risk_pct: estimateYieldRisk(risk_scores, priority),
  };
};

// ── SOIL ANALYSIS ─────────────────────────────────────────
const analyzeSoil = (s) => {
  const issues      = [];
  const corrections = [];
  let   fertility   = 100;

  const ph = s.soil_ph;
  if (ph !== null && ph !== undefined) {
    if (ph < 5.5)      { issues.push(`Very acidic soil (pH ${ph})`); corrections.push({ urgency:'high',   issue:'acidic_soil',     action:`Apply agricultural lime at 2,000 kg/ha to raise pH to 6.0–6.5`, product:'Agricultural Lime', rate:'2,000 kg/ha', reason:`pH ${ph} — too acidic for most crops` }); fertility -= 20; }
    else if (ph < 6.0) { issues.push(`Slightly acidic soil (pH ${ph})`); corrections.push({ urgency:'medium', issue:'slightly_acidic', action:`Apply light lime 800 kg/ha`, product:'Agricultural Lime', rate:'800 kg/ha', reason:`pH ${ph} slightly low` }); fertility -= 8; }
    else if (ph > 7.5) { issues.push(`Alkaline soil (pH ${ph})`); corrections.push({ urgency:'medium', issue:'alkaline_soil', action:`Apply elemental sulfur 150 kg/ha`, product:'Elemental Sulfur', rate:'150 kg/ha' }); fertility -= 10; }
  }

  const n = s.nitrogen;
  if (n !== null && n !== undefined) {
    if (n < 20)      { issues.push('Critical nitrogen deficiency'); corrections.push({ urgency:'high',   issue:'low_n', action:'Apply urea 50 kg/ha immediately. Follow with CAN top-dress in 3 weeks', product:'Urea', rate:'50 kg/ha' }); fertility -= 25; }
    else if (n < 40) { issues.push('Low nitrogen'); corrections.push({ urgency:'medium', issue:'low_n', action:'Apply CAN 100 kg/ha as top-dress', product:'CAN', rate:'100 kg/ha' }); fertility -= 12; }
  }

  const p = s.phosphorus;
  if (p !== null && p !== undefined) {
    if (p < 15)      { issues.push('Critical phosphorus deficiency'); corrections.push({ urgency:'high',   issue:'low_p', action:'Apply DAP 100 kg/ha at next planting. Foliar spray MAP 5g/L short-term', product:'DAP', rate:'100 kg/ha' }); fertility -= 20; }
    else if (p < 30) { issues.push('Low phosphorus'); corrections.push({ urgency:'medium', issue:'low_p', action:'Apply DAP 50 kg/ha at planting', product:'DAP', rate:'50 kg/ha' }); fertility -= 8; }
  }

  const k = s.potassium;
  if (k !== null && k !== undefined) {
    if (k < 80) { issues.push('Low potassium'); corrections.push({ urgency:'medium', issue:'low_k', action:'Apply MOP (Muriate of Potash) 50 kg/ha', product:'MOP', rate:'50 kg/ha' }); fertility -= 10; }
  }

  const om = s.organic_matter;
  if (om !== null && om !== undefined) {
    if (om < 2) { issues.push('Low organic matter'); corrections.push({ urgency:'low', issue:'low_om', action:'Incorporate 5,000 kg/ha well-composted manure or crop residues', product:'Compost/Manure', rate:'5,000 kg/ha' }); fertility -= 8; }
  }

  const moisture        = s.soil_moisture;
  const moisture_status = !moisture ? 'unknown' : moisture < 30 ? 'critically_dry' : moisture < 45 ? 'dry' : moisture < 60 ? 'adequate' : moisture < 80 ? 'optimal' : 'waterlogged';

  let soil_type = 'Loam (estimated)';
  if (s.ec) {
    if (s.ec < 200)       soil_type = 'Sandy (low EC — poor nutrient retention)';
    else if (s.ec < 600)  soil_type = 'Sandy Loam';
    else if (s.ec < 1200) soil_type = 'Loam';
    else if (s.ec < 2000) soil_type = 'Clay Loam';
    else                  soil_type = 'Clay (high EC — may need drainage)';
  }

  return {
    ph_status:             !ph ? 'unknown' : ph < 5.5 ? 'very_acidic' : ph < 6.0 ? 'acidic' : ph <= 7.5 ? 'optimal' : 'alkaline',
    nitrogen_status:       !n  ? 'unknown' : n < 20   ? 'critical'    : n < 40   ? 'low'     : n < 80   ? 'adequate' : 'high',
    phosphorus_status:     !p  ? 'unknown' : p < 15   ? 'critical'    : p < 30   ? 'low'     : p < 60   ? 'adequate' : 'high',
    potassium_status:      !k  ? 'unknown' : k < 80   ? 'low'         : k < 150  ? 'adequate': 'high',
    moisture_status,
    organic_matter_status: !om ? 'unknown' : om < 2   ? 'low'         : om < 4   ? 'moderate': 'high',
    soil_type,
    overall_fertility: Math.max(0, fertility),
    fertility_class: fertility >= 80 ? 'High' : fertility >= 60 ? 'Moderate' : fertility >= 40 ? 'Low' : 'Very Low',
    issues, corrections,
    npk_summary: { n: n || 'N/A', p: p || 'N/A', k: k || 'N/A' },
  };
};

// ── IRRIGATION ANALYSIS ───────────────────────────────────
const analyzeIrrigation = (s, weather = {}, crop = null) => {
  const moisture       = s.soil_moisture;
  const temp           = s.air_temperature || s.soil_temperature || 25;
  const humidity       = s.air_humidity || 60;
  const rain24h        = weather.rain_24h || weather.rainfall || 0;
  const forecast_rain  = weather.forecast_rain_mm || 0;
  const cropMinMoisture = crop?.moisture?.[0] || 45;
  const cropMaxMoisture = crop?.moisture?.[1] || 80;
  const weeklyNeed      = crop?.water_mm_week || 25;

  let needed = false, urgency = 'none', reason = '', water_liters = 0, duration_min = 0;
  const best_time = 'Morning 6–8 AM';

  if (moisture === null || moisture === undefined) {
    return { needed:false, reason:'Soil moisture sensor not available', recommendation:'Install soil moisture sensor', urgency:'none', water_liters:0, duration_min:0, best_time, efficiency_tips:[] };
  }

  const vpd = s.vpd || calcVPD(temp, humidity);

  if (moisture < 25) {
    needed = true; urgency = 'critical';
    reason = `Critically low soil moisture (${moisture}%). Crops at immediate water stress risk.`;
    water_liters = calcWaterNeeded(moisture, cropMaxMoisture, 1.0);
    duration_min = Math.round(water_liters / 15);
  } else if (moisture < cropMinMoisture) {
    needed = true; urgency = 'high';
    reason = `Soil moisture (${moisture}%) below crop threshold (${cropMinMoisture}%).`;
    water_liters = calcWaterNeeded(moisture, 70, 0.85);
    duration_min = Math.round(water_liters / 15);
  } else if (moisture < 55 && temp > 32 && humidity < 40) {
    needed = true; urgency = 'medium';
    reason = `Low moisture (${moisture}%), high temperature (${temp}°C) and low humidity (${humidity}%) causing high evapotranspiration.`;
    water_liters = calcWaterNeeded(moisture, 65, 0.7);
    duration_min = Math.round(water_liters / 15);
  } else if (moisture > 85) {
    return { needed:false, waterlogged:true, urgency:'high', reason:`Soil waterlogged (${moisture}%). Stop irrigation. Improve drainage.`, recommendation:'Stop all irrigation. Create drainage channels.', water_liters:0, duration_min:0, best_time, efficiency_tips:[] };
  }

  if (needed && forecast_rain > 15) {
    needed = false; urgency = 'low';
    reason = `Irrigation recommended but ${forecast_rain}mm rainfall forecast — delay until after rain.`;
  }

  const recommendation = needed
    ? `Apply ${water_liters.toLocaleString()} liters${duration_min ? ` over ${duration_min} minutes` : ''}. ${best_time}.`
    : 'Soil moisture adequate. Continue monitoring.';

  return {
    needed, urgency, reason, recommendation,
    moisture_pct: moisture, target_moisture_pct: cropMaxMoisture,
    water_liters: Math.round(water_liters), duration_min, best_time,
    vpd_kpa: parseFloat(vpd.toFixed(2)),
    evapotranspiration_estimate: parseFloat((weeklyNeed / 7).toFixed(1)),
    efficiency_tips: [
      'Drip irrigation saves 40–60% water vs flood irrigation',
      'Mulch around plants reduces evaporation by 30%',
      'Water in the morning to reduce disease and evaporation losses',
      'Group crops with similar water needs together',
    ],
    water_stress_risk: moisture < 30 ? 'critical' : moisture < 45 ? 'high' : moisture < 60 ? 'moderate' : 'low',
    next_check_hours: urgency === 'critical' ? 2 : urgency === 'high' ? 6 : 12,
  };
};

// ── DISEASE RISK ──────────────────────────────────────────
const analyzeDiseaseRisk = (s, weather = {}, cropType = null) => {
  const humidity  = s.air_humidity || 60;
  const temp      = s.air_temperature || 25;
  const rain      = weather.rainfall || weather.rain_24h || 0;
  const alerts    = [];
  let   overallRisk = 0;

  if (!cropType || ['tomato','potato'].includes(cropType?.toLowerCase())) {
    const blightScore = (humidity > 80 ? 3 : humidity > 70 ? 2 : 0) + (temp >= 10 && temp <= 25 ? 2 : 0) + (rain > 5 ? 2 : 0);
    if (blightScore >= 5) {
      alerts.push({ disease:'Late Blight (Phytophthora infestans)', risk: blightScore >= 7 ? 'critical' : 'high', action:'Apply copper oxychloride 2.5g/L immediately. Spray all foliage.', product:'Copper Oxychloride / Ridomil Gold', timing:'Within 24 hours', reason:`Humidity ${humidity}%, temp ${temp}°C — ideal blight conditions` });
      overallRisk = Math.max(overallRisk, blightScore);
    }
  }

  if (humidity > 85 && temp >= 17 && temp <= 23) {
    alerts.push({ disease:'Gray Mold (Botrytis cinerea)', risk:'high', action:'Improve airflow. Remove infected parts. Apply iprodione fungicide.', product:'Rovral (Iprodione)', timing:'Immediately', reason:`Very high humidity with cool temperatures` });
    overallRisk = Math.max(overallRisk, 7);
  }

  if (humidity >= 50 && humidity <= 70 && temp >= 20 && temp <= 30) {
    alerts.push({ disease:'Powdery Mildew', risk:'medium', action:'Apply sulfur-based fungicide or potassium bicarbonate.', product:'Sulphur dust / Kumulus DF', timing:'When first symptoms appear', reason:'Warm dry conditions favour powdery mildew' });
    overallRisk = Math.max(overallRisk, 5);
  }

  if (humidity > 75 && temp >= 15 && temp <= 22 && rain > 0) {
    alerts.push({ disease:'Downy Mildew', risk:'medium', action:'Apply mancozeb or metalaxyl fungicide.', product:'Dithane M-45 / Ridomil', timing:'Within 48 hours', reason:'High humidity and recent rainfall' });
    overallRisk = Math.max(overallRisk, 5);
  }

  return {
    overall_risk: overallRisk,
    risk_level: overallRisk >= 7 ? 'critical' : overallRisk >= 5 ? 'high' : overallRisk >= 3 ? 'medium' : 'low',
    alerts,
    conditions_summary: { humidity, temperature:temp, recent_rainfall_mm:rain },
    preventive_recommendations: humidity > 70 ? [
      'Ensure good crop spacing for air circulation',
      'Avoid overhead irrigation — use drip or furrow',
      'Scout crops every 2 days during high-risk periods',
      'Keep field records of disease incidence',
    ] : ['Continue regular monitoring', 'Maintain good sanitation'],
  };
};

// ── PEST RISK ─────────────────────────────────────────────
const analyzePestRisk = (s, weather = {}) => {
  const temp    = s.air_temperature || 25;
  const humidity = s.air_humidity  || 60;
  const threats  = [];
  let   overallRisk = 0;

  if (temp >= 20 && temp <= 32 && humidity < 70) {
    const fawRisk = temp >= 25 && temp <= 30 ? 8 : 5;
    if (fawRisk >= 7) {
      threats.push({ pest:'Fall Armyworm (Spodoptera frugiperda)', level:'high', action:'Scout maize fields immediately. Check whorls for frass.', product:PEST_RECS.armyworm.chemical, organic:PEST_RECS.armyworm.organic, timing:PEST_RECS.armyworm.timing, bio:PEST_RECS.armyworm.bio, reason:`Temperature ${temp}°C optimal for FAW activity` });
      overallRisk = Math.max(overallRisk, fawRisk);
    }
  }

  if (humidity > 70 && temp >= 15 && temp <= 25) {
    threats.push({ pest:'Aphids', level:'medium', action:'Inspect growing tips and leaf undersides. Apply neem oil if colonies found.', product:PEST_RECS.aphids.chemical, organic:PEST_RECS.aphids.organic, timing:'Morning' });
    overallRisk = Math.max(overallRisk, 5);
  }

  if (temp > 28 && humidity < 50) {
    threats.push({ pest:'Whitefly', level:'medium', action:'Place yellow sticky traps. Apply systemic insecticide if population high.', product:PEST_RECS.whitefly.chemical, organic:PEST_RECS.whitefly.organic, timing:'Morning' });
  }

  if (temp > 30 && humidity < 40 && (s.wind_speed || 0) > 5) {
    threats.push({ pest:'Desert Locust Risk', level:'high', action:'Monitor borders. Register with local locust control authorities.', product:'Malathion ULV or GREEN MUSCLE bio-pesticide', organic:'Metarhizium fungus', timing:'Early morning' });
    overallRisk = Math.max(overallRisk, 7);
  }

  return {
    overall_risk: overallRisk,
    risk_level: overallRisk >= 7 ? 'high' : overallRisk >= 5 ? 'medium' : 'low',
    threats,
    monitoring_schedule: threats.length >= 2 ? 'Scout every 2 days' : 'Weekly scouting adequate',
    ipp_principles: [
      'Crop rotation breaks pest cycles',
      'Plant resistant varieties where available',
      'Encourage natural enemies — avoid broad-spectrum pesticides',
      'Economic threshold: treat only when pest numbers justify it',
    ],
  };
};

// ── CLIMATE RESPONSE ──────────────────────────────────────
const analyzeClimate = (s, weather = {}, crop = null) => {
  const temp     = s.air_temperature;
  const humidity = s.air_humidity;
  const rain     = weather.forecast_rain_mm || weather.rain_24h || 0;
  const wind     = s.wind_speed || 0;
  const uv       = s.uv_index   || 0;
  const actions  = [];

  if (temp > 35) {
    actions.push({ urgency:'critical', action:`Extreme heat (${temp}°C). Irrigate within 2 hours. Apply shade netting.`, deadline:'Within 2 hours' });
  } else if (temp > 30) {
    actions.push({ urgency:'high', action:`High temperature (${temp}°C). Irrigate early morning. Ensure mulching.`, deadline:'Tomorrow morning' });
  }

  if (humidity > 85) {
    actions.push({ urgency:'high', action:`Very high humidity (${humidity}%). Apply preventive fungicide today.`, deadline:'Within 24 hours' });
  }

  if (rain > 40) {
    actions.push({ urgency:'high', action:`Heavy rain expected (${rain}mm). Postpone fertilizer and pesticide applications.`, deadline:'Before rain' });
  } else if (rain > 20) {
    actions.push({ urgency:'medium', action:`Moderate rain (${rain}mm). Delay fertilizer. Good for transplanting.`, deadline:'Before rain' });
  }

  if (wind > 8) {
    actions.push({ urgency:'medium', action:`Strong winds (${wind} m/s). Avoid all spraying. Stake tall crops.`, deadline:'Today' });
  }

  if (temp < 10) {
    actions.push({ urgency:'high', action:`Low temperature (${temp}°C). Cover frost-sensitive crops tonight.`, deadline:'Tonight' });
  }

  return {
    temperature_class: temp > 35 ? 'extreme_heat' : temp > 30 ? 'hot' : temp > 20 ? 'optimal' : temp > 10 ? 'cool' : 'cold',
    humidity_class:    humidity > 85 ? 'very_high' : humidity > 70 ? 'high' : humidity > 50 ? 'moderate' : 'low',
    actions,
    spray_safe:       wind < 5 && humidity < 80 && temp < 30,
    fertilizer_safe:  rain < 5 && !(weather.forecast_rain_mm > 20),
    transplant_safe:  temp >= 15 && temp <= 30 && (rain > 5 || (s.soil_moisture || 0) > 50),
  };
};

// ── CROP SUITABILITY ──────────────────────────────────────
const analyzeCropSuitability = (s, weather = {}) => {
  const ph      = s.soil_ph       || 6.5;
  const moisture = s.soil_moisture || 55;
  const temp    = s.air_temperature || s.soil_temperature || 22;
  const results = [];

  Object.entries(CROP_DB).forEach(([key, crop]) => {
    let score    = 100;
    const reasons  = [];
    const warnings = [];

    if      (ph < crop.ph[0]) { score -= (crop.ph[0] - ph) * 15; warnings.push(`pH too low (${ph} vs min ${crop.ph[0]})`); }
    else if (ph > crop.ph[1]) { score -= (ph - crop.ph[1]) * 10; warnings.push(`pH too high`); }
    else reasons.push('✓ Soil pH suitable');

    if      (moisture < crop.moisture[0]) { score -= (crop.moisture[0] - moisture) * 0.8; warnings.push('Moisture below optimal'); }
    else if (moisture > crop.moisture[1]) { score -= (moisture - crop.moisture[1]) * 0.5; warnings.push('Soil too wet'); }
    else reasons.push('✓ Soil moisture suitable');

    if      (temp < crop.temp[0] - 5 || temp > crop.temp[1] + 5) { score -= 25; warnings.push(`Temperature (${temp}°C) outside range`); }
    else if (temp >= crop.temp[0] && temp <= crop.temp[1])        reasons.push('✓ Temperature optimal');

    if (crop.drought_tolerant && moisture < 40)  { score += 15; reasons.push('✓ Drought tolerant'); }
    if (crop.fungal_risk === 'high' && (s.air_humidity || 60) > 75) { score -= 20; warnings.push('⚠️ High fungal disease risk'); }

    results.push({
      crop: crop.name, key, icon: crop.icon,
      score: Math.max(0, Math.min(100, Math.round(score))),
      suitability: score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : score >= 40 ? 'Fair' : 'Not recommended',
      recommended: score >= 60,
      days_to_harvest: crop.days_to_harvest,
      water_need_mm_week: crop.water_mm_week,
      reasons, warnings,
    });
  });

  return results.sort((a, b) => b.score - a.score);
};

// ── FERTILIZER RECOMMENDATION ─────────────────────────────
const analyzeFertilizer = (s, cropType = null) => {
  const n = s.nitrogen, p = s.phosphorus, k = s.potassium;
  const recommendations = [];
  let urgency = 'low', summary = '';

  if      (n < 30) { recommendations.push({ ...FERTILIZER_DB.urea, urgency:'high',   deficiency:'nitrogen'   }); urgency = 'high'; }
  else if (n < 50) { recommendations.push({ ...FERTILIZER_DB.can,  urgency:'medium', deficiency:'nitrogen'   }); if (urgency === 'low') urgency = 'medium'; }
  if      (p < 20) { recommendations.push({ ...FERTILIZER_DB.dap,  urgency:'high',   deficiency:'phosphorus' }); urgency = 'high'; }
  else if (p < 35) { recommendations.push({ ...FERTILIZER_DB.dap,  urgency:'medium', deficiency:'phosphorus' }); if (urgency === 'low') urgency = 'medium'; }
  if      (k < 80) { recommendations.push({ ...FERTILIZER_DB.mop,  urgency:'medium', deficiency:'potassium'  }); }
  if ((s.organic_matter || 3) < 2) recommendations.push({ ...FERTILIZER_DB.manure, urgency:'low', deficiency:'organic_matter' });

  summary = !recommendations.length
    ? 'Nutrient levels adequate. Continue with maintenance fertilization.'
    : `Apply ${recommendations.map(r => r.name).join(' + ')} to correct ${recommendations.map(r => r.deficiency).join(', ')} deficiency.`;

  const timing_notes = [];
  if ((s.rainfall || 0) > 20 || (s.air_humidity || 60) > 85) timing_notes.push('⚠️ Delay — rain expected. Fertilizer will wash away.');
  else timing_notes.push('Apply in early morning when soil is moist but not waterlogged.');
  if ((s.air_temperature || 25) > 32) timing_notes.push('Apply in evening to prevent volatilization losses.');

  return { urgency, recommendations, summary, timing:timing_notes.join(' '), npk_current:{ n:n||'N/A', p:p||'N/A', k:k||'N/A' } };
};

// ── NARRATIVE BUILDER ─────────────────────────────────────
const buildNarrative = (s, weather, irrig, disease, pest, soil, cropSuit, cropType) => {
  const topCrops = cropSuit.filter(c => c.recommended).slice(0,3).map(c => `${c.icon} ${c.crop}`).join(', ');
  const temp     = s.air_temperature || '—';
  const humidity = s.air_humidity    || '—';
  const moisture = s.soil_moisture   || '—';

  const short = [
    irrig.needed ? `💧 ${irrig.urgency==='critical'?'URGENT: ':''}Irrigation needed (${moisture}% moisture).` : `💧 Moisture adequate (${moisture}%).`,
    disease.risk_level !== 'low' ? `🦠 ${disease.risk_level.toUpperCase()} disease risk.` : '🌿 Low disease risk.',
    pest.risk_level    !== 'low' ? `🐛 Pest alert: ${pest.threats[0]?.pest || 'monitor closely'}.` : '',
    soil.overall_fertility < 60 ? `🧪 Soil fertility ${soil.fertility_class} — correction needed.` : `🧪 Soil fertility ${soil.fertility_class}.`,
  ].filter(Boolean).join(' ');

  const full = `📊 AgriMind FARM INTELLIGENCE REPORT\nGenerated: ${new Date().toLocaleString('en-KE')}\n\n🌡️ CONDITIONS: Temp ${temp}°C | Humidity ${humidity}% | Moisture ${moisture}%\n\n🌱 SOIL: ${soil.fertility_class} fertility (${soil.overall_fertility}/100)\n${soil.issues.length ? '⚠️ ' + soil.issues.join(', ') : '✅ No critical soil issues'}\n\n💧 IRRIGATION: ${irrig.recommendation}\n\n🦠 DISEASE RISK: ${disease.risk_level.toUpperCase()}\n${disease.alerts.map(a => `• ${a.disease}`).join('\n') || '• No threats'}\n\n🐛 PEST RISK: ${pest.risk_level.toUpperCase()}\n${pest.threats.map(t => `• ${t.pest}`).join('\n') || '• No threats'}\n\n🌾 TOP CROPS: ${topCrops || 'See suitability analysis'}`;

  return { short, full };
};

// ── HELPERS ───────────────────────────────────────────────
function calcVPD(temp, humidity) {
  const es = 0.6108 * Math.exp(17.27 * temp / (temp + 237.3));
  const ea = es * (humidity / 100);
  return parseFloat((es - ea).toFixed(3));
}

function calcWaterNeeded(currentMoisture, targetMoisture, efficiency = 0.85) {
  const gap    = Math.max(0, targetMoisture - currentMoisture);
  const liters = gap * 0.3 * 10000 * 1.3 * 10;
  return Math.round(liters * efficiency);
}

function estimateYieldRisk(risks, priority) {
  const avg  = Object.values(risks).reduce((a, b) => a + b, 0) / Object.values(risks).length;
  const base = priority === 'critical' ? 25 : priority === 'high' ? 15 : priority === 'medium' ? 8 : 3;
  return Math.min(60, Math.round(base + avg * 20));
}

function calculateConfidence(s) {
  const fields  = ['soil_moisture','soil_ph','nitrogen','phosphorus','potassium','air_temperature','air_humidity'];
  const present = fields.filter(f => s[f] !== null && s[f] !== undefined).length;
  return Math.round((present / fields.length) * 100);
}

module.exports = {
  runFullAnalysis, analyzeSoil, analyzeIrrigation,
  analyzeDiseaseRisk, analyzePestRisk, analyzeClimate,
  analyzeCropSuitability, analyzeFertilizer,
  CROP_DB, FERTILIZER_DB, PEST_RECS,
};