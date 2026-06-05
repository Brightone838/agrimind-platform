-- Query 14: Insert Data Sources Seed Records
-- Populates the data_sources table with initial sources
INSERT INTO data_sources (source_name, source_type, description, ingestion_frequency_minutes, priority, is_active) VALUES
    ('weather_openweather', 'api', 'OpenWeatherMap API - real-time weather', 30, 1, true),
    ('weather_manual', 'manual', 'Manual weather entry by farmers/extension', 0, 8, true),
    ('iot_soil_moisture', 'sensor', 'Soil moisture sensors (LoRaWAN)', 15, 2, true),
    ('iot_soil_ph', 'sensor', 'Soil pH sensors', 60, 2, true),
    ('iot_npk', 'sensor', 'NPK nutrient sensors', 60, 2, true),
    ('market_nairobi', 'api', 'Nairobi market prices', 60, 3, true),
    ('market_kisumu', 'api', 'Kisumu market prices', 60, 3, true),
    ('market_mombasa', 'api', 'Mombasa market prices', 60, 3, true),
    ('farmer_disease_report', 'manual', 'Farmer disease outbreak reports', 0, 4, true),
    ('farmer_yield_report', 'manual', 'Farmer harvest yield reports', 0, 5, true),
    ('satellite_sentinel', 'api', 'Sentinel-2 satellite imagery', 4320, 4, true)
ON CONFLICT (source_name) DO UPDATE SET
    description = EXCLUDED.description,
    updated_at = NOW();
