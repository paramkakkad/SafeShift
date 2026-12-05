import { getDbPool, isDatabaseConfigured } from "@/lib/db/pool";
import {
  findSafeHavensWithinRadius,
  mapSafeHavenRow,
} from "@/lib/db/spatial-queries";
import { demoSafeHavenProvider } from "@/lib/services/safe-havens/demo-provider";
import type {
  SafeHavenProvider,
  SafeHavenQueryParams,
  SafeHavenQueryResult,
} from "@/lib/services/safe-havens/provider";
import type { SafeHaven, SafeHavenCategoryValue } from "@/types";

const CATEGORY_ALIASES: Record<string, SafeHavenCategoryValue> = {
  pharmacy: "pharmacy_24_7",
  washroom: "womens_washroom",
};

function normalizeCategory(raw?: string): string {
  if (!raw || raw === "all") return "all";
  return CATEGORY_ALIASES[raw] ?? raw;
}

export class PostgresSafeHavenProvider implements SafeHavenProvider {
  async querySafeHavens(
    params: SafeHavenQueryParams
  ): Promise<SafeHavenQueryResult> {
    const pool = isDatabaseConfigured() ? getDbPool() : null;
    if (!pool) {
      return demoSafeHavenProvider.querySafeHavens(params);
    }

    const normalizedCategory = normalizeCategory(params.category);
    const hasCoords =
      typeof params.lat === "number" && typeof params.lng === "number";
    const radiusMeters =
      typeof params.radiusMeters === "number" && params.radiusMeters > 0
        ? params.radiusMeters
        : null;

    try {
      if (hasCoords && radiusMeters !== null) {
        const items = await findSafeHavensWithinRadius(pool, {
          lat: params.lat as number,
          lng: params.lng as number,
          radiusMeters,
          category: normalizedCategory,
          search: params.search,
          openNowVerified: params.openNowVerified,
          facility: params.facility,
          limit: 50,
        });

        return {
          items,
          total: items.length,
          provider: "postgis",
          spatialFilter: {
            lat: params.lat as number,
            lng: params.lng as number,
            radiusMeters,
            applied: true,
          },
          disclaimer:
            "Loaded from PostgreSQL/PostGIS. Demo entries remain labeled with verificationStatus='demo' and isDemoData=true.",
        };
      }

      const conditions: string[] = [];
      const sqlParams: unknown[] = [];
      let idx = 1;

      let distanceSelect = "NULL::double precision AS distance_meters";
      let orderBy = "is_demo ASC, name ASC";
      if (hasCoords) {
        sqlParams.push(params.lng as number, params.lat as number);
        distanceSelect = `CASE WHEN location IS NOT NULL THEN ST_Distance(location, ST_SetSRID(ST_MakePoint($${idx}, $${idx + 1}), 4326)::geography) ELSE NULL END AS distance_meters`;
        orderBy = "distance_meters ASC NULLS LAST, name ASC";
        idx += 2;
      }

      if (normalizedCategory !== "all") {
        conditions.push(`category = $${idx}`);
        sqlParams.push(normalizedCategory);
        idx += 1;
      }

      if (params.openNowVerified) {
        conditions.push(
          "verification_status = 'verified' AND opening_status = 'open'"
        );
      }

      if (params.facility === "sanitary_pads") {
        conditions.push(
          "(sanitary_pad_availability = 'available' OR category IN ('menstrual_hygiene', 'pharmacy_24_7'))"
        );
      } else if (params.facility === "womens_washroom") {
        conditions.push("category = 'womens_washroom'");
      } else if (params.facility === "women_facilities") {
        conditions.push("jsonb_array_length(women_specific_facilities) > 0");
      } else if (params.facility === "accessibility") {
        conditions.push(
          "accessibility_info IS NOT NULL AND LOWER(accessibility_info) NOT LIKE 'unknown%'"
        );
      }

      if (params.search?.trim()) {
        conditions.push(
          `(name ILIKE $${idx} OR area ILIKE $${idx} OR address ILIKE $${idx})`
        );
        sqlParams.push(`%${params.search.trim()}%`);
        idx += 1;
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      sqlParams.push(50);

      const sql = `
        SELECT
          id, name, category, area, address,
          CASE WHEN location IS NOT NULL THEN ST_Y(location::geometry) ELSE NULL END AS latitude,
          CASE WHEN location IS NOT NULL THEN ST_X(location::geometry) ELSE NULL END AS longitude,
          opening_hours, opening_status, contact_number,
          women_specific_facilities, sanitary_pad_availability,
          washroom_cleanliness, accessibility_info, entry_restrictions,
          verification_status, data_source, last_verified_at, is_demo,
          ${distanceSelect}
        FROM safe_havens
        ${whereClause}
        ORDER BY ${orderBy}
        LIMIT $${idx}
      `;

      const res = await pool.query<Parameters<typeof mapSafeHavenRow>[0]>(
        sql,
        sqlParams
      );
      const items: SafeHaven[] = res.rows.map(mapSafeHavenRow);

      return {
        items,
        total: items.length,
        provider: "postgis",
        spatialFilter: {
          lat: hasCoords ? (params.lat as number) : null,
          lng: hasCoords ? (params.lng as number) : null,
          radiusMeters: null,
          applied: false,
        },
        disclaimer:
          "Loaded from PostgreSQL/PostGIS. Demo entries remain labeled with verificationStatus='demo' and isDemoData=true.",
      };
    } catch {
      // Safe fallback to demo dataset if database connection/migration is unavailable
      return demoSafeHavenProvider.querySafeHavens(params);
    }
  }
}

export const postgresSafeHavenProvider = new PostgresSafeHavenProvider();
