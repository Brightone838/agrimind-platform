-- ============================================================
-- LAYER 1: LIVE MARKET PRICES
-- Real-time market price data
-- ============================================================

-- Live market price feeds
CREATE TABLE IF NOT EXISTS market_price_feeds (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source              VARCHAR(100) NOT NULL,
    crop_type           VARCHAR(100) NOT NULL,
    price_kes_per_kg    DECIMAL(10,2) NOT NULL,
    unit                VARCHAR(20) DEFAULT 'kg',
    quality_grade       VARCHAR(5),
    volume_kg           DECIMAL(12,2),
    recorded_at         TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_market_crop ON market_price_feeds(crop_type, recorded_at DESC);
CREATE INDEX idx_market_source ON market_price_feeds(source, recorded_at DESC);
CREATE INDEX idx_market_date ON market_price_feeds(recorded_at DESC);

-- Market price daily aggregates
CREATE TABLE IF NOT EXISTS market_price_daily (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source              VARCHAR(100) NOT NULL,
    crop_type           VARCHAR(100) NOT NULL,
    date                DATE NOT NULL,
    avg_price_kes       DECIMAL(10,2),
    min_price_kes       DECIMAL(10,2),
    max_price_kes       DECIMAL(10,2),
    price_change_pct    DECIMAL(6,2),
    UNIQUE(source, crop_type, date)
);

CREATE INDEX idx_market_daily_crop ON market_price_daily(crop_type, date DESC);