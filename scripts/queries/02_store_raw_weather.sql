-- Query 2: Store Raw Weather Ingestion
-- Example of inserting raw weather data into ingestion bus
INSERT INTO raw_payload (source_id, raw_payload, geo_tag, metadata, status, pipeline_step)
VALUES (
    'weather_openweather',
    '{"temp_c": 24, "humidity_pct": 74, "wind_speed_kmh": 12, "city": "Nakuru"}',
    '{"county": "Nakuru", "latitude": -0.3031, "longitude": 36.0800}',
    '{"source": "api", "priority": "high"}',
    'pending',
    'collect'
) RETURNING id;