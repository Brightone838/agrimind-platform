-- Query 12: Enable Row-Level Security
-- Turns on RLS for all farmer-related tables
ALTER TABLE farmer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE farmer_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE crop_yield_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE soil_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Function to set user context
CREATE OR REPLACE FUNCTION set_app_user_context(user_id UUID, user_role TEXT, extension_county TEXT DEFAULT NULL)
RETURNS VOID AS C:\Users\dell\Desktop\agrimind\backend\src\models\ingestion\ingestion.models.js
BEGIN
    PERFORM set_config('app.current_user_id', user_id::TEXT, false);
    PERFORM set_config('app.user_role', user_role, false);
    IF extension_county IS NOT NULL THEN
        PERFORM set_config('app.extension_county', extension_county, false);
    END IF;
END;
C:\Users\dell\Desktop\agrimind\backend\src\models\ingestion\ingestion.models.js LANGUAGE plpgsql SECURITY DEFINER;
