-- ============================================================
-- ROW LEVEL SECURITY POLICIES (Queries 9-12 from your leader)
-- Enables fine-grained access control for farmer data
-- ============================================================

-- Enable RLS on key tables
ALTER TABLE farmer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE farmer_profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE crop_yield_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE soil_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- QUERY 9: Restrict Farm Profile Update
-- Only the farmer who owns the profile can update it
-- ============================================================
CREATE POLICY farm_profile_update_policy ON farmer_profiles
    FOR UPDATE
    USING (user_id = current_setting('app.current_user_id', true)::UUID)
    WITH CHECK (user_id = current_setting('app.current_user_id', true)::UUID);

-- ============================================================
-- QUERY 10: Allow Users to Insert Their Own Farm
-- ============================================================
CREATE POLICY farm_profile_insert_policy ON farmer_profiles
    FOR INSERT
    WITH CHECK (user_id = current_setting('app.current_user_id', true)::UUID);

-- ============================================================
-- QUERY 11: Farm Profile View Access Control
-- Farmers see only their own, extension officers see farms in their county
-- ============================================================
CREATE POLICY farm_profile_select_policy ON farmer_profiles
    FOR SELECT
    USING (
        -- Farmer sees their own farm
        user_id = current_setting('app.current_user_id', true)::UUID
        OR
        -- Extension officer sees farms in their assigned county
        (
            current_setting('app.user_role', true) = 'extension_worker'
            AND county = current_setting('app.extension_county', true)
        )
        OR
        -- Admin sees everything
        current_setting('app.user_role', true) = 'admin'
    );

-- ============================================================
-- Yield Records Policies
-- ============================================================
CREATE POLICY yield_records_select_policy ON crop_yield_records
    FOR SELECT
    USING (
        farmer_id = current_setting('app.current_user_id', true)::UUID
        OR current_setting('app.user_role', true) IN ('admin', 'extension_worker')
    );

CREATE POLICY yield_records_insert_policy ON crop_yield_records
    FOR INSERT
    WITH CHECK (farmer_id = current_setting('app.current_user_id', true)::UUID);

-- ============================================================
-- Detection Records Policies
-- ============================================================
CREATE POLICY detections_select_policy ON detections
    FOR SELECT
    USING (
        farmer_id = current_setting('app.current_user_id', true)::UUID
        OR current_setting('app.user_role', true) IN ('admin', 'extension_worker')
    );

CREATE POLICY detections_insert_policy ON detections
    FOR INSERT
    WITH CHECK (farmer_id = current_setting('app.current_user_id', true)::UUID);

-- ============================================================
-- Soil Readings Policies
-- ============================================================
CREATE POLICY soil_readings_select_policy ON soil_readings
    FOR SELECT
    USING (
        farmer_id = current_setting('app.current_user_id', true)::UUID
        OR current_setting('app.user_role', true) IN ('admin', 'extension_worker')
    );

-- ============================================================
-- Products Policies (Marketplace)
-- ============================================================
-- Farmers can only update/delete their own products
CREATE POLICY products_update_policy ON products
    FOR UPDATE
    USING (farmer_id = current_setting('app.current_user_id', true)::UUID);

CREATE POLICY products_delete_policy ON products
    FOR DELETE
    USING (farmer_id = current_setting('app.current_user_id', true)::UUID);

-- Buyers can view all active products
CREATE POLICY products_select_policy ON products
    FOR SELECT
    USING (is_active = true);

-- ============================================================
-- Function to set session variables (called at login)
-- ============================================================
CREATE OR REPLACE FUNCTION set_app_user_context(user_id UUID, user_role TEXT, extension_county TEXT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
    PERFORM set_config('app.current_user_id', user_id::TEXT, false);
    PERFORM set_config('app.user_role', user_role, false);
    IF extension_county IS NOT NULL THEN
        PERFORM set_config('app.extension_county', extension_county, false);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- Function to get current user ID (for RLS)
-- ============================================================
CREATE OR REPLACE FUNCTION get_current_user_id()
RETURNS UUID AS $$
BEGIN
    RETURN current_setting('app.current_user_id', true)::UUID;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- Function to check if user is admin
-- ============================================================
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN current_setting('app.user_role', true) = 'admin';
EXCEPTION
    WHEN OTHERS THEN
        RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- Grant usage to application user
-- ============================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agriai_user') THEN
        GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agriai_user;
        GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agriai_user;
    END IF;
END;
$$;