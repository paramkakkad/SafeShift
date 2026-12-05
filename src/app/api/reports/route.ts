import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/db/auth";
import {
  validateConfirmedCoordinates,
  validateObservationTimestamp,
} from "@/lib/services/reports/redact";
import {
  createHazardReportRecord,
  listPublicHazardReports,
} from "@/lib/services/reports/repository";
import type { AppLanguage, HazardCategory } from "@/types";

const VALID_CATEGORIES = new Set<HazardCategory>([
  "poor_lighting",
  "harassment",
  "stalking_or_following",
  "isolated_streets",
  "unsafe_transit",
  "broken_infrastructure",
  "suspicious_activity",
  "other_safety",
]);

const VALID_LANGUAGES = new Set<AppLanguage>(["en", "hi", "mr"]);

export async function GET() {
  const result = await listPublicHazardReports();
  return NextResponse.json(result, { status: 200 });
}

export async function POST(req: NextRequest) {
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
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (
    typeof body.category !== "string" ||
    !VALID_CATEGORIES.has(body.category as HazardCategory)
  ) {
    return NextResponse.json(
      { error: "Invalid hazard 'category'." },
      { status: 400 }
    );
  }
  const category = body.category as HazardCategory;

  if (typeof body.description !== "string" || !body.description.trim()) {
    return NextResponse.json(
      { error: "'description' is required." },
      { status: 400 }
    );
  }
  if (typeof body.location !== "string" || !body.location.trim()) {
    return NextResponse.json(
      { error: "'location' (general area) is required." },
      { status: 400 }
    );
  }

  const language: AppLanguage =
    typeof body.language === "string" &&
    VALID_LANGUAGES.has(body.language as AppLanguage)
      ? (body.language as AppLanguage)
      : "en";

  const coordsCheck = validateConfirmedCoordinates(body.confirmedCoordinates);
  if (!coordsCheck.valid) {
    return NextResponse.json({ error: coordsCheck.error }, { status: 400 });
  }

  const timeCheck = validateObservationTimestamp(body.observationTimestamp);
  if (!timeCheck.valid) {
    return NextResponse.json({ error: timeCheck.error }, { status: 400 });
  }

  const auth = authenticateRequest(req);
  const result = await createHazardReportRecord({
    category,
    location: body.location,
    description: body.description,
    language,
    confirmedCoordinates: coordsCheck.value,
    observationTimestamp: timeCheck.value,
    reporterUserId: auth.authenticated ? auth.user.userId : null,
  });

  return NextResponse.json(result, { status: 201 });
}
