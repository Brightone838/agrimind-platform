-- Query 1: Fetch Latest Ingested Records
-- Shows the most recent raw data ingested into the system
SELECT 
    id,
    source_id,
    status,
    pipeline_step,
    received_at,
    processed_at,
    processing_time_ms,
    geo_tag->>'county' as county,
    metadata->>'ingested_by' as ingested_by
FROM raw_payload
ORDER BY received_at DESC
LIMIT 50;