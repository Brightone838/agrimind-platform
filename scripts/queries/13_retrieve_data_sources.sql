-- Query 13: Retrieve All Data Sources
-- Lists all configured data sources in the ingestion bus
SELECT 
    id,
    source_name,
    source_type,
    description,
    is_active,
    ingestion_frequency_minutes,
    priority,
    total_ingested,
    total_failed,
    last_ingestion_at,
    last_success_at,
    last_error_at
FROM data_sources
ORDER BY priority, source_name;
