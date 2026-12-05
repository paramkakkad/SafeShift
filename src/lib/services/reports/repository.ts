import { DEMO_HAZARD_REPORTS } from "@/lib/demo-data";
import {
  getDbPool,
  isDatabaseConfigured,
  withDbTransaction,
} from "@/lib/db/pool";
import type { PublicHazardRow } from "@/lib/db/spatial-queries";
import { generalizeAreaForFeed } from "@/lib/services/reports/lifecycle";
import { redactPersonalInfo } from "@/lib/services/reports/redact";
import type { AppLanguage, HazardCategory, HazardReport, LatLng } from "@/types";

export interface PublicHazardListResult {
  storageMode: "postgres_postgis" | "local_browser_only";
  databaseConfigured: boolean;
  items: HazardReport[];
  approvedItems: HazardReport[];
  pendingReviewCount: number;
  demoItems: HazardReport[];
}

export interface CreateHazardReportInput {
  category: HazardCategory;
  location: string;
  description: string;
  language: AppLanguage;
  confirmedCoordinates: LatLng | null;
  observationTimestamp: string | null;
  reporterUserId?: string | null;
  duplicateCount?: number;
}

export interface CreateHazardReportResult {
  storageMode: "postgres_postgis" | "local_browser_only";
  report: HazardReport;
}

function mapPublicHazardRow(row: PublicHazardRow): HazardReport {
  return {
    id: row.id,
    category: row.category as HazardCategory,
    location: row.area_label,
    description: row.sanitized_description,
    language: row.language as AppLanguage,
    // Public feed NEVER exposes raw user coordinates
    confirmedCoordinates: null,
    observationTimestamp: row.observation_timestamp,
    reportedAt: row.created_at,
    reportedAtLabel:
      row.verification_status === "verified"
        ? "Verified community report"
        : row.is_demo
          ? "Demo dataset"
          : "Submitted (unverified)",
    expiresAt: row.expires_at,
    status: row.status as HazardReport["status"],
    verificationStatus:
      row.verification_status as HazardReport["verificationStatus"],
    sourceLabel: row.source_label,
    duplicateCount: row.duplicate_count,
    abuseFlagCount: row.abuse_flag_count,
    mapCoords: { x: 48, y: 48 },
    isLocalSubmission: false,
    isDemoData: row.is_demo,
  };
}

export async function listPublicHazardReports(): Promise<PublicHazardListResult> {
  const pool = isDatabaseConfigured() ? getDbPool() : null;
  const approvedDemoFallback = DEMO_HAZARD_REPORTS.filter(
    (item) => item.status === "verified"
  );
  if (!pool) {
    return {
      storageMode: "local_browser_only",
      databaseConfigured: false,
      items: approvedDemoFallback,
      approvedItems: approvedDemoFallback,
      pendingReviewCount: 0,
      demoItems: approvedDemoFallback,
    };
  }

  try {
    // Query only moderated/approved rows from public_hazard_feed (omits reporter_user_id & area_point).
    // Pending/unverified submissions remain separate until reviewed.
    const res = await pool.query<PublicHazardRow>(
      `
      SELECT
        id, category, area_label, sanitized_description, language,
        observation_timestamp, status, verification_status, source_label,
        duplicate_count, abuse_flag_count, is_demo, expires_at, created_at
      FROM public_hazard_feed
      WHERE status = 'verified'
        AND verification_status IN ('verified', 'demo')
      ORDER BY is_demo ASC, created_at DESC
      LIMIT 100
      `
    );

    const pendingCountRes = await pool.query<{ pending_count: number }>(
      `
      SELECT COUNT(*)::int AS pending_count
      FROM public_hazard_feed
      WHERE status IN ('submitted', 'under_review')
      `
    );

    const mapped = res.rows.map(mapPublicHazardRow);
    const demoRows = mapped.filter((item) => item.isDemoData);
    const pendingReviewCount = pendingCountRes.rows[0]?.pending_count ?? 0;

    return {
      storageMode: "postgres_postgis",
      databaseConfigured: true,
      items: mapped,
      approvedItems: mapped,
      pendingReviewCount,
      demoItems: demoRows.length > 0 ? demoRows : approvedDemoFallback,
    };
  } catch {
    return {
      storageMode: "local_browser_only",
      databaseConfigured: true,
      items: approvedDemoFallback,
      approvedItems: approvedDemoFallback,
      pendingReviewCount: 0,
      demoItems: approvedDemoFallback,
    };
  }
}

export async function createHazardReportRecord(
  input: CreateHazardReportInput
): Promise<CreateHazardReportResult> {
  const descRedacted = redactPersonalInfo(input.description);
  const locRedacted = redactPersonalInfo(input.location);
  const generalizedArea = generalizeAreaForFeed(
    locRedacted.sanitizedText || "Pune (general area)",
    input.category
  );

  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const pool = isDatabaseConfigured() ? getDbPool() : null;

  if (!pool) {
    const localReport: HazardReport = {
      id: `hz-report-${now.getTime()}`,
      category: input.category,
      location: generalizedArea,
      description: descRedacted.sanitizedText,
      language: input.language,
      // Never echo raw user coordinates back through community endpoints
      confirmedCoordinates: null,
      observationTimestamp: input.observationTimestamp,
      reportedAt: now.toISOString(),
      reportedAtLabel: "Submitted (unverified) • Just now",
      expiresAt: expires.toISOString(),
      status: "submitted",
      verificationStatus: "unverified",
      sourceLabel: "Local Browser Storage (unverified)",
      duplicateCount: input.duplicateCount ?? 0,
      abuseFlagCount: 0,
      mapCoords: { x: 42, y: 48 },
      isLocalSubmission: true,
      isDemoData: false,
    };

    return {
      storageMode: "local_browser_only",
      report: localReport,
    };
  }

  try {
    const persisted = await withDbTransaction(pool, async (client) => {
      const hasCoords = Boolean(input.confirmedCoordinates);
      const insertSql = hasCoords
        ? `
          INSERT INTO hazard_reports (
            reporter_user_id, category, area_label, sanitized_description,
            language, area_point, confirmed_coordinates_supplied,
            observation_timestamp, status, verification_status,
            source_label, duplicate_count, is_demo, expires_at
          ) VALUES (
            $1, $2, $3, $4,
            $5, ST_SetSRID(ST_MakePoint($6, $7), 4326)::geography, TRUE,
            $8, 'submitted', 'unverified',
            'Database (unverified)', $9, FALSE, $10
          )
          RETURNING
            id, category, area_label, sanitized_description, language,
            observation_timestamp, status, verification_status, source_label,
            duplicate_count, abuse_flag_count, is_demo, expires_at, created_at
        `
        : `
          INSERT INTO hazard_reports (
            reporter_user_id, category, area_label, sanitized_description,
            language, area_point, confirmed_coordinates_supplied,
            observation_timestamp, status, verification_status,
            source_label, duplicate_count, is_demo, expires_at
          ) VALUES (
            $1, $2, $3, $4,
            $5, NULL, FALSE,
            $6, 'submitted', 'unverified',
            'Database (unverified)', $7, FALSE, $8
          )
          RETURNING
            id, category, area_label, sanitized_description, language,
            observation_timestamp, status, verification_status, source_label,
            duplicate_count, abuse_flag_count, is_demo, expires_at, created_at
        `;

      const params: unknown[] = hasCoords
        ? [
            input.reporterUserId ?? null,
            input.category,
            generalizedArea,
            descRedacted.sanitizedText,
            input.language,
            (input.confirmedCoordinates as LatLng).lng,
            (input.confirmedCoordinates as LatLng).lat,
            input.observationTimestamp,
            input.duplicateCount ?? 0,
            expires.toISOString(),
          ]
        : [
            input.reporterUserId ?? null,
            input.category,
            generalizedArea,
            descRedacted.sanitizedText,
            input.language,
            input.observationTimestamp,
            input.duplicateCount ?? 0,
            expires.toISOString(),
          ];

      const rowRes = await client.query<PublicHazardRow>(insertSql, params);
      const insertedRow = rowRes.rows[0];

      await client.query(
        `
        INSERT INTO moderation_records (
          target_type, target_id, action, reason, moderator_role
        ) VALUES ('hazard_report', $1, 'submit', $2, 'system_auto')
        `,
        [
          insertedRow.id,
          descRedacted.redactionsApplied.length > 0
            ? `auto_redacted:${descRedacted.redactionsApplied.join(",")}`
            : "clean_submission",
        ]
      );

      return mapPublicHazardRow(insertedRow);
    });

    return {
      storageMode: "postgres_postgis",
      report: persisted,
    };
  } catch {
    return {
      storageMode: "local_browser_only",
      report: {
        id: `hz-report-${now.getTime()}`,
        category: input.category,
        location: generalizedArea,
        description: descRedacted.sanitizedText,
        language: input.language,
        confirmedCoordinates: null,
        observationTimestamp: input.observationTimestamp,
        reportedAt: now.toISOString(),
        reportedAtLabel: "Submitted (unverified) • Just now",
        expiresAt: expires.toISOString(),
        status: "submitted",
        verificationStatus: "unverified",
        sourceLabel: "Local Browser Storage (unverified)",
        duplicateCount: input.duplicateCount ?? 0,
        abuseFlagCount: 0,
        mapCoords: { x: 42, y: 48 },
        isLocalSubmission: true,
        isDemoData: false,
      },
    };
  }
}
