-- SafeShift Migration 003: Column-scoped UPDATE grants so authenticated user data deletion
-- (`deleteUserPersonalData`) can anonymize `reporter_user_id` and `contributor_user_id`.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'GRANT UPDATE (reporter_user_id) ON hazard_reports TO authenticated';
    EXECUTE 'GRANT UPDATE (contributor_user_id) ON facility_contributions TO authenticated';
  END IF;
END
$$;
