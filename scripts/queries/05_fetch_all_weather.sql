-- Query 5: Fetch All Weather Readings
-- Retrieves all weather data from the processed table
SELECT 
    id,
    temperature_c,
    humidity_pct,
    wind_speed_kmh,
    rainfall_mm,
    description,
    city,
    county,
    recorded_at
FROM weather_readings
ORDER BY recorded_at DESC
LIMIT 100;
