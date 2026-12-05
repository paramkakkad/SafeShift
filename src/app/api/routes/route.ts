import { NextRequest, NextResponse } from "next/server";
import { checkCopilotRateLimit } from "@/lib/services/copilot/rate-limit";
import { planOsrmSafetyRoutes } from "@/lib/services/routing/osrm-service";
import type { AppLanguage, LatLng, TravelMode } from "@/types";

const VALID_MODES = new Set<TravelMode>([
  "auto_cab",
  "metro_walk",
  "walking",
  "two_wheeler",
]);

const VALID_LANGUAGES = new Set<AppLanguage>(["en", "hi", "mr"]);

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return `routes:${first}`;
  }
  return `routes:${req.headers.get("x-real-ip")?.trim() || "local"}`;
}

function parseCoords(raw: unknown): LatLng | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { lat, lng } = raw as { lat?: unknown; lng?: unknown };
  if (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  ) {
    return { lat, lng };
  }
  return null;
}

export async function POST(req: NextRequest) {
  const rate = checkCopilotRateLimit(getClientIp(req));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        available: false,
        error: "Too many routing requests. Please wait briefly and try again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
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

  const originText =
    typeof body.originText === "string" ? body.originText.trim().slice(0, 160) : "";
  const destinationText =
    typeof body.destinationText === "string"
      ? body.destinationText.trim().slice(0, 160)
      : "";
  const originCoords = parseCoords(body.originCoords);
  const destinationCoords = parseCoords(body.destinationCoords);

  if (!originText && !originCoords) {
    return NextResponse.json(
      { error: "Provide a starting location or GPS coordinates." },
      { status: 400 }
    );
  }

  if (!destinationText && !destinationCoords) {
    return NextResponse.json(
      { error: "Provide a destination in Pune." },
      { status: 400 }
    );
  }

  const mode: TravelMode =
    typeof body.mode === "string" && VALID_MODES.has(body.mode as TravelMode)
      ? (body.mode as TravelMode)
      : "auto_cab";

  const language: AppLanguage =
    typeof body.language === "string" &&
    VALID_LANGUAGES.has(body.language as AppLanguage)
      ? (body.language as AppLanguage)
      : "en";

  const result = await planOsrmSafetyRoutes({
    originText,
    destinationText,
    originCoords,
    destinationCoords,
    mode,
    language,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        available: false,
        error: result.error,
      },
      { status: result.status }
    );
  }

  return NextResponse.json(
    {
      available: true,
      origin: result.origin,
      destination: result.destination,
      routes: result.routes,
      spatialProvider: result.spatialProvider,
    },
    { status: 200 }
  );
}
