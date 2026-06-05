-- ═══════════════════════════════════════════════════════════
-- AgriMind IoT Schema
-- Run AFTER init.sql
-- ═══════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── SENSOR DEVICES ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sensor_devices (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_uid        VARCHAR(64) UNIQUE NOT NULL,
  name              VARCHAR(200) NOT NULL,
  type              VARCHAR(50) NOT NULL
                      CHECK (type IN ('soil_moisture','soil_ph','temperature_humidity','npk',
                                      'ec_conductivity','light','co2','water_flow',
                                      'weather_station','multi_sensor')),
  field_name        VARCHAR(100),
  latitude          DECIMAL(10,8),
  longitude         DECIMAL(11,8),
  firmware_version  VARCHAR(20),
  battery_level     SMALLINT CHECK (battery_level BETWEEN 0 AND 100),
  signal_strength   SMALLINT,
  is_active         BOOLEAN     DEFAULT TRUE,
  is_online         BOOLEAN     DEFAULT FALSE,
  last_seen         TIMESTAMPTZ,
  calibration       JSONB       DEFAULT '{}',
  config            JSONB       DEFAULT '{}',
  alert_thresholds  JSONB       DEFAULT '{
    "soil_moisture": {"min": 30, "max": 80},
    "temperature":   {"min": 10, "max": 38},
    "humidity":      {"min": 40, "max": 90},
    "ph":            {"min": 5.5, "max": 7.5}
  }',
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sensor_devices_farmer_id   ON sensor_devices(farmer_id);
CREATE INDEX IF NOT EXISTS idx_sensor_devices_device_uid  ON sensor_devices(device_uid);
CREATE INDEX IF NOT EXISTS idx_sensor_devices_is_online   ON sensor_devices(is_online);
CREATE INDEX IF NOT EXISTS idx_sensor_devices_type        ON sensor_devices(type);

-- ── SENSOR READINGS ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS sensor_readings (
  id                UUID    DEFAULT uuid_generate_v4(),
  device_id         UUID    NOT NULL REFERENCES sensor_devices(id) ON DELETE CASCADE,
  farmer_id         UUID    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  soil_moisture     DECIMAL(5,2),
  soil_temperature  DECIMAL(5,2),
  soil_ph           DECIMAL(4,2),
  ec                DECIMAL(8,2),
  nitrogen          DECIMAL(8,2),
  phosphorus        DECIMAL(8,2),
  potassium         DECIMAL(8,2),
  calcium           DECIMAL(8,2),
  magnesium         DECIMAL(8,2),
  organic_matter    DECIMAL(5,2),
  air_temperature   DECIMAL(5,2),
  air_humidity      DECIMAL(5,2),
  air_pressure      DECIMAL(8,2),
  wind_speed        DECIMAL(6,2),
  wind_direction    SMALLINT  CHECK (wind_direction BETWEEN 0 AND 360),
  rainfall          DECIMAL(6,2),
  uv_index          DECIMAL(4,2),
  light_lux         INTEGER,
  co2_ppm           INTEGER,
  water_flow_lpm    DECIMAL(8,2),
  water_level_pct   DECIMAL(5,2),
  vpd               DECIMAL(5,3),
  heat_index        DECIMAL(5,2),
  dew_point         DECIMAL(5,2),
  raw_payload       JSONB,
  battery_at_read   SMALLINT  CHECK (battery_at_read BETWEEN 0 AND 100),
  recorded_at       TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (id, recorded_at)
) PARTITION BY RANGE (recorded_at);

-- Monthly partitions (create as needed)
CREATE TABLE IF NOT EXISTS sensor_readings_2025_01 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_02 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_03 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_04 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_05 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_06 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_07 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_08 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_09 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_10 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_11 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2025_12 PARTITION OF sensor_readings
  FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2026_01 PARTITION OF sensor_readings
  FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE IF NOT EXISTS sensor_readings_2026_06 PARTITION OF sensor_readings
  FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE IF NOT EXISTS sensor_readings_default PARTITION OF sensor_readings DEFAULT;

CREATE INDEX IF NOT EXISTS idx_sensor_readings_device_id  ON sensor_readings(device_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_farmer_id  ON sensor_readings(farmer_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_recorded   ON sensor_readings(recorded_at DESC);

-- ── AI FARM DECISIONS ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS ai_farm_decisions (
  id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id               UUID REFERENCES sensor_devices(id),
  reading_id              UUID,
  decision_type           VARCHAR(50)
                            CHECK (decision_type IN ('irrigation','fertilization','pesticide',
                                                      'soil_correction','planting_advice',
                                                      'harvest_alert','disease_risk',
                                                      'climate_response','full_analysis')),
  priority                VARCHAR(20) DEFAULT 'medium'
                            CHECK (priority IN ('low','medium','high','critical')),
  status                  VARCHAR(20) DEFAULT 'active'
                            CHECK (status IN ('active','acknowledged','dismissed','resolved')),
  sensor_snapshot         JSONB NOT NULL,
  weather_snapshot        JSONB,
  summary                 TEXT NOT NULL,
  actions                 JSONB DEFAULT '[]',
  crop_suitability        JSONB DEFAULT '[]',
  risk_scores             JSONB DEFAULT '{}',
  confidence              DECIMAL(5,2),
  model_version           VARCHAR(20),
  irrigation_needed       BOOLEAN,
  water_quantity_liters   DECIMAL(10,2),
  irrigation_duration_min INTEGER,
  irrigation_timing       VARCHAR(50),
  farmer_feedback         VARCHAR(20),
  resolved_at             TIMESTAMPTZ,
  created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_decisions_farmer_id  ON ai_farm_decisions(farmer_id);
CREATE INDEX IF NOT EXISTS idx_ai_decisions_status     ON ai_farm_decisions(status);
CREATE INDEX IF NOT EXISTS idx_ai_decisions_priority   ON ai_farm_decisions(priority);
CREATE INDEX IF NOT EXISTS idx_ai_decisions_created    ON ai_farm_decisions(created_at DESC);

-- ── IRRIGATION SCHEDULES ──────────────────────────────────
CREATE TABLE IF NOT EXISTS irrigation_schedules (
  id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id                 UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_name                VARCHAR(100),
  device_id                 UUID REFERENCES sensor_devices(id),
  schedule_type             VARCHAR(30) DEFAULT 'ai_recommended'
                              CHECK (schedule_type IN ('ai_recommended','manual','fixed')),
  is_active                 BOOLEAN     DEFAULT TRUE,
  cron_expression           VARCHAR(50),
  next_run                  TIMESTAMPTZ,
  last_run                  TIMESTAMPTZ,
  duration_minutes          INTEGER     DEFAULT 30,
  water_quantity_liters     DECIMAL(10,2),
  trigger_conditions        JSONB       DEFAULT '{}',
  override_active           BOOLEAN     DEFAULT FALSE,
  total_runs                INTEGER     DEFAULT 0,
  total_water_used_liters   DECIMAL(12,2) DEFAULT 0,
  created_at                TIMESTAMPTZ DEFAULT NOW(),
  updated_at                TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_irrigation_farmer_id ON irrigation_schedules(farmer_id);
CREATE INDEX IF NOT EXISTS idx_irrigation_is_active ON irrigation_schedules(is_active);
CREATE INDEX IF NOT EXISTS idx_irrigation_next_run  ON irrigation_schedules(next_run);

-- ── CROP SUITABILITY ANALYSES ─────────────────────────────
CREATE TABLE IF NOT EXISTS crop_suitability_analyses (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_name          VARCHAR(100),
  input_data          JSONB NOT NULL,
  results             JSONB NOT NULL,
  top_recommendation  VARCHAR(100),
  ai_narrative        TEXT,
  valid_until         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_suitability_farmer_id ON crop_suitability_analyses(farmer_id);
CREATE INDEX IF NOT EXISTS idx_suitability_created   ON crop_suitability_analyses(created_at DESC);

-- ── PEST TRAP EVENTS ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS pest_trap_events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id       UUID REFERENCES sensor_devices(id),
  pest_detected   VARCHAR(100),
  count           INTEGER     DEFAULT 0,
  severity        VARCHAR(20) DEFAULT 'low'
                    CHECK (severity IN ('low','medium','high','critical')),
  image_url       TEXT,
  ai_confidence   DECIMAL(5,2),
  recommendations JSONB       DEFAULT '[]',
  recorded_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pest_farmer_id  ON pest_trap_events(farmer_id);
CREATE INDEX IF NOT EXISTS idx_pest_severity   ON pest_trap_events(severity);
CREATE INDEX IF NOT EXISTS idx_pest_recorded   ON pest_trap_events(recorded_at DESC);

-- Grant permissions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agriai_user') THEN
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agriai_user';
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agriai_user';
  END IF;
END;
$$;