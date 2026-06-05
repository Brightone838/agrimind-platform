-- Query 10: Allow Users to Insert Their Own Farm
-- RLS policy that allows farmers to create their own profile
-- Already created in 002_rls_policies.sql
-- Test it:
-- Set session context and insert
SELECT set_config('app.current_user_id', 'test-user-id', false);
INSERT INTO farmer_profiles (user_id, farm_name, county) 
VALUES ('test-user-id', 'Test Farm', 'Nakuru');