-- Query 4: Row Counts for Key Tables
-- Shows record counts for the most important tables
SELECT 
    'raw_payload' as table_name, COUNT(*) as row_count FROM raw_payload
UNION ALL
SELECT 'weather_readings', COUNT(*) FROM weather_readings
UNION ALL
SELECT 'sensor_readings_processed', COUNT(*) FROM sensor_readings_processed
UNION ALL
SELECT 'market_prices_processed', COUNT(*) FROM market_prices_processed
UNION ALL
SELECT 'detections', COUNT(*) FROM detections
UNION ALL
SELECT 'users', COUNT(*) FROM users
UNION ALL
SELECT 'farmer_profiles', COUNT(*) FROM farmer_profiles
ORDER BY row_count DESC;
