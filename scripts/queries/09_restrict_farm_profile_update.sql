-- Query 9: Restrict Farm Profile Update Policy
-- Implements row-level security for farm profile updates
-- This policy is already created in 002_rls_policies.sql
-- Verify it's enabled:
SELECT 
    tablename,
    policyname,
    permissive,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'farmer_profiles';