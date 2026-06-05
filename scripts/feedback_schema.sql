-- ═══════════════════════════════════════════════════════════
-- AgriMind Feedback & Learning Schema — Layer 10
-- Run AFTER init.sql and iot_schema.sql
-- ═══════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── INTERVENTION RECORDS ──────────────────────────────────
CREATE TABLE IF NOT EXISTS intervention_records (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  decision_id       UUID,
  detection_id      UUID,
  type              VARCHAR(50) NOT NULL,
  recommendation    TEXT NOT NULL,
  crop_type         VARCHAR(100),
  field_name        VARCHAR(100),
  farm_size_ha      DECIMAL(10,2),
  was_followed      BOOLEAN,
  partially_followed BOOLEAN DEFAULT FALSE,
  reason_not_followed TEXT,
  outcome_status    VARCHAR(20) DEFAULT 'pending',
  outcome_notes     TEXT,
  disease_resolved  BOOLEAN,
  yield_change_pct  DECIMAL(6,2),
  cost_of_action_kes DECIMAL(12,2),
  revenue_impact_kes DECIMAL(12,2),
  water_saved_liters DECIMAL(12,2),
  ai_confidence_at_recommendation DECIMAL(5,2),
  ai_was_correct    BOOLEAN,
  feedback_score    SMALLINT CHECK (feedback_score BETWEEN 1 AND 5),
  feedback_text     TEXT,
  recommended_at    TIMESTAMPTZ DEFAULT NOW(),
  actioned_at       TIMESTAMPTZ,
  outcome_recorded_at TIMESTAMPTZ,
  follow_up_due     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_interventions_farmer  ON intervention_records(farmer_id);
CREATE INDEX idx_interventions_status  ON intervention_records(outcome_status);
CREATE INDEX idx_interventions_type    ON intervention_records(type);
CREATE INDEX idx_interventions_follow  ON intervention_records(follow_up_due) WHERE follow_up_due IS NOT NULL;

-- ── FARM OUTCOMES ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS farm_outcomes (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  intervention_id       UUID REFERENCES intervention_records(id),
  season                VARCHAR(20),
  crop_type             VARCHAR(100),
  field_name            VARCHAR(100),
  disease_occurred      BOOLEAN,
  disease_name          VARCHAR(200),
  disease_severity_actual VARCHAR(20),
  yield_kg_per_ha       DECIMAL(10,2),
  yield_vs_last_season_pct DECIMAL(6,2),
  yield_vs_regional_avg_pct DECIMAL(6,2),
  irrigation_events     INTEGER,
  total_water_used_liters DECIMAL(14,2),
  water_cost_kes        DECIMAL(10,2),
  sale_price_kes_per_kg DECIMAL(10,2),
  total_revenue_kes     DECIMAL(14,2),
  farmer_satisfaction   SMALLINT CHECK (farmer_satisfaction BETWEEN 1 AND 5),
  would_use_again       BOOLEAN,
  notes                 TEXT,
  ai_prediction_was_accurate BOOLEAN,
  recorded_by           VARCHAR(20) DEFAULT 'farmer',
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_outcomes_farmer   ON farm_outcomes(farmer_id);
CREATE INDEX idx_outcomes_crop     ON farm_outcomes(crop_type);
CREATE INDEX idx_outcomes_season   ON farm_outcomes(season);

-- ── COMMUNITY DISEASE REPORTS ─────────────────────────────
CREATE TABLE IF NOT EXISTS community_disease_reports (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id           UUID NOT NULL REFERENCES users(id),
  county                VARCHAR(100),
  sub_county            VARCHAR(100),
  latitude              DECIMAL(10,8),
  longitude             DECIMAL(11,8),
  crop_type             VARCHAR(100),
  disease_name          VARCHAR(200),
  severity              VARCHAR(20) DEFAULT 'medium',
  affected_area_ha      DECIMAL(10,2),
  description           TEXT,
  images                TEXT[] DEFAULT '{}',
  verified              BOOLEAN DEFAULT FALSE,
  verified_by           UUID REFERENCES users(id),
  alert_sent            BOOLEAN DEFAULT FALSE,
  nearby_farmers_alerted INTEGER DEFAULT 0,
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_community_reports_county  ON community_disease_reports(county);
CREATE INDEX idx_community_reports_crop    ON community_disease_reports(crop_type);
CREATE INDEX idx_community_reports_geo     ON community_disease_reports(latitude, longitude);

-- ── MARKET PRICE HISTORY ──────────────────────────────────
CREATE TABLE IF NOT EXISTS market_price_records (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  crop_type         VARCHAR(100) NOT NULL,
  market            VARCHAR(100) NOT NULL,
  county            VARCHAR(100),
  price_kes_per_kg  DECIMAL(10,2) NOT NULL,
  quality_grade     VARCHAR(5) DEFAULT 'A',
  source            VARCHAR(20) DEFAULT 'manual',
  recorded_date     DATE NOT NULL,
  volume_kg         DECIMAL(14,2)
);

CREATE INDEX idx_market_prices_crop   ON market_price_records(crop_type, recorded_date DESC);
CREATE INDEX idx_market_prices_market ON market_price_records(market, crop_type);

-- ── CROP YIELD RECORDS ────────────────────────────────────
CREATE TABLE IF NOT EXISTS crop_yield_records (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  crop_type         VARCHAR(100) NOT NULL,
  season            VARCHAR(20),
  year              SMALLINT,
  field_name        VARCHAR(100),
  area_ha           DECIMAL(10,2),
  yield_kg          DECIMAL(12,2),
  yield_kg_per_ha   DECIMAL(10,2),
  revenue_kes       DECIMAL(14,2),
  input_cost_kes    DECIMAL(14,2),
  profit_kes        DECIMAL(14,2),
  diseases_encountered TEXT[] DEFAULT '{}',
  interventions_used   TEXT[] DEFAULT '{}',
  weather_season    VARCHAR(20) DEFAULT 'normal',
  ai_assisted       BOOLEAN DEFAULT FALSE,
  notes             TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_yields_farmer ON crop_yield_records(farmer_id, year DESC);
CREATE INDEX idx_yields_crop   ON crop_yield_records(crop_type, year DESC);

-- ── FARMER GROUPS / COOPERATIVES ──────────────────────────
CREATE TABLE IF NOT EXISTS farmer_groups (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(200) NOT NULL,
  type          VARCHAR(30) DEFAULT 'self_help_group',
  county        VARCHAR(100),
  sub_county    VARCHAR(100),
  latitude      DECIMAL(10,8),
  longitude     DECIMAL(11,8),
  leader_id     UUID REFERENCES users(id),
  member_count  INTEGER DEFAULT 0,
  primary_crops TEXT[] DEFAULT '{}',
  contact_phone VARCHAR(20),
  contact_email VARCHAR(255),
  is_active     BOOLEAN DEFAULT TRUE,
  mpesa_paybill VARCHAR(20),
  description   TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS farmer_group_members (
  id        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  group_id  UUID NOT NULL REFERENCES farmer_groups(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role      VARCHAR(20) DEFAULT 'member',
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(group_id, farmer_id)
);

CREATE INDEX idx_group_members_farmer ON farmer_group_members(farmer_id);
CREATE INDEX idx_group_members_group  ON farmer_group_members(group_id);

-- ── KNOWLEDGE BASE ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS knowledge_entries (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title         VARCHAR(300) NOT NULL,
  category      VARCHAR(50) NOT NULL,
  crop_types    TEXT[] DEFAULT '{}',
  content_en    TEXT NOT NULL,
  content_sw    TEXT,
  content_luo   TEXT,
  tags          TEXT[] DEFAULT '{}',
  source        VARCHAR(300),
  source_url    TEXT,
  confidence_score DECIMAL(5,2),
  is_verified   BOOLEAN DEFAULT FALSE,
  view_count    INTEGER DEFAULT 0,
  helpful_count INTEGER DEFAULT 0,
  region        TEXT[] DEFAULT '{}',
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_knowledge_category ON knowledge_entries(category);
CREATE INDEX idx_knowledge_crops    ON knowledge_entries USING gin(crop_types);
CREATE INDEX idx_knowledge_tags     ON knowledge_entries USING gin(tags);

-- ── Grant permissions ──────────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agriai_user') THEN
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agriai_user';
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agriai_user';
  END IF;
END;
$$;