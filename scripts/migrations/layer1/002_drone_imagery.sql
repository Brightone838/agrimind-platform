-- ============================================================
-- LAYER 1: DRONE IMAGERY
-- Drone-captured multispectral and RGB imagery
-- ============================================================

-- Drone imagery records
CREATE TABLE IF NOT EXISTS drone_imagery (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farm_id             UUID NOT NULL REFERENCES users(id),
    image_url           TEXT NOT NULL,
    thumbnail_url       TEXT,
    image_type          VARCHAR(50) DEFAULT 'rgb', -- rgb, multispectral, thermal, ndvi
    drone_model         VARCHAR(100),
    altitude_m          DECIMAL(8,2),
    gsd_cm_per_pixel    DECIMAL(5,2),
    latitude            DECIMAL(10,8),
    longitude           DECIMAL(11,8),
    captured_at         TIMESTAMPTZ NOT NULL,
    processed_at        TIMESTAMPTZ,
    analysis_result     JSONB,
    health_score        INTEGER,
    problem_areas       JSONB,
    orthomosaic_url     TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_drone_farm ON drone_imagery(farm_id, captured_at DESC);
CREATE INDEX idx_drone_date ON drone_imagery(captured_at DESC);
CREATE INDEX idx_drone_health ON drone_imagery(health_score);

-- Drone flight missions
CREATE TABLE IF NOT EXISTS drone_missions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farm_id             UUID NOT NULL REFERENCES users(id),
    mission_name        VARCHAR(200),
    drone_type          VARCHAR(100),
    start_time          TIMESTAMPTZ NOT NULL,
    end_time            TIMESTAMPTZ,
    waypoints           JSONB,
    area_covered_ha     DECIMAL(10,2),
    images_captured     INTEGER DEFAULT 0,
    status              VARCHAR(20) DEFAULT 'planned',
    pilot_name          VARCHAR(100),
    notes               TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_mission_farm ON drone_missions(farm_id, start_time DESC);
