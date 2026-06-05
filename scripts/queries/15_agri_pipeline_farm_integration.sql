-- Query 15: Agri Data Pipeline & Farm Integration Dashboard
-- Complete view of data pipeline status and farm integration
CREATE OR REPLACE VIEW agri_pipeline_integration AS
SELECT 
    COALESCE(rp.source_id, 'unknown') as data_source,
    ds.source_type,
    ds.is_active as source_active,
    COUNT(rp.id) as records_24h,
    SUM(CASE WHEN rp.status = 'completed' THEN 1 ELSE 0 END) as processed,
    SUM(CASE WHEN rp.status = 'failed' THEN 1 ELSE 0 END) as failed,
    ROUND(AVG(rp.processing_time_ms), 2) as avg_processing_ms,
    COUNT(DISTINCT fp.id) as farms_integrated,
    COUNT(DISTINCT rp.geo_tag->>'county') as counties_covered
FROM raw_payload rp
LEFT JOIN data_sources ds ON ds.source_name = rp.source_id
LEFT JOIN farmer_profiles fp ON fp.county = (rp.geo_tag->>'county')
WHERE rp.received_at > NOW() - INTERVAL '24 hours'
GROUP BY rp.source_id, ds.source_type, ds.is_active
ORDER BY records_24h DESC;
