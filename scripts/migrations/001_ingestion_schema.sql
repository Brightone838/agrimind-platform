-- ============================================================
-- LAYER 2: DATA INGESTION BUS - COMPLETE SCHEMA
-- Run this BEFORE init.sql or as standalone migration
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. DATA SOURCES REGISTRY
-- Tracks every data source feeding into the system
-- ============================================================
CREATE TABLE IF NOT EXISTS data_sources (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_name                 VARCHAR(100) UNIQUE NOT NULL,
    source_type                 VARCHAR(50) NOT NULL,
    description                 TEXT,
    ingestion_endpoint          TEXT,
    api_key_required            BOOLEAN DEFAULT FALSE,
    auth_config                 JSONB DEFAULT '{}',
    is_active                   BOOLEAN DEFAULT TRUE,
    ingestion_frequency_minutes INTEGER DEFAULT 60,
    priority                    INTEGER DEFAULT 5,
    last_ingestion_at           TIMESTAMPTZ,
    last_success_at             TIMESTAMPTZ,
    last_error_at               TIMESTAMPTZ,
    total_ingested              BIGINT DEFAULT 0,
    total_failed                BIGINT DEFAULT 0,
    config                      JSONB DEFAULT '{}',
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 2. RAW PAYLOAD TABLE (THE INGESTION BUS CORE)
-- Every incoming data point lands here first
-- ============================================================
CREATE TABLE IF NOT EXISTS raw_payload (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_id                   VARCHAR(100) NOT NULL,
    source_record_id            VARCHAR(255),
    raw_payload                 JSONB NOT NULL,
    payload_hash                VARCHAR(64) GENERATED ALWAYS AS (encode(digest(raw_payload::text, 'sha256'), 'hex')) STORED,
    received_at                 TIMESTAMPTZ DEFAULT NOW(),
    status                      VARCHAR(20) DEFAULT 'pending',
    validation_errors           JSONB,
    pipeline_step               VARCHAR(50) DEFAULT 'collect',
    pipeline_step_error_msg     TEXT,
    retry_count                 INTEGER DEFAULT 0,
    max_retries                 INTEGER DEFAULT 3,
    processed_at                TIMESTAMPTZ,
    processing_time_ms          INTEGER,
    geo_tag                     JSONB,
    metadata                    JSONB,
    ingested_by                 VARCHAR(100),
    created_at                  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 3. DATA QUALITY RULES
-- Validation rules for each data source type
-- ============================================================
CREATE TABLE IF NOT EXISTS data_quality_rules (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_type                 VARCHAR(50) NOT NULL,
    field_path                  TEXT NOT NULL,
    rule_type                   VARCHAR(50) NOT NULL,
    rule_value                  JSONB NOT NULL,
    error_message               TEXT NOT NULL,
    is_active                   BOOLEAN DEFAULT TRUE,
    priority                    INTEGER DEFAULT 5,
    created_at                  TIMESTAMPTZ DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 4. INGESTION LOGS (AUDIT TRAIL)
-- Complete traceability of every ingestion event
-- ============================================================
CREATE TABLE IF NOT EXISTS ingestion_logs (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_id                   VARCHAR(100),
    payload_id                  UUID REFERENCES raw_payload(id) ON DELETE SET NULL,
    event_type                  VARCHAR(50) NOT NULL,
    message                     TEXT,
    details                     JSONB,
    created_at                  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 5. PROCESSED DATA STORES (Target tables)
-- ============================================================

-- Weather readings (processed)
CREATE TABLE IF NOT EXISTS weather_readings (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_payload_id           UUID REFERENCES raw_payload(id),
    temperature_c               DECIMAL(5,2),
    humidity_pct                DECIMAL(5,2),
    wind_speed_kmh              DECIMAL(6,2),
    rainfall_mm                 DECIMAL(8,2),
    pressure_hpa                DECIMAL(8,2),
    description                 TEXT,
    city                        VARCHAR(100),
    county                      VARCHAR(100),
    latitude                    DECIMAL(10,8),
    longitude                   DECIMAL(11,8),
    recorded_at                 TIMESTAMPTZ DEFAULT NOW(),
    created_at                  TIMESTAMPTZ DEFAULT NOW()
);

-- Sensor readings (processed from IoT)
CREATE TABLE IF NOT EXISTS sensor_readings_processed (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_payload_id           UUID REFERENCES raw_payload(id),
    device_id                   UUID,
    farmer_id                   UUID,
    soil_moisture_pct           DECIMAL(5,2),
    soil_temperature_c          DECIMAL(5,2),
    soil_ph                     DECIMAL(4,2),
    ec_us_per_cm                DECIMAL(8,2),
    nitrogen_ppm                DECIMAL(8,2),
    phosphorus_ppm              DECIMAL(8,2),
    potassium_ppm               DECIMAL(8,2),
    air_temperature_c           DECIMAL(5,2),
    air_humidity_pct            DECIMAL(5,2),
    recorded_at                 TIMESTAMPTZ DEFAULT NOW(),
    created_at                  TIMESTAMPTZ DEFAULT NOW()
);

-- Market prices (processed)
CREATE TABLE IF NOT EXISTS market_prices_processed (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_payload_id           UUID REFERENCES raw_payload(id),
    crop_type                   VARCHAR(100) NOT NULL,
    market_name                 VARCHAR(100) NOT NULL,
    county                      VARCHAR(100),
    price_kes_per_unit          DECIMAL(12,2) NOT NULL,
    unit                        VARCHAR(20) DEFAULT 'kg',
    quality_grade               VARCHAR(5),
    recorded_date               DATE NOT NULL,
    recorded_at                 TIMESTAMPTZ DEFAULT NOW(),
    created_at                  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 6. INDEXES FOR PERFORMANCE
-- ============================================================
CREATE INDEX idx_raw_payload_status ON raw_payload(status, pipeline_step);
CREATE INDEX idx_raw_payload_source ON raw_payload(source_id, received_at DESC);
CREATE INDEX idx_raw_payload_received ON raw_payload(received_at DESC);
CREATE INDEX idx_raw_payload_hash ON raw_payload(payload_hash);
CREATE INDEX idx_raw_payload_geo ON raw_payload USING gin(geo_tag);
CREATE INDEX idx_ingestion_logs_source ON ingestion_logs(source_id, created_at DESC);
CREATE INDEX idx_ingestion_logs_payload ON ingestion_logs(payload_id);
CREATE INDEX idx_weather_county ON weather_readings(county, recorded_at DESC);
CREATE INDEX idx_weather_recorded ON weather_readings(recorded_at DESC);
CREATE INDEX idx_sensors_processed_device ON sensor_readings_processed(device_id, recorded_at DESC);
CREATE INDEX idx_sensors_processed_farmer ON sensor_readings_processed(farmer_id, recorded_at DESC);
CREATE INDEX idx_market_crop_date ON market_prices_processed(crop_type, recorded_date DESC);
CREATE INDEX idx_market_market ON market_prices_processed(market_name, recorded_date DESC);

-- ============================================================
-- 7. SEED DATA SOURCES (Your leader's 13 sources)
-- ============================================================
INSERT INTO data_sources (source_name, source_type, description, ingestion_frequency_minutes, priority, config) VALUES
    ('weather_openweather', 'api', 'OpenWeatherMap API - real-time weather and 5-day forecast', 30, 1, 
     '{"endpoint": "https://api.openweathermap.org/data/2.5", "requires_location": true}'),
    ('weather_manual', 'manual', 'Farmer-submitted weather observations via USSD/SMS', 0, 8,
     '{"supports_sms": true, "supports_ussd": true}'),
    ('iot_soil_moisture', 'sensor', 'Wireless soil moisture sensors (LoRaWAN network)', 15, 2,
     '{"protocol": "mqtt", "topic": "sensors/soil_moisture"}'),
    ('iot_soil_ph', 'sensor', 'Soil pH sensors', 60, 2,
     '{"protocol": "mqtt", "topic": "sensors/soil_ph"}'),
    ('iot_npk', 'sensor', 'NPK nutrient sensors - Nitrogen, Phosphorus, Potassium', 60, 2,
     '{"protocol": "mqtt", "topic": "sensors/npk"}'),
    ('iot_weather_station', 'sensor', 'On-farm weather stations (Davis, Ambient Weather)', 30, 2,
     '{"protocol": "mqtt", "topic": "sensors/weather"}'),
    ('market_nairobi', 'api', 'Nairobi City Market - daily produce prices', 60, 3,
     '{"endpoint": "https://api.agriexchange.co.ke/nairobi"}'),
    ('market_kisumu', 'api', 'Kisumu Market - daily produce prices', 60, 3,
     '{"endpoint": "https://api.agriexchange.co.ke/kisumu"}'),
    ('market_mombasa', 'api', 'Mombasa Market - daily produce prices', 60, 3,
     '{"endpoint": "https://api.agriexchange.co.ke/mombasa"}'),
    ('market_manual', 'manual', 'Farmer-reported market prices via WhatsApp bot', 0, 7,
     '{"supports_whatsapp": true, "supports_image": true}'),
    ('farmer_disease_report', 'manual', 'Farmer-reported disease outbreaks with images', 0, 4,
     '{"supports_image": true, "requires_verification": true}'),
    ('farmer_yield_report', 'manual', 'Farmer-reported harvest yields post-harvest', 0, 5,
     '{"seasonal": true}'),
    ('government_kalro', 'api', 'KALRO agricultural advisories and research', 1440, 6,
     '{"endpoint": "https://kalro.go.ke/api/advisories"}'),
    ('government_moa', 'api', 'Ministry of Agriculture - county-level data', 1440, 6,
     '{"endpoint": "https://moa.go.ke/api/county_data"}'),
    ('satellite_sentinel', 'api', 'Sentinel-2 NDVI and crop health indices', 4320, 4,
     '{"requires_bbox": true, "requires_date_range": true}'),
    ('drone_survey', 'file', 'Drone imagery and multispectral data uploads', 0, 6,
     '{"supports_geotiff": true, "supports_orthomosaic": true}')
ON CONFLICT (source_name) DO UPDATE SET 
    description = EXCLUDED.description,
    config = EXCLUDED.config,
    updated_at = NOW();

-- ============================================================
-- 8. SEED QUALITY RULES (Validation rules from your leader's image)
-- ============================================================
INSERT INTO data_quality_rules (source_type, field_path, rule_type, rule_value, error_message, priority) VALUES
    -- Weather rules
    ('weather', 'temp', 'range', '{"min": -10, "max": 50}', 'Temperature out of valid range for Kenya', 1),
    ('weather', 'humidity', 'range', '{"min": 0, "max": 100}', 'Humidity must be between 0-100%', 1),
    ('weather', 'wind_speed', 'range', '{"min": 0, "max": 200}', 'Wind speed out of valid range', 2),
    ('weather', 'rainfall', 'range', '{"min": 0, "max": 500}', 'Rainfall amount unrealistic', 2),
    
    -- Sensor rules
    ('sensor', 'soil_moisture', 'range', '{"min": 0, "max": 100}', 'Soil moisture sensor reading out of range', 1),
    ('sensor', 'soil_ph', 'range', '{"min": 3, "max": 10}', 'Soil pH sensor reading out of range', 1),
    ('sensor', 'nitrogen', 'range', '{"min": 0, "max": 500}', 'Nitrogen reading out of range', 2),
    ('sensor', 'ec', 'range', '{"min": 0, "max": 5000}', 'Electrical conductivity reading out of range', 2),
    
    -- Market rules
    ('market', 'price', 'range', '{"min": 0, "max": 10000}', 'Price out of reasonable range for Kenya', 1),
    ('market', 'price', 'required', '{"exists": true}', 'Price is required for market data', 1),
    ('market', 'crop_type', 'required', '{"exists": true}', 'Crop type is required', 1),
    
    -- Farmer report rules
    ('farmer', 'disease_name', 'required', '{"exists": true}', 'Disease name required', 1),
    ('farmer', 'crop_type', 'required', '{"exists": true}', 'Crop type required for disease report', 1),
    ('farmer', 'severity', 'enum', '{"values": ["low", "medium", "high", "critical"]}', 'Severity must be one of: low, medium, high, critical', 2)
ON CONFLICT DO NOTHING;

-- ============================================================
-- 9. HELPER FUNCTIONS
-- ============================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to tables that need updated_at
CREATE TRIGGER update_data_sources_updated_at
    BEFORE UPDATE ON data_sources
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_quality_rules_updated_at
    BEFORE UPDATE ON data_quality_rules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 10. VIEWS for Your Leader's Dashboard (Queries 7, 8, 15)
-- ============================================================

-- Query 7: High-Risk Farm View
CREATE OR REPLACE VIEW high_risk_farms AS
SELECT 
    fp.id as farm_id,
    fp.farm_name,
    fp.user_id,
    fp.farm_location,
    fp.latitude,
    fp.longitude,
    u.phone,
    u.email,
    COALESCE(highest_risk.disease_name, 'None') as primary_threat,
    COALESCE(highest_risk.confidence, 0) as risk_confidence,
    COALESCE(soil_stats.avg_moisture, 0) as avg_soil_moisture,
    COALESCE(soil_stats.avg_ph, 0) as avg_soil_ph,
    COALESCE(recent_scans.scan_count, 0) as scans_last_7_days,
    CASE 
        WHEN COALESCE(highest_risk.confidence, 0) > 85 THEN 'CRITICAL'
        WHEN COALESCE(highest_risk.confidence, 0) > 70 THEN 'HIGH'
        WHEN COALESCE(highest_risk.confidence, 0) > 50 THEN 'MODERATE'
        ELSE 'LOW'
    END as risk_level,
    CASE 
        WHEN COALESCE(soil_stats.avg_moisture, 100) < 30 THEN 'DROUGHT_STRESS'
        WHEN COALESCE(highest_risk.confidence, 0) > 70 THEN 'IMMEDIATE_ACTION'
        ELSE 'MONITORING'
    END as alert_status,
    NOW() as evaluated_at
FROM farmer_profiles fp
JOIN users u ON u.id = fp.user_id
LEFT JOIN (
    SELECT 
        farmer_id,
        MAX(confidence_score) as confidence,
        FIRST_VALUE(disease_name) OVER (PARTITION BY farmer_id ORDER BY confidence_score DESC) as disease_name
    FROM detections 
    WHERE created_at > NOW() - INTERVAL '7 days'
    GROUP BY farmer_id, disease_name, confidence_score
) highest_risk ON highest_risk.farmer_id = fp.user_id
LEFT JOIN (
    SELECT 
        farmer_id,
        AVG(soil_moisture) as avg_moisture,
        AVG(ph) as avg_ph
    FROM soil_readings
    WHERE reading_date > NOW() - INTERVAL '3 days'
    GROUP BY farmer_id
) soil_stats ON soil_stats.farmer_id = fp.user_id
LEFT JOIN (
    SELECT 
        farmer_id,
        COUNT(*) as scan_count
    FROM detections
    WHERE created_at > NOW() - INTERVAL '7 days'
    GROUP BY farmer_id
) recent_scans ON recent_scans.farmer_id = fp.user_id
WHERE u.is_active = true;

-- Query 8: Latest Weather by County
CREATE OR REPLACE VIEW latest_weather_by_county AS
SELECT DISTINCT ON (wr.county) 
    wr.county,
    wr.temperature_c as temperature,
    wr.humidity_pct as humidity,
    wr.wind_speed_kmh as wind_speed,
    wr.rainfall_mm as rainfall,
    wr.description,
    wr.recorded_at as weather_time,
    CASE 
        WHEN wr.humidity_pct > 80 AND wr.temperature_c BETWEEN 15 AND 25 THEN 'HIGH_DISEASE_RISK'
        WHEN wr.rainfall_mm > 20 THEN 'HEAVY_RAIN_WARNING'
        WHEN wr.temperature_c > 30 THEN 'HEAT_STRESS'
        ELSE 'NORMAL'
    END as alert_status
FROM weather_readings wr
WHERE wr.county IS NOT NULL
ORDER BY wr.county, wr.recorded_at DESC;

-- Query 15: Agri Data Pipeline & Farm Integration Dashboard
CREATE OR REPLACE VIEW agri_pipeline_dashboard AS
SELECT 
    COALESCE(rp.source_id, 'unknown') as data_source,
    ds.source_type,
    ds.is_active as source_active,
    COUNT(rp.id) as total_records_24h,
    SUM(CASE WHEN rp.status = 'completed' THEN 1 ELSE 0 END) as processed,
    SUM(CASE WHEN rp.status = 'failed' THEN 1 ELSE 0 END) as failed,
    SUM(CASE WHEN rp.status = 'pending' THEN 1 ELSE 0 END) as pending,
    ROUND(AVG(CASE WHEN rp.processing_time_ms IS NOT NULL THEN rp.processing_time_ms ELSE 0 END), 2) as avg_processing_ms,
    COUNT(DISTINCT fp.id) as farms_affected,
    COUNT(DISTINCT rp.geo_tag->>'county') as counties_covered,
    MIN(rp.received_at) as earliest_record,
    MAX(rp.received_at) as latest_record
FROM raw_payload rp
LEFT JOIN data_sources ds ON ds.source_name = rp.source_id
LEFT JOIN farmer_profiles fp ON fp.county = (rp.geo_tag->>'county')
WHERE rp.received_at > NOW() - INTERVAL '24 hours'
GROUP BY rp.source_id, ds.source_type, ds.is_active
ORDER BY total_records_24h DESC;

-- ============================================================
-- 11. GRANT PERMISSIONS
-- ============================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agriai_user') THEN
        GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agriai_user;
        GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agriai_user;
    END IF;
END;
$$;