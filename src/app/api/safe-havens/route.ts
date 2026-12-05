import { NextRequest, NextResponse } from "next/server";
import { getSafeHavenProvider } from "@/lib/services/safe-havens";

function parseOptionalNumber(raw: string | null): number | null | "invalid" {
  if (raw === null || raw.trim() === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : "invalid";
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const category = searchParams.get("category") ?? "all";
  const search = searchParams.get("search") ?? searchParams.get("q") ?? "";
  const facility = searchParams.get("facility") ?? "all";
  const openNowVerified =
    searchParams.get("openNowVerified") === "true" ||
    searchParams.get("openNow") === "true";

  const lat = parseOptionalNumber(searchParams.get("lat"));
  const lng = parseOptionalNumber(searchParams.get("lng"));
  const radius = parseOptionalNumber(searchParams.get("radius"));

  if (lat === "invalid" || lng === "invalid" || radius === "invalid") {
    return NextResponse.json(
      {
        error:
          "Invalid spatial query parameter. 'lat', 'lng', and 'radius' must be valid numbers.",
      },
      { status: 400 }
    );
  }

  if ((lat !== null && lng === null) || (lat === null && lng !== null)) {
    return NextResponse.json(
      {
        error:
          "Both 'lat' and 'lng' must be provided together for spatial queries.",
      },
      { status: 400 }
    );
  }

  if (lat !== null && (lat < -90 || lat > 90)) {
    return NextResponse.json(
      { error: "'lat' must be between -90 and 90." },
      { status: 400 }
    );
  }

  if (lng !== null && (lng < -180 || lng > 180)) {
    return NextResponse.json(
      { error: "'lng' must be between -180 and 180." },
      { status: 400 }
    );
  }

  if (radius !== null && radius <= 0) {
    return NextResponse.json(
      { error: "'radius' (meters) must be greater than 0." },
      { status: 400 }
    );
  }

  const provider = getSafeHavenProvider();
  const result = await provider.querySafeHavens({
    category,
    search,
    openNowVerified,
    facility,
    lat,
    lng,
    radiusMeters: radius,
  });

  return NextResponse.json(result, { status: 200 });
}
