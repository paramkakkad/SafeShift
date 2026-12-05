import type { QueryExecutor } from "@/lib/db/pool";
import type { LatLng, SafeHaven, SafeHavenCategoryValue } from "@/types";

export interface RadiusQueryInput {
  lat: number;
  lng: number;
  radiusMeters: number;
  category?: string;
  search?: string;
  openNowVerified?: boolean;
  facility?: string;
  limit?: number;
}

export interface RouteCorridorQueryInput {
  routeWaypoints: LatLng[];
  bufferMeters: number;
  category?: string;
  limit?: number;
}

export interface GridAggregationQueryInput {
  gridDegrees?: number;
  minParticipants?: number;
}

export interface PublicHazardRow {
  id: string;
  category: string;
  area_label: string;
  sanitized_description: string;
  language: string;
  observation_timestamp: string | null;
  status: string;
  verification_status: string;
  source_label: string;
  duplicate_count: number;
  abuse_flag_count: number;
  is_demo: boolean;
  expires_at: string;
  created_at: string;
  distance_meters?: number | null;
}

export interface GridAggregationRow {
  grid_cell_id: string;
  center_lat: number;
  center_lng: number;
  participant_count: number;
}

interface SafeHavenRow {
  id: string;
  name: string;
  category: SafeHavenCategoryValue;
  area: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  opening_hours: string | null;
  opening_status: SafeHaven["openingStatus"];
  contact_number: string | null;
  women_specific_facilities: string[] | null;
  sanitary_pad_availability: SafeHaven["sanitaryPadAvailability"];
  washroom_cleanliness: string | null;
  accessibility_info: string | null;
  entry_restrictions: string | null;
  verification_status: SafeHaven["verificationStatus"];
  data_source: string;
  last_verified_at: string | null;
  is_demo: boolean;
  distance_meters?: number | null;
}

function buildLineStringWkt(waypoints: LatLng[]): string {
  if (waypoints.length < 2) {
    throw new Error("At least 2 route waypoints are required.");
  }
  for (const pt of waypoints) {
    if (
      !Number.isFinite(pt.lat) ||
      !Number.isFinite(pt.lng) ||
      pt.lat < -90 ||
      pt.lat > 90 ||
      pt.lng < -180 ||
      pt.lng > 180
    ) {
      throw new Error("Invalid route waypoint coordinates.");
    }
  }
  const coords = waypoints.map((pt) => `${pt.lng} ${pt.lat}`).join(", ");
  return `SRID=4326;LINESTRING(${coords})`;
}

export function mapSafeHavenRow(row: SafeHavenRow): SafeHaven {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    area: row.area,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    openingHours: row.opening_hours,
    openingStatus: row.opening_status,
    contactNumber: row.contact_number,
    womenSpecificFacilities: Array.isArray(row.women_specific_facilities)
      ? row.women_specific_facilities
      : [],
    sanitaryPadAvailability: row.sanitary_pad_availability,
    washroomCleanliness: row.washroom_cleanliness,
    accessibilityInfo: row.accessibility_info,
    entryRestrictions: row.entry_restrictions,
    verificationStatus: row.verification_status,
    dataSource: row.data_source,
    lastVerifiedAt: row.last_verified_at,
    mapCoords: { x: 50, y: 50 },
    distanceMeters:
      typeof row.distance_meters === "number"
        ? Math.round(row.distance_meters)
        : null,
    isDemoData: row.is_demo,
  };
}

/**
 * 1. Safe Havens within a radius (parameterized PostGIS ST_DWithin + ST_Distance)
 */
export async function findSafeHavensWithinRadius(
  db: QueryExecutor,
  input: RadiusQueryInput
): Promise<SafeHaven[]> {
  const conditions: string[] = [
    "location IS NOT NULL",
    "ST_DWithin(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)",
  ];
  const params: unknown[] = [input.lng, input.lat, input.radiusMeters];
  let idx = 4;

  if (input.category && input.category !== "all") {
    conditions.push(`category = $${idx}`);
    params.push(input.category);
    idx += 1;
  }

  if (input.openNowVerified) {
    conditions.push("verification_status = 'verified' AND opening_status = 'open'");
  }

  if (input.facility === "sanitary_pads") {
    conditions.push(
      "(sanitary_pad_availability = 'available' OR category IN ('menstrual_hygiene', 'pharmacy_24_7'))"
    );
  } else if (input.facility === "womens_washroom") {
    conditions.push("category = 'womens_washroom'");
  } else if (input.facility === "women_facilities") {
    conditions.push("jsonb_array_length(women_specific_facilities) > 0");
  } else if (input.facility === "accessibility") {
    conditions.push(
      "accessibility_info IS NOT NULL AND LOWER(accessibility_info) NOT LIKE 'unknown%'"
    );
  }

  if (input.search?.trim()) {
    conditions.push(
      `(name ILIKE $${idx} OR area ILIKE $${idx} OR address ILIKE $${idx})`
    );
    params.push(`%${input.search.trim()}%`);
    idx += 1;
  }

  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  params.push(limit);

  const sql = `
    SELECT
      id, name, category, area, address,
      ST_Y(location::geometry) AS latitude,
      ST_X(location::geometry) AS longitude,
      opening_hours, opening_status, contact_number,
      women_specific_facilities, sanitary_pad_availability,
      washroom_cleanliness, accessibility_info, entry_restrictions,
      verification_status, data_source, last_verified_at, is_demo,
      ST_Distance(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) AS distance_meters
    FROM safe_havens
    WHERE ${conditions.join(" AND ")}
    ORDER BY distance_meters ASC
    LIMIT $${idx}
  `;

  const res = await db.query<SafeHavenRow>(sql, params);
  return res.rows.map(mapSafeHavenRow);
}

/**
 * 2. Hazards near a route (parameterized PostGIS ST_DWithin on public moderated columns only;
 * never selects reporter_user_id or raw area_point coordinates).
 */
export async function findHazardsNearRoute(
  db: QueryExecutor,
  input: RouteCorridorQueryInput
): Promise<PublicHazardRow[]> {
  const lineWkt = buildLineStringWkt(input.routeWaypoints);
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);

  const sql = `
    SELECT
      id, category, area_label, sanitized_description, language,
      observation_timestamp, status, verification_status, source_label,
      duplicate_count, abuse_flag_count, is_demo, expires_at, created_at,
      ST_Distance(area_point, ST_GeogFromText($1)) AS distance_meters
    FROM hazard_reports
    WHERE status = 'verified'
      AND expires_at > NOW()
      AND area_point IS NOT NULL
      AND ST_DWithin(area_point, ST_GeogFromText($1), $2)
    ORDER BY distance_meters ASC
    LIMIT $3
  `;

  const res = await db.query<PublicHazardRow>(sql, [
    lineWkt,
    input.bufferMeters,
    limit,
  ]);
  return res.rows;
}

/**
 * 3. Safe Havens along a route (parameterized PostGIS ST_DWithin + ST_Distance)
 */
export async function findSafeHavensAlongRoute(
  db: QueryExecutor,
  input: RouteCorridorQueryInput
): Promise<SafeHaven[]> {
  const lineWkt = buildLineStringWkt(input.routeWaypoints);
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);

  const params: unknown[] = [lineWkt, input.bufferMeters];
  let categoryClause = "";
  let limitIdx = 3;

  if (input.category && input.category !== "all") {
    categoryClause = "AND category = $3";
    params.push(input.category);
    limitIdx = 4;
  }
  params.push(limit);

  const sql = `
    SELECT
      id, name, category, area, address,
      ST_Y(location::geometry) AS latitude,
      ST_X(location::geometry) AS longitude,
      opening_hours, opening_status, contact_number,
      women_specific_facilities, sanitary_pad_availability,
      washroom_cleanliness, accessibility_info, entry_restrictions,
      verification_status, data_source, last_verified_at, is_demo,
      ST_Distance(location, ST_GeogFromText($1)) AS distance_meters
    FROM safe_havens
    WHERE location IS NOT NULL
      AND ST_DWithin(location, ST_GeogFromText($1), $2)
      ${categoryClause}
    ORDER BY distance_meters ASC
    LIMIT $${limitIdx}
  `;

  const res = await db.query<SafeHavenRow>(sql, params);
  return res.rows.map(mapSafeHavenRow);
}

/**
 * 4. Geographic grid aggregation (Pink Network coarse grid with k-anonymity threshold;
 * never exposes individual user coordinates).
 */
export async function queryGeographicGridAggregation(
  db: QueryExecutor,
  input: GridAggregationQueryInput = {}
): Promise<GridAggregationRow[]> {
  const gridDegrees = input.gridDegrees ?? 0.01; // ~1.1 km coarse grid cell
  const minParticipants = Math.max(input.minParticipants ?? 5, 3);

  const sql = `
    SELECT
      grid_cell_id,
      ST_Y(ST_SnapToGrid(grid_center::geometry, $1, $1)) AS center_lat,
      ST_X(ST_SnapToGrid(grid_center::geometry, $1, $1)) AS center_lng,
      SUM(participant_count)::integer AS participant_count
    FROM aggregate_community_presence
    WHERE expires_at > NOW()
      AND min_threshold_met = TRUE
    GROUP BY grid_cell_id, ST_SnapToGrid(grid_center::geometry, $1, $1)
    HAVING SUM(participant_count) >= $2
    ORDER BY participant_count DESC
  `;

  const res = await db.query<GridAggregationRow>(sql, [
    gridDegrees,
    minParticipants,
  ]);
  return res.rows;
}

/**
 * 5. Distance calculation between two WGS-84 points in meters.
 */
export async function calculateGeographyDistanceMeters(
  db: QueryExecutor,
  from: LatLng,
  to: LatLng
): Promise<number> {
  const sql = `
    SELECT ST_Distance(
      ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
      ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography
    ) AS distance_meters
  `;
  const res = await db.query<{ distance_meters: number }>(sql, [
    from.lng,
    from.lat,
    to.lng,
    to.lat,
  ]);
  return Math.round(Number(res.rows[0]?.distance_meters ?? 0));
}
