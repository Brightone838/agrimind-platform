-- ============================================================
-- LAYER 1: GOVERNMENT DATA (KALRO, MoA Kenya)
-- Agricultural advisories, county statistics
-- ============================================================

-- KALRO agricultural advisories
CREATE TABLE IF NOT EXISTS government_advisories (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title               VARCHAR(300) NOT NULL,
    message             TEXT NOT NULL,
    advisory_type       VARCHAR(50),
    crop_types          TEXT[] DEFAULT '{}',
    counties            TEXT[] DEFAULT '{}',
    severity            VARCHAR(20) DEFAULT 'info',
    recommended_action  TEXT,
    source              VARCHAR(100) DEFAULT 'KALRO',
    source_url          TEXT,
    valid_from          DATE,
    valid_to            DATE,
    is_active           BOOLEAN DEFAULT TRUE,
    published_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_advisories_crop ON government_advisories USING gin(crop_types);
CREATE INDEX idx_advisories_county ON government_advisories USING gin(counties);
CREATE INDEX idx_advisories_active ON government_advisories(is_active, valid_to);

-- County agricultural statistics
CREATE TABLE IF NOT EXISTS county_agriculture_stats (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    county              VARCHAR(100) NOT NULL,
    year                INTEGER NOT NULL,
    total_farmers       INTEGER,
    total_farm_area_ha  DECIMAL(12,2),
    avg_farm_size_ha    DECIMAL(6,2),
    irrigation_coverage_pct DECIMAL(5,2),
    main_crops          TEXT[] DEFAULT '{}',
    extension_officers  INTEGER,
    food_security_index DECIMAL(5,2),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(county, year)
);

CREATE INDEX idx_county_stats ON county_agriculture_stats(county, year DESC);
