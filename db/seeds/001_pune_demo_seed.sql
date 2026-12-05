-- SafeShift Demo Seed Data (Pune)
-- Explicitly marked with `is_demo = TRUE` and `verification_status = 'demo'`.
-- Never fabricates verified business hours, cleanliness ratings, or personal information.

INSERT INTO safe_havens (
  id, name, category, area, address, location,
  opening_hours, opening_status, contact_number,
  women_specific_facilities, sanitary_pad_availability,
  washroom_cleanliness, accessibility_info, entry_restrictions,
  verification_status, data_source, last_verified_at, is_demo
)
VALUES
  (
    'pune-demo-police-1',
    'Shivajinagar Police Station (Sample)',
    'police',
    'Shivajinagar',
    'Jangli Maharaj Rd / Court Precinct, Shivajinagar, Pune 411005',
    ST_SetSRID(ST_MakePoint(73.8475, 18.5308), 4326)::geography,
    NULL, 'unknown', NULL,
    '[]'::jsonb, 'unknown',
    NULL, 'Unknown — verify entrance access locally', 'Public police station desk',
    'demo', 'SafeShift Pune Demo Dataset (not live verified)', NULL, TRUE
  ),
  (
    'pune-demo-metro-1',
    'Deccan Gymkhana Metro Station (Sample)',
    'metro',
    'Deccan Gymkhana',
    'Sambhaji Park / JM Road Corridor, Pune 411004',
    ST_SetSRID(ST_MakePoint(73.8419, 18.5158), 4326)::geography,
    NULL, 'unknown', NULL,
    '["Dedicated women''s coach / concourse staff"]'::jsonb, 'unknown',
    NULL, 'Lift & tactile concourse (verify elevator status)', 'Ticketed concourse during metro service hours',
    'demo', 'SafeShift Pune Demo Dataset (not live verified)', NULL, TRUE
  ),
  (
    'pune-demo-hospital-1',
    'Sassoon General Hospital Precinct (Sample)',
    'hospital',
    'Somwar Peth',
    'Jai Prakash Narayan Rd, Near Pune Railway Station, Pune 411001',
    ST_SetSRID(ST_MakePoint(73.8712, 18.5256), 4326)::geography,
    NULL, 'unknown', NULL,
    '["Emergency casualty & maternity wing precinct"]'::jsonb, 'unknown',
    NULL, 'Ramp access at casualty gate (verify locally)', 'Hospital security screening at night',
    'demo', 'SafeShift Pune Demo Dataset (not live verified)', NULL, TRUE
  ),
  (
    'pune-demo-pharmacy-1',
    'Kothrud Late-Night Pharmacy Placeholder (Demo)',
    'pharmacy_24_7',
    'Kothrud',
    'Paud Road Main Junction, Kothrud, Pune 411038',
    ST_SetSRID(ST_MakePoint(73.8077, 18.5074), 4326)::geography,
    NULL, 'unknown', NULL,
    '["Menstrual hygiene & basic first-aid counter (unverified)"]'::jsonb, 'unknown',
    NULL, NULL, 'Night counter window may apply — unverified',
    'demo', 'SafeShift Pune Demo Dataset (not live verified)', NULL, TRUE
  ),
  (
    'pune-demo-hostel-1',
    'Karve Road Women''s Hostel Placeholder (Demo)',
    'womens_hostel',
    'Deccan / Karve Road',
    'Lane off Karve Road near Nal Stop, Pune 411004',
    ST_SetSRID(ST_MakePoint(73.8321, 18.5092), 4326)::geography,
    NULL, 'unknown', NULL,
    '["Women-only residence", "Security desk (demo placeholder)"]'::jsonb, 'unknown',
    NULL, NULL, 'Residents / verified visitors only; curfew rules vary',
    'demo', 'SafeShift Pune Demo Dataset (not live verified)', NULL, TRUE
  ),
  (
    'pune-demo-washroom-1',
    'Pune Junction Concourse Women''s Washroom (Sample)',
    'womens_washroom',
    'Station Road',
    'Agarkar Nagar, Pune Railway Station Main Concourse, Pune 411001',
    ST_SetSRID(ST_MakePoint(73.8744, 18.5289), 4326)::geography,
    NULL, 'unknown', NULL,
    '["Dedicated women''s washroom block"]'::jsonb, 'unknown',
    NULL, 'Ground-level concourse access', 'Platform ticket or transit access may apply',
    'demo', 'SafeShift Pune Demo Dataset (not live verified)', NULL, TRUE
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO hazard_reports (
  id, category, area_label, sanitized_description, language,
  area_point, confirmed_coordinates_supplied, observation_timestamp,
  status, verification_status, source_label, is_demo, expires_at
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'poor_lighting',
    'Canal Road approach near Law College Rd (Sample Demo)',
    'Sample demo note: consecutive streetlamps reported dim along the footpath after 10:30 PM.',
    'en',
    ST_SetSRID(ST_MakePoint(73.8295, 18.5150), 4326)::geography,
    FALSE, NULL,
    'verified', 'demo', 'Sample Demo Feed', TRUE, NOW() + INTERVAL '30 days'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'broken_infrastructure',
    'Feeder walkway near Karve Statue (Sample Demo)',
    'Sample demo note: sidewalk excavation narrows pedestrian space near the junction.',
    'en',
    ST_SetSRID(ST_MakePoint(73.8165, 18.5042), 4326)::geography,
    FALSE, NULL,
    'verified', 'demo', 'Sample Demo Feed', TRUE, NOW() + INTERVAL '30 days'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO aggregate_community_presence (
  id, grid_cell_id, grid_center, presence_bucket,
  participant_count, min_threshold_met, window_start, expires_at, is_demo
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    'pune_18.52_73.84',
    ST_SetSRID(ST_MakePoint(73.8420, 18.5220), 4326)::geography,
    '5-10 (Demo range)',
    6, TRUE, NOW(), NOW() + INTERVAL '7 days', TRUE
  )
ON CONFLICT (id) DO NOTHING;
