import { DEMO_SAFE_HAVENS } from "@/data/demo-safe-havens";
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

function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function normalizeCategory(raw?: string): string {
  if (!raw || raw === "all") return "all";
  return CATEGORY_ALIASES[raw] ?? raw;
}

function matchesFacility(place: SafeHaven, facility?: string): boolean {
  if (!facility || facility === "all") return true;
  switch (facility) {
    case "sanitary_pads":
      return (
        place.sanitaryPadAvailability === "available" ||
        place.category === "menstrual_hygiene" ||
        place.category === "pharmacy_24_7"
      );
    case "womens_washroom":
      return (
        place.category === "womens_washroom" ||
        place.womenSpecificFacilities.some((f) =>
          f.toLowerCase().includes("washroom") ||
          f.toLowerCase().includes("restroom")
        )
      );
    case "women_facilities":
      return (
        place.womenSpecificFacilities.length > 0 ||
        place.category === "womens_hostel" ||
        place.category === "womens_washroom" ||
        place.category === "menstrual_hygiene"
      );
    case "accessibility":
      return Boolean(
        place.accessibilityInfo &&
          !place.accessibilityInfo.toLowerCase().startsWith("unknown")
      );
    default:
      return true;
  }
}

export class DemoSafeHavenProvider implements SafeHavenProvider {
  async querySafeHavens(
    params: SafeHavenQueryParams
  ): Promise<SafeHavenQueryResult> {
    const normalizedCategory = normalizeCategory(params.category);
    const search = (params.search ?? "").trim().toLowerCase();
    const hasCoords =
      typeof params.lat === "number" && typeof params.lng === "number";
    const radiusMeters =
      typeof params.radiusMeters === "number" && params.radiusMeters > 0
        ? params.radiusMeters
        : null;

    let items: SafeHaven[] = DEMO_SAFE_HAVENS.map((place) => {
      if (
        hasCoords &&
        typeof place.latitude === "number" &&
        typeof place.longitude === "number"
      ) {
        return {
          ...place,
          distanceMeters: haversineDistanceMeters(
            params.lat as number,
            params.lng as number,
            place.latitude,
            place.longitude
          ),
        };
      }
      return { ...place, distanceMeters: null };
    });

    items = items.filter((place) => {
      if (normalizedCategory !== "all" && place.category !== normalizedCategory) {
        return false;
      }

      if (params.openNowVerified) {
        if (
          place.verificationStatus !== "verified" ||
          place.openingStatus !== "open"
        ) {
          return false;
        }
      }

      if (!matchesFacility(place, params.facility)) {
        return false;
      }

      if (search) {
        const haystack = [
          place.name,
          place.category,
          place.area,
          place.address,
          ...place.womenSpecificFacilities,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(search)) {
          return false;
        }
      }

      if (hasCoords && radiusMeters !== null) {
        if (
          typeof place.distanceMeters !== "number" ||
          place.distanceMeters > radiusMeters
        ) {
          return false;
        }
      }

      return true;
    });

    if (hasCoords) {
      items.sort((a, b) => {
        const da = a.distanceMeters ?? Number.MAX_SAFE_INTEGER;
        const db = b.distanceMeters ?? Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }

    return {
      items,
      total: items.length,
      provider: "demo",
      spatialFilter: {
        lat: hasCoords ? (params.lat as number) : null,
        lng: hasCoords ? (params.lng as number) : null,
        radiusMeters,
        applied: hasCoords && radiusMeters !== null,
      },
      disclaimer:
        "Demo dataset only. Live Google Places and PostGIS verification are not connected; verify hours and facility availability locally.",
    };
  }
}

export const demoSafeHavenProvider = new DemoSafeHavenProvider();
