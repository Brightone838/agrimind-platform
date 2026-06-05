-- Query 6: Insert Weather Reading
-- Manual insert of weather data into the ingestion bus
INSERT INTO raw_payload (source_id, raw_payload, geo_tag, metadata, status, pipeline_step)
VALUES (
    'weather_manual',
    '{"temperature_c": 24, "humidity_pct": 74, "wind_speed_kmh": 12, "rainfall_mm": 0, "city": "Nakuru", "county": "Nakuru"}',
    '{"county": "Nakuru", "latitude": -0.3031, "longitude": 36.0800}',
    '{"source": "manual", "recorded_by": "extension_officer"}',
    'pending',
    'collect'
) RETURNING id;
