-- ============================================================
-- LAYER 1: SATELLITE IMAGERY (Sentinel-2, Landsat)
-- Crop health monitoring via NDVI and other indices
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Satellite imagery records
CREATE TABLE IF NOT EXISTS satellite_imagery (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farm_id             UUID REFERENCES users(id),
    county              VARCHAR(100),
    latitude            DECIMAL(10,8),
    longitude           DECIMAL(11,8),
    image_type          VARCHAR(50) DEFAULT 'ndvi',
    image_url           TEXT,
    thumbnail_url       TEXT,
    acquisition_date    DATE NOT NULL,
    resolution_m        INTEGER DEFAULT 10,
    cloud_cover_pct     DECIMAL(5,2),
    ndvi_min            DECIMAL(6,4),
    ndvi_max            DECIMAL(6,4),
    ndvi_mean           DECIMAL(6,4),
    evi_mean            DECIMAL(6,4),
    crop_health_class   VARCHAR(20),
    problem_area_geojson JSONB,
    source              VARCHAR(50) DEFAULT 'sentinel-2',
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_satellite_farm ON satellite_imagery(farm_id, acquisition_date DESC);
CREATE INDEX idx_satellite_county ON satellite_imagery(county, acquisition_date DESC);
CREATE INDEX idx_satellite_acquisition ON satellite_imagery(acquisition_date DESC);
CREATE INDEX idx_satellite_ndvi ON satellite_imagery(ndvi_mean);

-- NDVI time series for farms
CREATE TABLE IF NOT EXISTS satellite_ndvi_history (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farm_id             UUID NOT NULL REFERENCES users(id),
    recorded_date       DATE NOT NULL,
    ndvi_mean           DECIMAL(6,4),
    ndvi_min            DECIMAL(6,4),
    ndvi_max            DECIMAL(6,4),
    vegetation_health   VARCHAR(20),
    anomaly_pct         DECIMAL(5,2),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(farm_id, recorded_date)
);

CREATE INDEX idx_ndvi_farm_date ON satellite_ndvi_history(farm_id, recorded_date DESC);

-- Satellite problem areas
CREATE TABLE IF NOT EXISTS satellite_problem_areas (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farm_id             UUID REFERENCES users(id),
    imagery_id          UUID REFERENCES satellite_imagery(id),
    latitude            DECIMAL(10,8),
    longitude           DECIMAL(11,8),
    ndvi_value          DECIMAL(6,4),
    severity            VARCHAR(20),
    detected_at         TIMESTAMPTZ DEFAULT NOW(),
    resolved_at         TIMESTAMPTZ,
    resolution_notes    TEXT
);

CREATE INDEX idx_problem_farm ON satellite_problem_areas(farm_id, detected_at DESC);
CREATE INDEX idx_problem_severity ON satellite_problem_areas(severity);