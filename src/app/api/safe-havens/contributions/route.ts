import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/db/auth";
import {
  getDbPool,
  isDatabaseConfigured,
  withDbTransaction,
} from "@/lib/db/pool";
import { redactPersonalInfo } from "@/lib/services/reports/redact";
import type { TriStateAvailability } from "@/types";

const VALID_TRI_STATE = new Set<TriStateAvailability>([
  "available",
  "unavailable",
  "unknown",
]);

interface ContributionRow {
  id: string;
  safe_haven_id: string;
  sanitary_pad_availability: TriStateAvailability;
  womens_washroom_available: TriStateAvailability;
  cleanliness_observation: string | null;
  opening_hours_observed: string | null;
  access_restrictions_observed: string | null;
  verification_status: string;
  moderation_status: string;
  created_at: string;
}

export async function GET(req: NextRequest) {
  const safeHavenId = req.nextUrl.searchParams.get("safeHavenId")?.trim() ?? "";
  if (safeHavenId.length > 120) {
    return NextResponse.json(
      { error: "Invalid safeHavenId parameter." },
      { status: 400 }
    );
  }

  const pool = isDatabaseConfigured() ? getDbPool() : null;
  if (!pool) {
    return NextResponse.json(
      {
        storageMode: "local_browser_only",
        contributions: [],
      },
      { status: 200 }
    );
  }

  try {
    // Public view omits contributor_user_id and only returns approved/demo/submitted facility notes cleanly labelled
    const res = safeHavenId
      ? await pool.query<ContributionRow>(
          `SELECT id, safe_haven_id, sanitary_pad_availability, womens_washroom_available,
                  cleanliness_observation, opening_hours_observed, access_restrictions_observed,
                  verification_status, moderation_status, created_at
           FROM facility_contributions
           WHERE safe_haven_id = $1
             AND moderation_status = 'verified'
           ORDER BY created_at DESC
           LIMIT 50`,
          [safeHavenId]
        )
      : await pool.query<ContributionRow>(
          `SELECT id, safe_haven_id, sanitary_pad_availability, womens_washroom_available,
                  cleanliness_observation, opening_hours_observed, access_restrictions_observed,
                  verification_status, moderation_status, created_at
           FROM facility_contributions
           WHERE moderation_status = 'verified'
           ORDER BY created_at DESC
           LIMIT 50`
        );

    return NextResponse.json(
      {
        storageMode: "postgres_postgis",
        contributions: res.rows.map((r) => ({
          id: r.id,
          safeHavenId: r.safe_haven_id,
          sanitaryPadAvailability: r.sanitary_pad_availability,
          womensWashroomAvailable: r.womens_washroom_available,
          cleanlinessObservation: r.cleanliness_observation,
          openingHoursObserved: r.opening_hours_observed,
          accessRestrictionsObserved: r.access_restrictions_observed,
          verificationStatus: r.verification_status,
          moderationStatus: r.moderation_status,
          createdAt: r.created_at,
        })),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        storageMode: "local_browser_only",
        contributions: [],
      },
      { status: 200 }
    );
  }
}

export async function POST(req: NextRequest) {
  // Require authenticated identity to persist to PostgreSQL facility_contributions.
  // Unauthenticated browser sessions fall back strictly to local unverified drafts.
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json(
      {
        error:
          "Authentication required to save facility contributions to PostgreSQL. Save as a local unverified draft instead.",
        requiresAuthForServerPersist: true,
      },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = (await req.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const safeHavenId =
    typeof body.safeHavenId === "string" ? body.safeHavenId.trim() : "";
  if (!safeHavenId || safeHavenId.length > 120) {
    return NextResponse.json(
      { error: "'safeHavenId' is required." },
      { status: 400 }
    );
  }

  const sanitaryPadAvailability =
    typeof body.sanitaryPadAvailability === "string" &&
    VALID_TRI_STATE.has(body.sanitaryPadAvailability as TriStateAvailability)
      ? (body.sanitaryPadAvailability as TriStateAvailability)
      : "unknown";

  const womensWashroomAvailable =
    typeof body.womensWashroomAvailable === "string" &&
    VALID_TRI_STATE.has(body.womensWashroomAvailable as TriStateAvailability)
      ? (body.womensWashroomAvailable as TriStateAvailability)
      : "unknown";

  const cleanlinessRaw =
    typeof body.cleanlinessObservation === "string"
      ? body.cleanlinessObservation.trim().slice(0, 240)
      : "";
  const hoursRaw =
    typeof body.openingHoursObserved === "string"
      ? body.openingHoursObserved.trim().slice(0, 120)
      : "";
  const accessRaw =
    typeof body.accessRestrictionsObserved === "string"
      ? body.accessRestrictionsObserved.trim().slice(0, 180)
      : "";

  const cleanlinessClean = cleanlinessRaw
    ? redactPersonalInfo(cleanlinessRaw).sanitizedText
    : "";
  const hoursClean = hoursRaw ? redactPersonalInfo(hoursRaw).sanitizedText : "";
  const accessClean = accessRaw ? redactPersonalInfo(accessRaw).sanitizedText : "";

  const hasObservation =
    sanitaryPadAvailability !== "unknown" ||
    womensWashroomAvailable !== "unknown" ||
    Boolean(cleanlinessClean) ||
    Boolean(hoursClean) ||
    Boolean(accessClean);

  if (!hasObservation) {
    return NextResponse.json(
      { error: "Provide at least one facility observation." },
      { status: 400 }
    );
  }

  const pool = isDatabaseConfigured() ? getDbPool() : null;
  if (!pool) {
    return NextResponse.json(
      {
        storageMode: "local_browser_only",
        persisted: false,
        message: "Database not configured; keep contribution as a local draft.",
      },
      { status: 200 }
    );
  }

  try {
    const result = await withDbTransaction(pool, async (client) => {
      const havenCheck = await client.query<{ id: string }>(
        `SELECT id FROM safe_havens WHERE id = $1`,
        [safeHavenId]
      );
      if (havenCheck.rows.length === 0) {
        return { notFound: true as const };
      }

      // Contributions always begin as community_reported / submitted; never alter verified safe_havens facts
      const insertRes = await client.query<ContributionRow>(
        `INSERT INTO facility_contributions (
           safe_haven_id, contributor_user_id, sanitary_pad_availability,
           womens_washroom_available, cleanliness_observation, opening_hours_observed,
           access_restrictions_observed, verification_status, moderation_status
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, 'community_reported', 'submitted'
         )
         RETURNING id, safe_haven_id, sanitary_pad_availability, womens_washroom_available,
                   cleanliness_observation, opening_hours_observed, access_restrictions_observed,
                   verification_status, moderation_status, created_at`,
        [
          safeHavenId,
          auth.user.userId,
          sanitaryPadAvailability,
          womensWashroomAvailable,
          cleanlinessClean || null,
          hoursClean || null,
          accessClean || null,
        ]
      );

      const created = insertRes.rows[0];
      await client.query(
        `INSERT INTO moderation_records (
           target_type, target_id, action, reason, moderator_role
         ) VALUES ('facility_contribution', $1, 'submit', 'community_draft_submitted', 'system_auto')`,
        [created.id]
      );

      return { notFound: false as const, contribution: created };
    });

    if (result.notFound) {
      return NextResponse.json(
        { error: "Referenced Safe Haven record was not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        storageMode: "postgres_postgis",
        persisted: true,
        contribution: {
          id: result.contribution.id,
          safeHavenId: result.contribution.safe_haven_id,
          sanitaryPadAvailability: result.contribution.sanitary_pad_availability,
          womensWashroomAvailable: result.contribution.womens_washroom_available,
          cleanlinessObservation: result.contribution.cleanliness_observation,
          openingHoursObserved: result.contribution.opening_hours_observed,
          accessRestrictionsObserved:
            result.contribution.access_restrictions_observed,
          verificationStatus: result.contribution.verification_status,
          moderationStatus: result.contribution.moderation_status,
          createdAt: result.contribution.created_at,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to save facility contribution." },
      { status: 500 }
    );
  }
}
