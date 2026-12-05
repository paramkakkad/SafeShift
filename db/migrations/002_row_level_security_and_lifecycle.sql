-- SafeShift Migration 002: Row-Level Security, Public/Private Views, and Data Lifecycle Cleanup

-- Enable Row-Level Security on private user-owned tables.
-- The server sets `SET LOCAL app.current_user_id = '<uuid>'` inside authenticated transactions.
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE trusted_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE trusted_contacts FORCE ROW LEVEL SECURITY;
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE trips FORCE ROW LEVEL SECURITY;
ALTER TABLE trip_location_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_location_updates FORCE ROW LEVEL SECURITY;
ALTER TABLE trip_sharing_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_sharing_tokens FORCE ROW LEVEL SECURITY;
ALTER TABLE user_private_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_private_photos FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_profiles_owner_policy ON user_profiles;
CREATE POLICY user_profiles_owner_policy ON user_profiles
  USING (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

DROP POLICY IF EXISTS trusted_contacts_owner_policy ON trusted_contacts;
CREATE POLICY trusted_contacts_owner_policy ON trusted_contacts
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

DROP POLICY IF EXISTS trips_owner_policy ON trips;
CREATE POLICY trips_owner_policy ON trips
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

DROP POLICY IF EXISTS trip_location_updates_owner_policy ON trip_location_updates;
CREATE POLICY trip_location_updates_owner_policy ON trip_location_updates
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

DROP POLICY IF EXISTS trip_sharing_tokens_owner_policy ON trip_sharing_tokens;
CREATE POLICY trip_sharing_tokens_owner_policy ON trip_sharing_tokens
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

DROP POLICY IF EXISTS user_private_photos_owner_policy ON user_private_photos;
CREATE POLICY user_private_photos_owner_policy ON user_private_photos
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- Public Moderated Hazard View:
-- Explicitly omits `reporter_user_id` and raw `area_point` coordinates from public feeds.
CREATE OR REPLACE VIEW public_hazard_feed AS
SELECT
  id,
  category,
  area_label,
  sanitized_description,
  language,
  observation_timestamp,
  status,
  verification_status,
  source_label,
  duplicate_count,
  abuse_flag_count,
  is_demo,
  expires_at,
  created_at
FROM hazard_reports
WHERE status IN ('submitted', 'under_review', 'verified')
  AND expires_at > NOW();

-- Lifecycle cleanup function for scheduled maintenance or on-demand pruning
CREATE OR REPLACE FUNCTION run_safeshift_lifecycle_cleanup()
RETURNS TABLE (
  expired_reports_count INTEGER,
  revoked_tokens_count INTEGER,
  deleted_locations_count INTEGER,
  deleted_presence_count INTEGER
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_reports INTEGER := 0;
  v_tokens INTEGER := 0;
  v_locations INTEGER := 0;
  v_presence INTEGER := 0;
BEGIN
  UPDATE hazard_reports
  SET status = 'expired', updated_at = NOW()
  WHERE expires_at <= NOW()
    AND status IN ('submitted', 'under_review', 'verified');
  GET DIAGNOSTICS v_reports = ROW_COUNT;

  UPDATE trip_sharing_tokens
  SET revoked_at = NOW()
  WHERE expires_at <= NOW()
    AND revoked_at IS NULL;
  GET DIAGNOSTICS v_tokens = ROW_COUNT;

  DELETE FROM trip_location_updates
  WHERE expires_at <= NOW();
  GET DIAGNOSTICS v_locations = ROW_COUNT;

  DELETE FROM aggregate_community_presence
  WHERE expires_at <= NOW();
  GET DIAGNOSTICS v_presence = ROW_COUNT;

  RETURN QUERY SELECT v_reports, v_tokens, v_locations, v_presence;
END;
$$;

-- Least-privilege grants when running on Supabase (`anon` and `authenticated` roles exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON user_profiles, trusted_contacts, trips, trip_location_updates, trip_sharing_tokens, user_private_photos, hazard_reports, moderation_records FROM anon';
    EXECUTE 'GRANT SELECT ON safe_havens, public_hazard_feed, aggregate_community_presence TO anon';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON user_profiles, trusted_contacts, trips, trip_location_updates, trip_sharing_tokens, user_private_photos TO authenticated';
    EXECUTE 'GRANT SELECT ON safe_havens, public_hazard_feed, aggregate_community_presence TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT ON facility_contributions, hazard_reports, moderation_records TO authenticated';
  END IF;
END
$$;
