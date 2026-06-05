-- Query 8: Latest Weather by County
-- Most recent weather reading for each county
SELECT DISTINCT ON (wr.county) 
    wr.county,
    wr.temperature_c,
    wr.humidity_pct,
    wr.wind_speed_kmh,
    wr.rainfall_mm,
    wr.description,
    wr.recorded_at,
    CASE 
        WHEN wr.humidity_pct > 80 AND wr.temperature_c BETWEEN 15 AND 25 THEN 'HIGH_DISEASE_RISK'
        WHEN wr.rainfall_mm > 20 THEN 'HEAVY_RAIN_WARNING'
        WHEN wr.temperature_c > 30 THEN 'HEAT_STRESS'
        ELSE 'NORMAL'
    END as alert_status
FROM weather_readings wr
WHERE wr.county IS NOT NULL
ORDER BY wr.county, wr.recorded_at DESC;
