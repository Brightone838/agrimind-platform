-- Query 11: Farm Profile View Access Control
-- RLS policy for viewing farm profiles based on user role
CREATE POLICY farm_profile_select_policy ON farmer_profiles
    FOR SELECT
    USING (
        user_id = current_setting('app.current_user_id', true)::UUID
        OR current_setting('app.user_role', true) = 'admin'
        OR (
            current_setting('app.user_role', true) = 'extension_worker'
            AND county = current_setting('app.extension_county', true)
        )
    );
