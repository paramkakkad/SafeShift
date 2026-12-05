-- SafeShift Migration 001: PostGIS extension, core spatial schema, constraints & indexes
-- Coordinate Reference System: WGS 84 (SRID 4326) using PostGIS GEOGRAPHY for accurate meter-based distances.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. User Profiles
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_subject TEXT UNIQUE NOT NULL,
  display_alias TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en'
    CHECK (preferred_language IN ('en', 'hi', 'mr')),
  allow_geolocation BOOLEAN NOT NULL DEFAULT TRUE,
  pink_network_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Safe Havens (Public / Demo / Verified support locations)
CREATE TABLE IF NOT EXISTS safe_havens (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'pharmacy_24_7',
      'womens_hostel',
      'hospital',
      'police',
      'metro',
      'eatery',
      'womens_washroom',
      'menstrual_hygiene'
    )
  ),
  area TEXT NOT NULL,
  address TEXT NOT NULL,
  location GEOGRAPHY(Point, 4326),
  opening_hours TEXT,
  opening_status TEXT NOT NULL DEFAULT 'unknown'
    CHECK (opening_status IN ('open', 'closed', 'unknown')),
  contact_number TEXT,
  women_specific_facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  sanitary_pad_availability TEXT NOT NULL DEFAULT 'unknown'
    CHECK (sanitary_pad_availability IN ('available', 'unavailable', 'unknown')),
  washroom_cleanliness TEXT,
  accessibility_info TEXT,
  entry_restrictions TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unknown'
    CHECK (verification_status IN ('verified', 'community_reported', 'unknown', 'demo')),
  data_source TEXT NOT NULL,
  last_verified_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_safe_havens_location_gist
  ON safe_havens USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_safe_havens_category_status
  ON safe_havens (category, verification_status, opening_status);

-- 3. Facility Contributions (Always stored separately as unverified until moderated)
CREATE TABLE IF NOT EXISTS facility_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  safe_haven_id TEXT NOT NULL REFERENCES safe_havens(id) ON DELETE CASCADE,
  contributor_user_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  sanitary_pad_availability TEXT NOT NULL DEFAULT 'unknown'
    CHECK (sanitary_pad_availability IN ('available', 'unavailable', 'unknown')),
  womens_washroom_available TEXT NOT NULL DEFAULT 'unknown'
    CHECK (womens_washroom_available IN ('available', 'unavailable', 'unknown')),
  cleanliness_observation TEXT,
  opening_hours_observed TEXT,
  access_restrictions_observed TEXT,
  verification_status TEXT NOT NULL DEFAULT 'community_reported'
    CHECK (verification_status IN ('community_reported', 'verified', 'rejected')),
  moderation_status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (moderation_status IN ('submitted', 'under_review', 'verified', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_facility_contributions_haven
  ON facility_contributions (safe_haven_id, created_at DESC);

-- 4. Hazard Reports (General area exposed publicly; reporter & raw coordinates protected)
CREATE TABLE IF NOT EXISTS hazard_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'poor_lighting',
      'harassment',
      'stalking_or_following',
      'isolated_streets',
      'unsafe_transit',
      'broken_infrastructure',
      'suspicious_activity',
      'other_safety'
    )
  ),
  area_label TEXT NOT NULL,
  sanitized_description TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'mr')),
  area_point GEOGRAPHY(Point, 4326),
  confirmed_coordinates_supplied BOOLEAN NOT NULL DEFAULT FALSE,
  observation_timestamp TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (
    status IN ('draft', 'submitted', 'under_review', 'verified', 'rejected', 'expired')
  ),
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'verified', 'demo')),
  source_label TEXT NOT NULL,
  duplicate_count INTEGER NOT NULL DEFAULT 0 CHECK (duplicate_count >= 0),
  abuse_flag_count INTEGER NOT NULL DEFAULT 0 CHECK (abuse_flag_count >= 0),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hazard_reports_area_point_gist
  ON hazard_reports USING GIST (area_point);
CREATE INDEX IF NOT EXISTS idx_hazard_reports_lifecycle
  ON hazard_reports (status, verification_status, expires_at);

-- 5. Trusted Contacts (Strictly owned by authenticated user)
CREATE TABLE IF NOT EXISTS trusted_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  contact_name TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trusted_contacts_user
  ON trusted_contacts (user_id);

-- 6. Trips (Private user journeys & private vehicle records)
CREATE TABLE IF NOT EXISTS trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'idle'
    CHECK (status IN ('idle', 'active', 'completed', 'cancelled')),
  origin_area TEXT NOT NULL,
  destination_area TEXT NOT NULL,
  planned_route GEOGRAPHY(LineString, 4326),
  vehicle_type TEXT,
  vehicle_plate_private TEXT,
  vehicle_notes_private TEXT,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trips_user_status
  ON trips (user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trips_route_gist
  ON trips USING GIST (planned_route);

-- 7. Trip Location Updates (Short-lived private telemetry with explicit expiration)
CREATE TABLE IF NOT EXISTS trip_location_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  point GEOGRAPHY(Point, 4326) NOT NULL,
  accuracy_meters REAL CHECK (accuracy_meters IS NULL OR accuracy_meters >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_trip_locations_trip_time
  ON trip_location_updates (trip_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_trip_locations_point_gist
  ON trip_location_updates USING GIST (point);
CREATE INDEX IF NOT EXISTS idx_trip_locations_expires
  ON trip_location_updates (expires_at);

-- 8. Expiring Trip-Sharing Tokens (Hashed token only, never plaintext)
CREATE TABLE IF NOT EXISTS trip_sharing_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  recipient_contact_id UUID REFERENCES trusted_contacts(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trip_sharing_tokens_active
  ON trip_sharing_tokens (trip_id, expires_at)
  WHERE revoked_at IS NULL;

-- 9. Private User Photos (Strictly owner-only; never exposed publicly)
CREATE TABLE IF NOT EXISTS user_private_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  trip_id UUID REFERENCES trips(id) ON DELETE CASCADE,
  hazard_report_id UUID REFERENCES hazard_reports(id) ON DELETE SET NULL,
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_private_photos_user
  ON user_private_photos (user_id, created_at DESC);

-- 10. Aggregate Community Presence (Pink Network coarse cells; ZERO user IDs)
CREATE TABLE IF NOT EXISTS aggregate_community_presence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grid_cell_id TEXT NOT NULL,
  grid_center GEOGRAPHY(Point, 4326) NOT NULL,
  presence_bucket TEXT NOT NULL,
  participant_count INTEGER NOT NULL CHECK (participant_count >= 0),
  min_threshold_met BOOLEAN NOT NULL DEFAULT FALSE,
  window_start TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_aggregate_presence_center_gist
  ON aggregate_community_presence USING GIST (grid_center);
CREATE INDEX IF NOT EXISTS idx_aggregate_presence_window
  ON aggregate_community_presence (expires_at, min_threshold_met);

-- 11. Moderation Records (Audit trail for reports and facility contributions)
CREATE TABLE IF NOT EXISTS moderation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL
    CHECK (target_type IN ('hazard_report', 'facility_contribution')),
  target_id UUID NOT NULL,
  action TEXT NOT NULL
    CHECK (action IN ('submit', 'flag_abuse', 'review', 'verify', 'reject', 'expire')),
  reason TEXT,
  moderator_role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_moderation_records_target
  ON moderation_records (target_type, target_id, created_at DESC);
