-- ============================================================
-- LAYER 3: MEMORY (The Machine Remembers Everything)
-- Complete Database Schema for Historical Data Storage
-- Run this BEFORE 002_timescale_setup.sql
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. HISTORICAL WEATHER ARCHIVE
-- Stores all weather data permanently for trend analysis
-- ============================================================
CREATE TABLE IF NOT EXISTS historical_weather (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    county              VARCHAR(100),
    latitude            DECIMAL(10,8),
    longitude           DECIMAL(11,8),
    temperature_c       DECIMAL(5,2),
    humidity_pct        DECIMAL(5,2),
    rainfall_mm         DECIMAL(8,2),
    wind_speed_kmh      DECIMAL(6,2),
    pressure_hpa        DECIMAL(8,2),
    description         TEXT,
    source              VARCHAR(50) DEFAULT 'openweather',
    recorded_at         TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_historical_weather_county ON historical_weather(county, recorded_at DESC);
CREATE INDEX idx_historical_weather_date ON historical_weather(recorded_at DESC);
CREATE INDEX idx_historical_weather_temp ON historical_weather(temperature_c);

-- ============================================================
-- 2. SEASONAL PATTERN ANALYSIS
-- Stores detected seasonal patterns for predictive intelligence
-- ============================================================
CREATE TABLE IF NOT EXISTS seasonal_patterns (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farmer_id               UUID REFERENCES users(id) ON DELETE CASCADE,
    crop_type               VARCHAR(100) NOT NULL,
    season                  VARCHAR(20) NOT NULL, -- long_rains, short_rains, dry, transitional
    year                    INTEGER NOT NULL,
    planting_start_date     DATE,
    planting_end_date       DATE,
    harvest_start_date      DATE,
    harvest_end_date        DATE,
    avg_yield_kg_per_ha     DECIMAL(10,2),
    min_yield_kg_per_ha     DECIMAL(10,2),
    max_yield_kg_per_ha     DECIMAL(10,2),
    total_revenue_kes       DECIMAL(14,2),
    total_cost_kes          DECIMAL(14,2),
    profit_kes              DECIMAL(14,2),
    avg_disease_incidence   DECIMAL(5,2), -- percentage of crops affected
    avg_pest_incidence      DECIMAL(5,2),
    primary_disease         VARCHAR(200),
    primary_pest            VARCHAR(200),
    irrigation_events       INTEGER,
    total_water_used_liters DECIMAL(14,2),
    weather_pattern         JSONB,
    soil_conditions         JSONB,
    recommendations         TEXT[],
    success_rating          SMALLINT, -- 1-5
    notes                   TEXT,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(farmer_id, crop_type, season, year)
);

CREATE INDEX idx_seasonal_farmer ON seasonal_patterns(farmer_id, year DESC);
CREATE INDEX idx_seasonal_crop ON seasonal_patterns(crop_type, season);
CREATE INDEX idx_seasonal_year ON seasonal_patterns(year DESC);

-- ============================================================
-- 3. ANOMALY DETECTION RECORDS
-- Stores unusual events detected by the Machine
-- ============================================================
CREATE TABLE IF NOT EXISTS anomaly_records (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farmer_id               UUID REFERENCES users(id) ON DELETE CASCADE,
    anomaly_type            VARCHAR(50) NOT NULL, -- yield_drop, disease_spike, pest_outbreak, price_crash, weather_extreme, soil_degradation
    severity                VARCHAR(20) NOT NULL, -- low, medium, high, critical
    detected_at             TIMESTAMPTZ NOT NULL,
    detection_method        VARCHAR(50), -- statistical, ml_model, rule_based
    expected_value          DECIMAL(12,2),
    actual_value            DECIMAL(12,2),
    deviation_pct           DECIMAL(6,2),
    description             TEXT NOT NULL,
    data_snapshot           JSONB,
    affected_crops          TEXT[],
    affected_area_ha        DECIMAL(10,2),
    estimated_loss_kes      DECIMAL(14,2),
    recommended_action      TEXT,
    resolved_at             TIMESTAMPTZ,
    resolution_note         TEXT,
    resolved_by             UUID REFERENCES users(id),
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_anomaly_farmer ON anomaly_records(farmer_id, detected_at DESC);
CREATE INDEX idx_anomaly_type ON anomaly_records(anomaly_type, severity);
CREATE INDEX idx_anomaly_detected ON anomaly_records(detected_at DESC);

-- ============================================================
-- 4. FARMER LEARNING HISTORY (What worked and what didn't)
-- The Machine learns from every intervention outcome
-- ============================================================
CREATE TABLE IF NOT EXISTS farmer_learning_history (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farmer_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    intervention_id         UUID REFERENCES intervention_records(id),
    crop_type               VARCHAR(100) NOT NULL,
    issue_type              VARCHAR(50) NOT NULL, -- disease, pest, irrigation, fertilization, soil
    recommendation_given    TEXT NOT NULL,
    was_followed            BOOLEAN,
    outcome_success         BOOLEAN,
    yield_improvement_pct   DECIMAL(6,2),
    cost_saved_kes          DECIMAL(12,2),
    revenue_increase_kes    DECIMAL(12,2),
    repeated_action         BOOLEAN DEFAULT FALSE,
    action_repeated_count    INTEGER DEFAULT 0,
    learned_pattern         TEXT,
    confidence_in_pattern   DECIMAL(5,2),
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_learning_farmer ON farmer_learning_history(farmer_id, created_at DESC);
CREATE INDEX idx_learning_crop ON farmer_learning_history(crop_type, issue_type);
CREATE INDEX idx_learning_success ON farmer_learning_history(outcome_success);

-- ============================================================
-- 5. MARKET PRICE HISTORY (Persistent price tracking)
-- Stores all market prices for trend analysis
-- ============================================================
CREATE TABLE IF NOT EXISTS market_price_history (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop_type               VARCHAR(100) NOT NULL,
    market_name             VARCHAR(100) NOT NULL,
    county                  VARCHAR(100),
    price_kes_per_kg        DECIMAL(10,2) NOT NULL,
    unit                    VARCHAR(20) DEFAULT 'kg',
    quality_grade           VARCHAR(5),
    volume_kg               DECIMAL(14,2),
    source                  VARCHAR(50) DEFAULT 'api',
    recorded_date           DATE NOT NULL,
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_market_history_crop ON market_price_history(crop_type, recorded_date DESC);
CREATE INDEX idx_market_history_market ON market_price_history(market_name, recorded_date DESC);
CREATE INDEX idx_market_history_date ON market_price_history(recorded_date DESC);

-- ============================================================
-- 6. CROP YIELD HISTORY (Enhanced with season tracking)
-- ============================================================
ALTER TABLE crop_yield_records ADD COLUMN IF NOT EXISTS season VARCHAR(20);
ALTER TABLE crop_yield_records ADD COLUMN IF NOT EXISTS planting_date DATE;
ALTER TABLE crop_yield_records ADD COLUMN IF NOT EXISTS harvest_date DATE;
ALTER TABLE crop_yield_records ADD COLUMN IF NOT EXISTS weather_summary JSONB;
ALTER TABLE crop_yield_records ADD COLUMN IF NOT EXISTS challenges TEXT[];
ALTER TABLE crop_yield_records ADD COLUMN IF NOT EXISTS successes TEXT[];

-- ============================================================
-- 7. SOIL HEALTH HISTORY (Time-series soil data)
-- ============================================================
CREATE TABLE IF NOT EXISTS soil_health_history (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farmer_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    field_name              VARCHAR(100),
    test_date               DATE NOT NULL,
    ph                      DECIMAL(4,2),
    nitrogen_ppm            DECIMAL(8,2),
    phosphorus_ppm          DECIMAL(8,2),
    potassium_ppm           DECIMAL(8,2),
    calcium_ppm             DECIMAL(8,2),
    magnesium_ppm           DECIMAL(8,2),
    organic_matter_pct      DECIMAL(5,2),
    soil_type               VARCHAR(100),
    texture                 VARCHAR(50), -- sandy, loamy, clay
    drainage_rating         VARCHAR(20), -- good, moderate, poor
    recommendations         TEXT,
    lab_name                VARCHAR(200),
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_soil_history_farmer ON soil_health_history(farmer_id, test_date DESC);
CREATE INDEX idx_soil_history_field ON soil_health_history(farmer_id, field_name);

-- ============================================================
-- 8. DISEASE OUTBREAK HISTORY (Regional tracking)
-- ============================================================
CREATE TABLE IF NOT EXISTS disease_outbreak_history (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    disease_name            VARCHAR(200) NOT NULL,
    crop_type               VARCHAR(100) NOT NULL,
    county                  VARCHAR(100),
    sub_county              VARCHAR(100),
    latitude                DECIMAL(10,8),
    longitude               DECIMAL(11,8),
    severity                VARCHAR(20), -- low, medium, high, critical
    affected_area_ha        DECIMAL(10,2),
    affected_farmers        INTEGER,
    outbreak_start_date     DATE NOT NULL,
    outbreak_end_date       DATE,
    weather_conditions      JSONB,
    reported_by             UUID REFERENCES users(id),
    verified_by             UUID REFERENCES users(id),
    verified_at             TIMESTAMPTZ,
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_outbreak_disease ON disease_outbreak_history(disease_name, outbreak_start_date DESC);
CREATE INDEX idx_outbreak_county ON disease_outbreak_history(county, outbreak_start_date DESC);
CREATE INDEX idx_outbreak_crop ON disease_outbreak_history(crop_type);

-- ============================================================
-- 9. AI MODEL PERFORMANCE HISTORY (The Machine tracks its own accuracy)
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_model_performance (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    model_name              VARCHAR(100) NOT NULL, -- disease_detection, yield_prediction, pest_prediction
    model_version           VARCHAR(20),
    prediction_count        INTEGER DEFAULT 0,
    correct_predictions     INTEGER DEFAULT 0,
    incorrect_predictions   INTEGER DEFAULT 0,
    average_confidence      DECIMAL(5,2),
    average_accuracy        DECIMAL(5,2),
    last_trained_at         TIMESTAMPTZ,
    training_data_size      INTEGER,
    validation_accuracy     DECIMAL(5,2),
    notes                   TEXT,
    recorded_at             TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_model_performance ON ai_model_performance(model_name, recorded_at DESC);

-- ============================================================
-- 10. INSIGHTS GENERATED (The Machine's discoveries)
-- ============================================================
CREATE TABLE IF NOT EXISTS generated_insights (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farmer_id               UUID REFERENCES users(id),
    insight_type            VARCHAR(50) NOT NULL, -- pattern, anomaly, opportunity, warning
    title                   VARCHAR(300) NOT NULL,
    description             TEXT NOT NULL,
    confidence_score        DECIMAL(5,2),
    supporting_data         JSONB,
    recommendation          TEXT,
    is_actionable           BOOLEAN DEFAULT TRUE,
    is_read                 BOOLEAN DEFAULT FALSE,
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_insights_farmer ON generated_insights(farmer_id, created_at DESC);
CREATE INDEX idx_insights_type ON generated_insights(insight_type, created_at DESC);

-- ============================================================
-- Grant permissions
-- ============================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agriai_user') THEN
        GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agriai_user;
        GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agriai_user;
    END IF;
END;
$$;