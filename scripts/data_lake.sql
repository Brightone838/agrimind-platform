-- ═══════════════════════════════════════════════════════════
-- AgriMind DATA LAKE — Layer 3: Memory
-- All 9 memory stores: Historical Weather, Disease History,
-- Crop Performance, Soil Records, Market Trends, Farm Profiles,
-- Intervention Outcomes, Sensor Logs, Knowledge Base
-- Run AFTER init.sql and iot_schema.sql
-- ═══════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 1: HISTORICAL WEATHER
-- Stores weather data permanently (not just 30min cache)
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS weather_history (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  location_key  VARCHAR(100) NOT NULL,  -- "nakuru-ke", "kisumu-ke" etc
  county        VARCHAR(100),
  latitude      DECIMAL(10,8),
  longitude     DECIMAL(11,8),
  recorded_date DATE NOT NULL,
  recorded_hour SMALLINT DEFAULT 0,     -- 0-23 for hourly data
  temp_c        DECIMAL(5,2),
  temp_min_c    DECIMAL(5,2),
  temp_max_c    DECIMAL(5,2),
  humidity_pct  DECIMAL(5,2),
  wind_speed_kmh DECIMAL(6,2),
  wind_direction SMALLINT,
  rainfall_mm   DECIMAL(6,2) DEFAULT 0,
  pressure_hpa  DECIMAL(8,2),
  uv_index      DECIMAL(4,2),
  cloud_cover_pct SMALLINT,
  description   VARCHAR(200),
  dew_point_c   DECIMAL(5,2),
  visibility_km DECIMAL(5,2),
  -- Disease risk computed from conditions
  disease_risk_score  SMALLINT,
  disease_risk_level  VARCHAR(20),
  blight_risk        BOOLEAN DEFAULT FALSE,
  armyworm_risk      BOOLEAN DEFAULT FALSE,
  drought_risk       BOOLEAN DEFAULT FALSE,
  source        VARCHAR(50) DEFAULT 'openweather',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_weather_location_date ON weather_history(location_key, recorded_date DESC);
CREATE INDEX idx_weather_county        ON weather_history(county, recorded_date DESC);
CREATE INDEX idx_weather_date          ON weather_history(recorded_date DESC);
CREATE UNIQUE INDEX idx_weather_unique ON weather_history(location_key, recorded_date, recorded_hour);

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 2: DISEASE HISTORY
-- Full detection archive + pattern analysis
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS disease_history (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  detection_id      UUID REFERENCES detections(id),
  farmer_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  county            VARCHAR(100),
  sub_county        VARCHAR(100),
  latitude          DECIMAL(10,8),
  longitude         DECIMAL(11,8),
  crop_type         VARCHAR(100) NOT NULL,
  disease_name      VARCHAR(200) NOT NULL,
  disease_class     VARCHAR(100),
  severity          VARCHAR(20),
  confidence_pct    DECIMAL(5,2),
  -- Environmental conditions at time of detection
  humidity_pct      DECIMAL(5,2),
  temperature_c     DECIMAL(5,2),
  rainfall_24h_mm   DECIMAL(6,2),
  soil_ph           DECIMAL(4,2),
  soil_moisture_pct DECIMAL(5,2),
  -- Season context
  season            VARCHAR(30),
  month_of_year     SMALLINT,
  year              SMALLINT,
  -- Treatment outcome (linked to intervention)
  treatment_applied VARCHAR(300),
  treatment_effective BOOLEAN,
  days_to_resolve   SMALLINT,
  -- Source
  source            VARCHAR(30) DEFAULT 'ai_detection',
  verified          BOOLEAN DEFAULT FALSE,
  detection_date    DATE NOT NULL,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_disease_history_county ON disease_history(county, detection_date DESC);
CREATE INDEX idx_disease_history_disease ON disease_history(disease_name, crop_type);
CREATE INDEX idx_disease_history_geo ON disease_history(latitude, longitude);
CREATE INDEX idx_disease_history_month ON disease_history(month_of_year, disease_name);

-- Materialized view: disease outbreak patterns by county/month
CREATE MATERIALIZED VIEW IF NOT EXISTS disease_outbreak_patterns AS
SELECT
  county,
  crop_type,
  disease_name,
  severity,
  month_of_year,
  COUNT(*) as occurrence_count,
  AVG(humidity_pct) as avg_humidity,
  AVG(temperature_c) as avg_temp,
  AVG(rainfall_24h_mm) as avg_rainfall,
  MAX(detection_date) as last_seen
FROM disease_history
WHERE detection_date >= NOW() - INTERVAL '3 years'
GROUP BY county, crop_type, disease_name, severity, month_of_year
ORDER BY occurrence_count DESC;

CREATE INDEX idx_disease_patterns_county ON disease_outbreak_patterns(county, month_of_year);
CREATE INDEX idx_disease_patterns_crop ON disease_outbreak_patterns(crop_type, disease_name);

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 3: CROP PERFORMANCE
-- Multi-season yield tracking and benchmarks
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS crop_performance (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id        UUID REFERENCES users(id) ON DELETE CASCADE,
  county           VARCHAR(100),
  crop_type        VARCHAR(100) NOT NULL,
  variety          VARCHAR(200),
  season           VARCHAR(30),
  planting_date    DATE,
  harvest_date     DATE,
  days_to_harvest  SMALLINT,
  area_ha          DECIMAL(10,2),
  yield_kg         DECIMAL(12,2),
  yield_kg_per_ha  DECIMAL(10,2),
  grade_a_pct      DECIMAL(5,2),
  grade_b_pct      DECIMAL(5,2),
  -- Inputs used
  fertilizer_kg_ha DECIMAL(8,2),
  irrigation_mm    DECIMAL(8,2),
  pesticide_cost_kes DECIMAL(10,2),
  total_input_cost_kes DECIMAL(12,2),
  -- Financial outcome
  sale_price_kes_per_kg DECIMAL(10,2),
  total_revenue_kes DECIMAL(14,2),
  profit_kes       DECIMAL(14,2),
  roi_pct          DECIMAL(6,2),
  -- Conditions during growth
  avg_rainfall_mm  DECIMAL(8,2),
  avg_temperature_c DECIMAL(5,2),
  disease_incidence BOOLEAN DEFAULT FALSE,
  disease_names    TEXT[] DEFAULT '{}',
  pest_incidence   BOOLEAN DEFAULT FALSE,
  -- AI assistance
  ai_assisted      BOOLEAN DEFAULT FALSE,
  ai_recommendations_followed SMALLINT DEFAULT 0,
  ai_accuracy_score DECIMAL(5,2),
  -- Benchmarks
  regional_avg_yield_kg_per_ha DECIMAL(10,2),
  yield_vs_regional_pct DECIMAL(6,2),
  year             SMALLINT NOT NULL,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_crop_perf_farmer ON crop_performance(farmer_id, year DESC);
CREATE INDEX idx_crop_perf_county ON crop_performance(county, crop_type, year DESC);
CREATE INDEX idx_crop_perf_type   ON crop_performance(crop_type, yield_kg_per_ha DESC);

-- Regional benchmarks view
CREATE MATERIALIZED VIEW IF NOT EXISTS regional_crop_benchmarks AS
SELECT
  county,
  crop_type,
  year,
  COUNT(*) as sample_size,
  AVG(yield_kg_per_ha) as avg_yield,
  PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY yield_kg_per_ha) as p25_yield,
  PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY yield_kg_per_ha) as median_yield,
  PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY yield_kg_per_ha) as p75_yield,
  MAX(yield_kg_per_ha) as max_yield,
  AVG(profit_kes) as avg_profit_kes,
  AVG(roi_pct) as avg_roi_pct
FROM crop_performance
WHERE yield_kg_per_ha IS NOT NULL
GROUP BY county, crop_type, year;

CREATE INDEX idx_benchmarks_county ON regional_crop_benchmarks(county, crop_type, year DESC);

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 4: SOIL RECORDS (Enhanced)
-- Full soil data lake with historical tracking
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS soil_data_lake (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id        UUID REFERENCES users(id) ON DELETE CASCADE,
  field_id         UUID,
  field_name       VARCHAR(100),
  county           VARCHAR(100),
  latitude         DECIMAL(10,8),
  longitude        DECIMAL(11,8),
  soil_type        VARCHAR(100),
  -- Core NPK
  ph               DECIMAL(4,2),
  nitrogen_ppm     DECIMAL(8,2),
  phosphorus_ppm   DECIMAL(8,2),
  potassium_ppm    DECIMAL(8,2),
  -- Secondary nutrients
  calcium_ppm      DECIMAL(8,2),
  magnesium_ppm    DECIMAL(8,2),
  sulfur_ppm       DECIMAL(8,2),
  iron_ppm         DECIMAL(8,2),
  zinc_ppm         DECIMAL(8,2),
  manganese_ppm    DECIMAL(8,2),
  boron_ppm        DECIMAL(8,2),
  -- Physical properties
  organic_matter_pct DECIMAL(6,2),
  moisture_pct     DECIMAL(5,2),
  temperature_c    DECIMAL(5,2),
  ec_us_cm         DECIMAL(8,2),
  cec_meq          DECIMAL(8,2),         -- Cation Exchange Capacity
  bulk_density     DECIMAL(6,3),
  -- Texture
  sand_pct         DECIMAL(5,2),
  silt_pct         DECIMAL(5,2),
  clay_pct         DECIMAL(5,2),
  -- Status flags
  fertility_score  SMALLINT,
  ph_status        VARCHAR(30),
  nitrogen_status  VARCHAR(30),
  phosphorus_status VARCHAR(30),
  potassium_status VARCHAR(30),
  -- Recommendations generated
  ai_recommendations JSONB DEFAULT '[]',
  -- Measurement details
  depth_cm         SMALLINT DEFAULT 20,
  sample_method    VARCHAR(50),
  lab_name         VARCHAR(200),
  source           VARCHAR(30) DEFAULT 'sensor',
  reading_date     DATE NOT NULL,
  season           VARCHAR(30),
  year             SMALLINT,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_soil_lake_farmer ON soil_data_lake(farmer_id, reading_date DESC);
CREATE INDEX idx_soil_lake_county ON soil_data_lake(county, reading_date DESC);
CREATE INDEX idx_soil_lake_field  ON soil_data_lake(field_id, reading_date DESC);
CREATE INDEX idx_soil_lake_geo    ON soil_data_lake(latitude, longitude);

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 5: MARKET TRENDS
-- Price history + trend analysis
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS market_trends (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  crop_type        VARCHAR(100) NOT NULL,
  market_name      VARCHAR(100) NOT NULL,
  county           VARCHAR(100),
  region           VARCHAR(50),          -- nairobi, coast, rift_valley, nyanza
  price_kes_per_kg DECIMAL(10,2) NOT NULL,
  price_usd_per_kg DECIMAL(8,4),
  quality_grade    VARCHAR(5) DEFAULT 'A',
  volume_kg        DECIMAL(14,2),
  supply_level     VARCHAR(20),          -- low, normal, high, glut
  demand_level     VARCHAR(20),          -- low, normal, high
  -- Price context
  price_vs_last_week_pct  DECIMAL(6,2),
  price_vs_last_month_pct DECIMAL(6,2),
  price_vs_last_year_pct  DECIMAL(6,2),
  trend_direction  VARCHAR(10),          -- up, down, stable
  trend_strength   VARCHAR(10),          -- weak, moderate, strong
  -- Season context
  season           VARCHAR(30),
  month_of_year    SMALLINT,
  year             SMALLINT NOT NULL,
  recorded_date    DATE NOT NULL,
  -- Source
  source           VARCHAR(50) DEFAULT 'farmer_report',
  verified         BOOLEAN DEFAULT FALSE,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_market_trends_crop    ON market_trends(crop_type, recorded_date DESC);
CREATE INDEX idx_market_trends_market  ON market_trends(market_name, crop_type, recorded_date DESC);
CREATE INDEX idx_market_trends_county  ON market_trends(county, recorded_date DESC);
CREATE INDEX idx_market_trends_month   ON market_trends(month_of_year, crop_type);

-- Price trend analysis view
CREATE MATERIALIZED VIEW IF NOT EXISTS market_price_analysis AS
SELECT
  crop_type,
  market_name,
  county,
  month_of_year,
  AVG(price_kes_per_kg) as avg_price,
  MIN(price_kes_per_kg) as min_price,
  MAX(price_kes_per_kg) as max_price,
  STDDEV(price_kes_per_kg) as price_volatility,
  COUNT(*) as data_points,
  MAX(recorded_date) as last_updated
FROM market_trends
WHERE recorded_date >= NOW() - INTERVAL '3 years'
GROUP BY crop_type, market_name, county, month_of_year;

CREATE INDEX idx_price_analysis_crop ON market_price_analysis(crop_type, month_of_year);

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 6: FARM PROFILES (Enhanced)
-- Already exists in farmer_profiles but enhanced here
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS farm_snapshots (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id        UUID REFERENCES users(id) ON DELETE CASCADE,
  snapshot_date    DATE NOT NULL,
  -- Farm state at this point in time
  total_area_ha    DECIMAL(10,2),
  active_crops     JSONB DEFAULT '[]',   -- [{crop, area_ha, stage, health_score}]
  crop_health_scores JSONB DEFAULT '{}', -- {maize: 82, tomato: 74}
  sensor_status    JSONB DEFAULT '{}',   -- {online: 4, offline: 1}
  active_alerts    SMALLINT DEFAULT 0,
  pending_actions  SMALLINT DEFAULT 0,
  -- Season performance to date
  ytd_revenue_kes  DECIMAL(14,2) DEFAULT 0,
  ytd_expenses_kes DECIMAL(14,2) DEFAULT 0,
  ytd_yield_kg     DECIMAL(12,2) DEFAULT 0,
  -- AI engagement
  ai_scans_count   SMALLINT DEFAULT 0,
  recommendations_received SMALLINT DEFAULT 0,
  recommendations_followed SMALLINT DEFAULT 0,
  -- Risk profile
  current_risk_level VARCHAR(20) DEFAULT 'low',
  disease_risk_pct   SMALLINT DEFAULT 0,
  drought_risk_pct   SMALLINT DEFAULT 0,
  market_risk_pct    SMALLINT DEFAULT 0,
  season           VARCHAR(30),
  year             SMALLINT,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_farm_snapshots_farmer ON farm_snapshots(farmer_id, snapshot_date DESC);
CREATE UNIQUE INDEX idx_farm_snapshots_unique ON farm_snapshots(farmer_id, snapshot_date);

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 7: INTERVENTION OUTCOMES
-- (Already in feedback_schema.sql - extended here)
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS ai_learning_signals (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  signal_type      VARCHAR(50) NOT NULL, -- disease_prediction, irrigation_rec, market_advice
  crop_type        VARCHAR(100),
  county           VARCHAR(100),
  season           VARCHAR(30),
  -- What the AI predicted
  prediction_made  VARCHAR(300) NOT NULL,
  predicted_value  DECIMAL(10,4),
  prediction_confidence DECIMAL(5,2),
  -- What actually happened
  actual_outcome   VARCHAR(300),
  actual_value     DECIMAL(10,4),
  was_correct      BOOLEAN,
  accuracy_error_pct DECIMAL(8,4),
  -- Context that led to the prediction
  input_features   JSONB NOT NULL,
  -- Learning weight
  signal_weight    DECIMAL(5,4) DEFAULT 1.0,
  farmer_id        UUID REFERENCES users(id) ON DELETE SET NULL,
  intervention_id  UUID,
  recorded_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_learning_signals_type   ON ai_learning_signals(signal_type, recorded_at DESC);
CREATE INDEX idx_learning_signals_county ON ai_learning_signals(county, signal_type);
CREATE INDEX idx_learning_signals_correct ON ai_learning_signals(was_correct, signal_type);

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 8: SENSOR LOGS (Enhanced)
-- Already in sensor_readings but with aggregated daily summaries
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS sensor_daily_summaries (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  device_id        UUID REFERENCES sensor_devices(id) ON DELETE CASCADE,
  farmer_id        UUID REFERENCES users(id) ON DELETE CASCADE,
  summary_date     DATE NOT NULL,
  field_name       VARCHAR(100),
  reading_count    SMALLINT DEFAULT 0,
  -- Soil averages
  avg_soil_moisture  DECIMAL(5,2),
  min_soil_moisture  DECIMAL(5,2),
  max_soil_moisture  DECIMAL(5,2),
  avg_soil_ph        DECIMAL(4,2),
  avg_soil_temp_c    DECIMAL(5,2),
  avg_nitrogen_ppm   DECIMAL(8,2),
  avg_phosphorus_ppm DECIMAL(8,2),
  avg_potassium_ppm  DECIMAL(8,2),
  avg_ec_us_cm       DECIMAL(8,2),
  -- Weather averages
  avg_air_temp_c     DECIMAL(5,2),
  min_air_temp_c     DECIMAL(5,2),
  max_air_temp_c     DECIMAL(5,2),
  avg_humidity_pct   DECIMAL(5,2),
  max_humidity_pct   DECIMAL(5,2),
  total_rainfall_mm  DECIMAL(6,2),
  avg_wind_speed_kmh DECIMAL(6,2),
  -- Anomalies flagged
  alerts_triggered   SMALLINT DEFAULT 0,
  low_moisture_hours SMALLINT DEFAULT 0,
  high_humidity_hours SMALLINT DEFAULT 0,
  created_at         TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sensor_daily_device ON sensor_daily_summaries(device_id, summary_date DESC);
CREATE INDEX idx_sensor_daily_farmer ON sensor_daily_summaries(farmer_id, summary_date DESC);
CREATE UNIQUE INDEX idx_sensor_daily_unique ON sensor_daily_summaries(device_id, summary_date);

-- ══════════════════════════════════════════════════════════
-- MEMORY STORE 9: KNOWLEDGE BASE
-- Structured agricultural knowledge searchable by AI agents
-- ══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS knowledge_base (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title            VARCHAR(400) NOT NULL,
  slug             VARCHAR(400) UNIQUE,
  category         VARCHAR(50) NOT NULL,
  -- Content in multiple languages
  content_en       TEXT NOT NULL,
  content_sw       TEXT,
  content_luo      TEXT,
  content_kik      TEXT,
  -- Summary for AI quick lookup
  summary_en       VARCHAR(600),
  summary_sw       VARCHAR(600),
  -- Structured data for AI agents
  crop_types       TEXT[] DEFAULT '{}',
  disease_names    TEXT[] DEFAULT '{}',
  symptoms         TEXT[] DEFAULT '{}',
  treatments       JSONB DEFAULT '[]',
  prevention_tips  JSONB DEFAULT '[]',
  environmental_triggers JSONB DEFAULT '{}',
  chemical_controls JSONB DEFAULT '[]',
  organic_controls JSONB DEFAULT '[]',
  -- Season and region applicability
  applicable_seasons TEXT[] DEFAULT '{}',
  applicable_regions TEXT[] DEFAULT '{}',
  applicable_counties TEXT[] DEFAULT '{}',
  -- Source and credibility
  source           VARCHAR(300),
  source_url       TEXT,
  source_type      VARCHAR(50), -- KALRO, FAO, CIMMYT, university, farmer_experience
  confidence_score DECIMAL(5,2) DEFAULT 80,
  peer_reviewed    BOOLEAN DEFAULT FALSE,
  is_verified      BOOLEAN DEFAULT FALSE,
  verified_by      UUID REFERENCES users(id),
  -- Engagement metrics
  view_count       INTEGER DEFAULT 0,
  helpful_count    INTEGER DEFAULT 0,
  not_helpful_count INTEGER DEFAULT 0,
  ai_retrieval_count INTEGER DEFAULT 0,
  -- Search vector
  search_vector    TSVECTOR,
  tags             TEXT[] DEFAULT '{}',
  related_ids      UUID[] DEFAULT '{}',
  is_active        BOOLEAN DEFAULT TRUE,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_kb_category ON knowledge_base(category, is_active);
CREATE INDEX idx_kb_crops    ON knowledge_base USING gin(crop_types);
CREATE INDEX idx_kb_diseases ON knowledge_base USING gin(disease_names);
CREATE INDEX idx_kb_symptoms ON knowledge_base USING gin(symptoms);
CREATE INDEX idx_kb_tags     ON knowledge_base USING gin(tags);
CREATE INDEX idx_kb_search   ON knowledge_base USING gin(search_vector);

-- Auto-update search vector
CREATE OR REPLACE FUNCTION update_kb_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', coalesce(NEW.title,'')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.summary_en,'')), 'B') ||
    setweight(to_tsvector('english', coalesce(NEW.content_en,'')), 'C') ||
    setweight(to_tsvector('english', array_to_string(NEW.crop_types,' ') || ' ' || array_to_string(NEW.disease_names,' ') || ' ' || array_to_string(NEW.tags,' ')), 'A');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER kb_search_vector_update
  BEFORE INSERT OR UPDATE ON knowledge_base
  FOR EACH ROW EXECUTE FUNCTION update_kb_search_vector();

-- ══════════════════════════════════════════════════════════
-- KNOWLEDGE BASE SEED DATA
-- ══════════════════════════════════════════════════════════
INSERT INTO knowledge_base (title, category, content_en, summary_en, crop_types, disease_names, symptoms, treatments, organic_controls, chemical_controls, environmental_triggers, source, confidence_score, is_verified, tags, applicable_regions)
VALUES
(
  'Late Blight Management in Tomatoes and Potatoes',
  'disease',
  'Late Blight (Phytophthora infestans) is the most destructive disease of tomatoes and potatoes in Africa. It can destroy an entire crop within 5-7 days under favorable conditions. The disease thrives in cool, wet conditions with temperatures between 10-25°C and humidity above 80%.

SYMPTOMS: Water-soaked, greasy-looking lesions on leaves that rapidly turn brown or black. White cottony sporulation visible on underside of leaves. Dark brown lesions on stems. Fruits show firm brown rotted areas. The disease spreads from lower leaves upward.

MANAGEMENT - CHEMICAL: Apply copper-based fungicides (copper oxychloride 2.5g/L) preventively when conditions are favorable. Metalaxyl + mancozeb (Ridomil Gold) is highly effective for curative treatment. Rotate fungicide groups to prevent resistance. Spray every 7 days during high-risk periods, every 5 days if disease is active.

MANAGEMENT - ORGANIC: Copper hydroxide sprays are approved for organic production. Remove and destroy infected plant material immediately - do not compost. Ensure good air circulation through proper spacing. Use drip irrigation instead of overhead watering.

PREVENTION: Plant resistant varieties where available. Avoid overhead irrigation. Ensure adequate spacing for air circulation. Scout every 2-3 days during cool, wet weather. Apply preventive fungicide when humidity exceeds 80% for 6+ consecutive hours.',
  'Late Blight destroys tomato and potato crops in 5-7 days. Apply copper fungicide immediately when humidity exceeds 80% at 10-25°C. Remove infected tissue. Use drip irrigation only.',
  ARRAY['Tomato','Potato'],
  ARRAY['Late Blight','Phytophthora infestans'],
  ARRAY['water-soaked lesions','brown black spots','white sporulation','stem rot','fruit rot','greasy appearance on leaves'],
  '[{"step":1,"action":"Apply copper oxychloride 2.5g/L immediately"},{"step":2,"action":"Remove and BURN infected leaves"},{"step":3,"action":"Switch to drip irrigation"},{"step":4,"action":"Respray every 5-7 days until clear"}]',
  '[{"method":"Copper hydroxide spray 3g/L","frequency":"Every 7 days"},{"method":"Remove infected material immediately"},{"method":"Improve air circulation through spacing"}]',
  '[{"product":"Ridomil Gold MZ (Metalaxyl+Mancozeb)","rate":"2.5g/L","frequency":"Every 7 days"},{"product":"Copper Oxychloride","rate":"2.5g/L","frequency":"Every 5-7 days"},{"product":"Dithane M-45 (Mancozeb)","rate":"2.5g/L","frequency":"Every 7 days"}]',
  '{"temperature_range":[10,25],"min_humidity":80,"rainfall_triggers":true,"night_dew_risk":true}',
  'KALRO Kenya / CIMMYT / FAO Plant Protection',
  95, TRUE,
  ARRAY['late blight','phytophthora','tomato disease','potato disease','fungicide','copper oxychloride'],
  ARRAY['east_africa','kenya','tanzania','uganda']
),
(
  'Fall Armyworm Management in Maize',
  'pest',
  'Fall Armyworm (Spodoptera frugiperda) is one of the most devastating pests of maize in Africa since its arrival in 2016. A single female can lay 1,000-1,500 eggs in her lifetime and populations can explode rapidly in warm conditions.

IDENTIFICATION: Larvae feed primarily in the whorl (growing point) of maize. Look for ragged, windowed feeding damage on leaves. Presence of frass (greenish-brown excrement) in the whorl is a key indicator. Larvae have an inverted Y mark on the head and 4 dots arranged in a square on the last abdominal segment.

SCOUTING: Check 20+ plants per field each morning. Count plants with frass or whorl damage. Economic threshold: Apply pesticide when 20% or more plants show FAW damage or when larvae are in the whorl.

CHEMICAL CONTROL: Coragen (chlorantraniliprole) is most effective - 60ml per 20L water, spray directly into the whorl. Emamectin benzoate is also highly effective. Apply in early morning or evening for best results. Larvae in the whorl are protected so ensure chemical reaches them.

ORGANIC/BIOLOGICAL CONTROL: Bt (Bacillus thuringiensis) spray is effective on early instar larvae. Neem oil (5ml/L) disrupts feeding and development. Trichogramma wasps parasitize eggs and are commercially available. Push-Pull technology using Desmodium intercrop repels FAW.

PREVENTION: Early planting avoids peak FAW populations. Plant resistant varieties. Intercrop with Desmodium (Push-Pull). Encourage natural enemies - avoid broad-spectrum pesticides.',
  'Fall Armyworm destroys maize whorls. Scout daily for frass. Treat when 20% plants affected. Apply Coragen 60ml/20L into whorl. Spray early morning or evening.',
  ARRAY['Maize','Sorghum','Rice','Wheat'],
  ARRAY['Fall Armyworm','Spodoptera frugiperda'],
  ARRAY['frass in whorl','ragged leaf damage','windowed leaves','Y marking on head','4 dots on abdomen'],
  '[{"step":1,"action":"Scout 20 plants per field, check whorl for frass"},{"step":2,"action":"If >20% affected, apply Coragen 60ml/20L into whorl"},{"step":3,"action":"Spray early morning or evening for best absorption"},{"step":4,"action":"Re-scout after 3 days"}]',
  '[{"method":"Bt (Bacillus thuringiensis) spray","rate":"2g/L","timing":"Early larvae, morning spray"},{"method":"Neem oil spray 5ml/L","timing":"Early morning or evening"},{"method":"Trichogramma wasp release","timing":"At egg laying stage"},{"method":"Push-Pull with Desmodium intercrop","timing":"At planting"}]',
  '[{"product":"Coragen (Chlorantraniliprole)","rate":"60ml/20L","timing":"Direct into whorl, morning/evening"},{"product":"Emamectin Benzoate","rate":"10ml/20L","timing":"Morning or evening"},{"product":"Radiant (Spinetoram)","rate":"15ml/20L","timing":"Morning or evening"}]',
  '{"temperature_range":[20,35],"optimal_temp":27,"humidity_range":[40,80],"wind_dispersal":true}',
  'CIMMYT Africa / FAO Emergency Prevention / ICIPE',
  96, TRUE,
  ARRAY['fall armyworm','FAW','spodoptera','maize pest','whorl damage','Coragen'],
  ARRAY['east_africa','west_africa','southern_africa']
),
(
  'Soil pH Management for African Smallholders',
  'soil',
  'Soil pH is the master variable in soil chemistry - it controls nutrient availability, microbial activity, and crop health. Most crops grow best at pH 6.0-7.0. In East Africa, soils tend to be acidic (pH 4.5-6.0) due to high rainfall leaching, while some areas have alkaline soils.

TESTING: Use a soil test kit or send samples to a certified lab (KARI, university labs). Collect samples from 0-20cm depth, mix 5-10 sub-samples per field.

ACIDIC SOIL (pH below 6.0):
- Apply agricultural lime (calcium carbonate) to raise pH
- Rate depends on soil buffer capacity: typically 1-3 tonnes/ha
- Apply 2-3 months before planting for maximum effect
- Dolomitic lime also supplies magnesium
- Wood ash (2-3 tonnes/ha) is a locally available organic option

ALKALINE SOIL (pH above 7.5):
- Apply elemental sulfur (150-300 kg/ha)
- Sulfuric acid for irrigation water (industrial use only)
- Organic matter and compost gradually acidify soil
- Acidifying fertilizers like ammonium sulfate help

NUTRIENT AVAILABILITY WINDOWS:
- pH 6.0-7.0: Best for most nutrients
- pH below 5.5: Phosphorus, calcium, magnesium locked out
- pH above 7.5: Iron, manganese, zinc become unavailable
- pH 5.0: Aluminum and manganese become toxic

ORGANIC MATTER ROLE: Organic matter buffers pH and improves nutrient availability. Apply 5,000 kg/ha well-composted manure annually to improve pH stability.',
  'Most crops need soil pH 6.0-7.0. Acidic soil (below 6.0): apply lime 1-3t/ha or wood ash. Alkaline soil (above 7.5): apply elemental sulfur. Test soil every 2-3 seasons.',
  ARRAY['Maize','Tomato','Beans','Potato','Kale','All crops'],
  ARRAY[],
  ARRAY[],
  '[{"step":1,"action":"Test soil pH using kit or lab"},{"step":2,"action":"If pH below 6.0, apply lime at 2t/ha 2 months before planting"},{"step":3,"action":"If pH above 7.5, apply sulfur at 200kg/ha"},{"step":4,"action":"Add 5,000kg/ha organic manure to improve pH stability"}]',
  '[{"method":"Wood ash application 2-3t/ha for acidic soil"},{"method":"Well-composted manure 5t/ha annually"},{"method":"Green manure crops (Tithonia)"}]',
  '[{"product":"Agricultural Lime (CaCO3)","rate":"2-3t/ha","timing":"2-3 months before planting"},{"product":"Dolomitic Lime","rate":"2t/ha","timing":"2-3 months before planting"},{"product":"Elemental Sulfur (for alkaline)","rate":"150-300kg/ha","timing":"3+ months before planting"}]',
  '{}',
  'KALRO Kenya Soil Science Division / CABI Agriculture',
  92, TRUE,
  ARRAY['soil pH','lime','acidic soil','alkaline soil','soil amendment','dolomite','wood ash'],
  ARRAY['east_africa','kenya','tanzania','uganda','ethiopia']
);

-- Grant permissions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agriai_user') THEN
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agriai_user';
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agriai_user';
    EXECUTE 'GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO agriai_user';
  END IF;
END;
$$;