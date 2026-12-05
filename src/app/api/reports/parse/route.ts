import { NextRequest, NextResponse } from "next/server";
import { checkCopilotRateLimit } from "@/lib/services/copilot/rate-limit";
import { parseHazardReportWithGemini } from "@/lib/services/reports/parser";
import {
  validateConfirmedCoordinates,
  validateObservationTimestamp,
} from "@/lib/services/reports/redact";
import type { AppLanguage } from "@/types";

const MAX_REQUEST_BYTES = 12_288;
const MAX_TEXT_CHARS = 1200;
const VALID_LANGUAGES = new Set<AppLanguage>(["en", "hi", "mr"]);

function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return `report-parse:${first}`;
  }
  return `report-parse:${req.headers.get("x-real-ip")?.trim() || "local"}`;
}

export async function POST(req: NextRequest) {
  const rate = checkCopilotRateLimit(getClientIdentifier(req));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Too many report parsing requests. Please wait briefly.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let rawBody = "";
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: "Request payload exceeds 12 KB limit." },
      { status: 413 }
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody) as unknown;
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

  if (typeof body.rawText !== "string" || !body.rawText.trim()) {
    return NextResponse.json(
      { error: "'rawText' must be a non-empty string." },
      { status: 400 }
    );
  }
  const rawText = body.rawText.trim();
  if (rawText.length > MAX_TEXT_CHARS) {
    return NextResponse.json(
      {
        error: `'rawText' exceeds maximum length of ${MAX_TEXT_CHARS} characters.`,
      },
      { status: 400 }
    );
  }

  let language: AppLanguage = "en";
  if (body.language !== undefined) {
    if (
      typeof body.language !== "string" ||
      !VALID_LANGUAGES.has(body.language as AppLanguage)
    ) {
      return NextResponse.json(
        { error: "'language' must be 'en', 'hi', or 'mr'." },
        { status: 400 }
      );
    }
    language = body.language as AppLanguage;
  }

  const locationLabel =
    typeof body.locationLabel === "string"
      ? body.locationLabel.trim().slice(0, 160)
      : undefined;

  const coordsCheck = validateConfirmedCoordinates(body.confirmedCoordinates);
  if (!coordsCheck.valid) {
    return NextResponse.json({ error: coordsCheck.error }, { status: 400 });
  }

  const timeCheck = validateObservationTimestamp(body.observationTime);
  if (!timeCheck.valid) {
    return NextResponse.json({ error: timeCheck.error }, { status: 400 });
  }

  const parsedReport = await parseHazardReportWithGemini({
    rawText,
    language,
    locationLabel,
    confirmedCoordinates: coordsCheck.value,
    observationTimestamp: timeCheck.value,
  });

  return NextResponse.json(
    {
      parsedReport,
      note: "User-confirmed preview required before submission. Submitted reports remain unverified until reviewed.",
    },
    { status: 200 }
  );
}
