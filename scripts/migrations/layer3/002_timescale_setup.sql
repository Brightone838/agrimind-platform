-- ============================================================
-- LAYER 3: TIMESCALE DB SETUP
-- Time-series optimization for historical data
-- Run AFTER 001_layer3_schema.sql
-- Requires TimescaleDB extension installed
-- ============================================================

-- Create TimescaleDB extension if not exists
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- ============================================================
-- Convert tables to hypertables for time-series optimization
-- ============================================================

-- 1. Historical weather (1-day chunks for efficient querying)
SELECT create_hypertable('historical_weather', 'recorded_at', 
    chunk_time_interval => INTERVAL '1 day',
    if_not_exists => TRUE);

-- 2. Market price history (1-month chunks)
SELECT create_hypertable('market_price_history', 'recorded_date',
    chunk_time_interval => INTERVAL '1 month',
    if_not_exists => TRUE);

-- 3. Soil health history (3-month chunks - fewer records)
SELECT create_hypertable('soil_health_history', 'test_date',
    chunk_time_interval => INTERVAL '3 months',
    if_not_exists => TRUE);

-- 4. Disease outbreak history (1-month chunks)
SELECT create_hypertable('disease_outbreak_history', 'outbreak_start_date',
    chunk_time_interval => INTERVAL '1 month',
    if_not_exists => TRUE);

-- ============================================================
-- CONTINUOUS AGGREGATES (Pre-computed daily/weekly/monthly views)
-- These dramatically speed up trend analysis queries
-- ============================================================

-- Daily weather summary by county
CREATE MATERIALIZED VIEW weather_daily_summary
WITH (timescaledb.continuous) AS
SELECT 
    time_bucket('1 day', recorded_at) AS day,
    county,
    AVG(temperature_c) as avg_temp,
    MAX(temperature_c) as max_temp,
    MIN(temperature_c) as min_temp,
    AVG(humidity_pct) as avg_humidity,
    MAX(humidity_pct) as max_humidity,
    SUM(rainfall_mm) as total_rainfall,
    AVG(wind_speed_kmh) as avg_wind,
    COUNT(*) as readings_count
FROM historical_weather
GROUP BY day, county;

-- Add refresh policy (refresh every hour)
SELECT add_continuous_aggregate_policy('weather_daily_summary',
    start_offset => INTERVAL '1 month',
    end_offset => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour');

-- Weekly market price summary by crop
CREATE MATERIALIZED VIEW market_weekly_summary
WITH (timescaledb.continuous) AS
SELECT 
    time_bucket('1 week', recorded_date) AS week,
    crop_type,
    market_name,
    AVG(price_kes_per_kg) as avg_price,
    MIN(price_kes_per_kg) as min_price,
    MAX(price_kes_per_kg) as max_price,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_kes_per_kg) as median_price,
    COUNT(*) as samples
FROM market_price_history
GROUP BY week, crop_type, market_name;

SELECT add_continuous_aggregate_policy('market_weekly_summary',
    start_offset => INTERVAL '3 months',
    end_offset => INTERVAL '1 day',
    schedule_interval => INTERVAL '1 day');

-- Monthly yield summary by farmer
CREATE MATERIALIZED VIEW yield_monthly_summary
WITH (timescaledb.continuous) AS
SELECT 
    time_bucket('1 month', created_at) AS month,
    farmer_id,
    crop_type,
    AVG(yield_kg_per_ha) as avg_yield,
    SUM(revenue_kes) as total_revenue,
    SUM(profit_kes) as total_profit,
    COUNT(*) as harvest_count
FROM crop_yield_records
WHERE created_at IS NOT NULL
GROUP BY month, farmer_id, crop_type;

SELECT add_continuous_aggregate_policy('yield_monthly_summary',
    start_offset => INTERVAL '6 months',
    end_offset => INTERVAL '1 day',
    schedule_interval => INTERVAL '1 day');

-- ============================================================
-- DATA RETENTION POLICIES (Automatic archival)
-- ============================================================

-- Keep raw weather data for 3 years, then compress
SELECT add_retention_policy('historical_weather', INTERVAL '3 years');
SELECT add_compression_policy('historical_weather', INTERVAL '6 months');

-- Keep market prices for 5 years
SELECT add_retention_policy('market_price_history', INTERVAL '5 years');

-- Keep soil data forever (important for long-term trends)
-- No retention policy - keep all soil data permanently

-- Keep disease outbreak data for 10 years
SELECT add_retention_policy('disease_outbreak_history', INTERVAL '10 years');

-- ============================================================
-- COMPRESSION POLICIES (Save storage space)
-- ============================================================

-- Compress historical weather after 6 months
ALTER TABLE historical_weather SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'county',
    timescaledb.compress_orderby = 'recorded_at DESC'
);

-- Compress market data after 3 months
ALTER TABLE market_price_history SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'crop_type, market_name',
    timescaledb.compress_orderby = 'recorded_date DESC'
);

-- ============================================================
-- HELPER FUNCTIONS FOR TIME-SERIES QUERIES
-- ============================================================

-- Function to get time-bucketed data (daily, weekly, monthly, yearly)
CREATE OR REPLACE FUNCTION get_time_bucket(
    bucket_interval TEXT,
    time_column TEXT,
    table_name TEXT,
    start_date TIMESTAMPTZ,
    end_date TIMESTAMPTZ
)
RETURNS TABLE(bucket TIMESTAMPTZ, data JSONB) AS $$
BEGIN
    RETURN QUERY EXECUTE format('
        SELECT 
            time_bucket(%L, %I) as bucket,
            jsonb_agg(to_jsonb(t)) as data
        FROM %I t
        WHERE %I BETWEEN %L AND %L
        GROUP BY bucket
        ORDER BY bucket DESC
    ', bucket_interval, time_column, table_name, time_column, start_date, end_date);
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- Verify TimescaleDB setup
-- ============================================================
DO $$
BEGIN
    RAISE NOTICE 'TimescaleDB version: %', current_setting('timescaledb.version');
    RAISE NOTICE 'Hypertables created: historical_weather, market_price_history, soil_health_history, disease_outbreak_history';
    RAISE NOTICE 'Continuous aggregates created: weather_daily_summary, market_weekly_summary, yield_monthly_summary';
    RAISE NOTICE 'Retention policies activated';
END;
$$;