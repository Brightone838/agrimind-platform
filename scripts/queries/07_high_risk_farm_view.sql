-- Query 7: High-Risk Farm View
-- Identifies farms with critical risk levels
CREATE OR REPLACE VIEW high_risk_farms_view AS
SELECT 
    fp.id as farm_id,
    fp.farm_name,
    fp.user_id,
    fp.county,
    u.phone,
    u.email,
    COALESCE(highest_risk.disease_name, 'None') as primary_threat,
    COALESCE(highest_risk.confidence, 0) as risk_confidence,
    COALESCE(soil_stats.avg_moisture, 0) as avg_soil_moisture,
    CASE 
        WHEN COALESCE(highest_risk.confidence, 0) > 85 THEN 'CRITICAL'
        WHEN COALESCE(highest_risk.confidence, 0) > 70 THEN 'HIGH'
        WHEN COALESCE(highest_risk.confidence, 0) > 50 THEN 'MODERATE'
        ELSE 'LOW'
    END as risk_level
FROM farmer_profiles fp
JOIN users u ON u.id = fp.user_id
LEFT JOIN (
    SELECT farmer_id, MAX(confidence_score) as confidence,
           FIRST_VALUE(disease_name) OVER (PARTITION BY farmer_id ORDER BY confidence_score DESC) as disease_name
    FROM detections WHERE created_at > NOW() - INTERVAL '7 days'
    GROUP BY farmer_id, disease_name, confidence_score
) highest_risk ON highest_risk.farmer_id = fp.user_id
LEFT JOIN (
    SELECT farmer_id, AVG(soil_moisture) as avg_moisture
    FROM soil_readings WHERE reading_date > NOW() - INTERVAL '3 days'
    GROUP BY farmer_id
) soil_stats ON soil_stats.farmer_id = fp.user_id
WHERE COALESCE(highest_risk.confidence, 0) > 70 OR COALESCE(soil_stats.avg_moisture, 100) < 35;
