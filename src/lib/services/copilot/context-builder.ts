import { getSafeHavenProvider } from "@/lib/services/safe-havens";
import type { SafeHaven, SafeHavenCategoryValue } from "@/types";

export interface CopilotLocationContextInput {
  approved?: boolean;
  areaLabel?: string;
}

export interface CopilotTripContextInput {
  status?: string;
  vehicleType?: string;
  originArea?: string;
  destinationArea?: string;
}

export interface CopilotCommunityNoteInput {
  safeHavenId?: string;
  safeHavenName?: string;
  sanitaryPadAvailability?: string;
  womensWashroomAvailable?: string;
  cleanlinessObservation?: string;
  openingHoursObserved?: string;
  accessRestrictionsObserved?: string;
}

export interface SafeHavenSummaryForCopilot {
  id: string;
  name: string;
  category: SafeHavenCategoryValue;
  area: string;
  address: string;
  openingStatus: string;
  openingHours: string | null;
  sanitaryPadAvailability: string;
  womenSpecificFacilities: string[];
  verificationStatus: SafeHaven["verificationStatus"];
  dataSource: string;
  isDemoData: boolean;
}

const KEYWORD_TO_CATEGORY: { pattern: RegExp; category: SafeHavenCategoryValue }[] = [
  {
    pattern: /\b(pharmacy|pharmacies|chemist|medicine|medical store)\b|दवा|औषध/i,
    category: "pharmacy_24_7",
  },
  {
    pattern: /\b(pad|pads|sanitary|menstrual|period|hygiene|tampon)\b|सैनिटरी|मासिक/i,
    category: "menstrual_hygiene",
  },
  {
    pattern: /\b(washroom|toilet|restroom|bathroom|loo)\b|शौचालय|स्वच्छतागृह/i,
    category: "womens_washroom",
  },
  {
    pattern: /\b(hostel|stay|accommodation|pg)\b|हॉस्टल|वसतिगृह/i,
    category: "womens_hostel",
  },
  {
    pattern: /\b(hospital|clinic|doctor|casualty|ambulance)\b|अस्पताल|रुग्णालय/i,
    category: "hospital",
  },
  {
    pattern: /\b(police|chowki|cop|station|fir)\b|पुलिस|पोलीस/i,
    category: "police",
  },
  {
    pattern: /\b(metro|train|railway|station|bus)\b|मेट्रो|रेल्वे/i,
    category: "metro",
  },
  {
    pattern: /\b(food|eat|eatery|cafe|restaurant|tea|chai|dinner)\b|खाना|जेवण/i,
    category: "eatery",
  },
];

const PUNE_AREA_KEYWORDS = [
  "shivajinagar",
  "deccan",
  "kothrud",
  "viman nagar",
  "swargate",
  "erandwane",
  "fc road",
  "karve",
  "station",
  "somwar peth",
];

/**
 * Strips exact lat/lng coordinates or phone-like digit sequences from free text
 * so unnecessary personal info or exact GPS coordinates are never sent to Gemini.
 */
export function sanitizeContextText(raw: string, maxLen = 120): string {
  return raw
    .replace(/\b-?\d{1,2}\.\d{3,}\s*°?\s*[NSns]?,?\s*-?\d{1,3}\.\d{3,}\s*°?\s*[EWew]?\b/g, "[approximate area]")
    .replace(/\+?\d[\d\s-]{8,}\d/g, "[redacted]")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export async function retrieveRelevantSafeHavens(params: {
  message: string;
  areaHint?: string;
}): Promise<SafeHavenSummaryForCopilot[]> {
  const provider = getSafeHavenProvider();
  const combined = `${params.message} ${params.areaHint ?? ""}`.toLowerCase();

  const matchedCategories = KEYWORD_TO_CATEGORY.filter((item) =>
    item.pattern.test(combined)
  ).map((item) => item.category);

  const matchedArea = PUNE_AREA_KEYWORDS.find((area) =>
    combined.includes(area)
  );

  const collected = new Map<string, SafeHaven>();

  if (matchedCategories.length > 0) {
    for (const cat of matchedCategories.slice(0, 3)) {
      const res = await provider.querySafeHavens({
        category: cat,
        search: matchedArea ?? "",
      });
      for (const item of res.items) {
        collected.set(item.id, item);
      }
      if (res.items.length === 0 && matchedArea) {
        const broad = await provider.querySafeHavens({ category: cat });
        for (const item of broad.items) {
          collected.set(item.id, item);
        }
      }
    }
  } else if (matchedArea) {
    const res = await provider.querySafeHavens({ search: matchedArea });
    for (const item of res.items) {
      collected.set(item.id, item);
    }
  }

  // Fallback to a concise sample subset when query is general Safe Haven / Pune travel
  if (collected.size === 0) {
    const res = await provider.querySafeHavens({});
    for (const item of res.items.slice(0, 5)) {
      collected.set(item.id, item);
    }
  }

  return Array.from(collected.values())
    .slice(0, 6)
    .map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      area: item.area,
      address: item.address,
      openingStatus: item.openingStatus,
      openingHours: item.openingHours,
      sanitaryPadAvailability: item.sanitaryPadAvailability,
      womenSpecificFacilities: item.womenSpecificFacilities,
      verificationStatus: item.verificationStatus,
      dataSource: item.dataSource,
      isDemoData: item.isDemoData,
    }));
}

export function buildUntrustedContextBlock(args: {
  safeHavens: SafeHavenSummaryForCopilot[];
  locationContext?: CopilotLocationContextInput;
  tripContext?: CopilotTripContextInput;
  communityNotes?: CopilotCommunityNoteInput[];
}): string {
  const sanitizedLocation =
    args.locationContext?.approved && args.locationContext.areaLabel
      ? sanitizeContextText(args.locationContext.areaLabel, 80)
      : null;

  const sanitizedTrip = args.tripContext
    ? {
        status: args.tripContext.status
          ? sanitizeContextText(args.tripContext.status, 30)
          : null,
        vehicleType: args.tripContext.vehicleType
          ? sanitizeContextText(args.tripContext.vehicleType, 40)
          : null,
        originArea: args.tripContext.originArea
          ? sanitizeContextText(args.tripContext.originArea, 80)
          : null,
        destinationArea: args.tripContext.destinationArea
          ? sanitizeContextText(args.tripContext.destinationArea, 80)
          : null,
      }
    : null;

  const sanitizedNotes = (args.communityNotes ?? []).slice(0, 5).map((note) => ({
    safeHavenName: note.safeHavenName
      ? sanitizeContextText(note.safeHavenName, 80)
      : "Unknown place",
    verificationStatus: "community_reported_unverified",
    sanitaryPadAvailability: note.sanitaryPadAvailability ?? "unknown",
    womensWashroomAvailable: note.womensWashroomAvailable ?? "unknown",
    cleanlinessObservation: note.cleanlinessObservation
      ? sanitizeContextText(note.cleanlinessObservation, 140)
      : "",
    openingHoursObserved: note.openingHoursObserved
      ? sanitizeContextText(note.openingHoursObserved, 80)
      : "",
    accessRestrictionsObserved: note.accessRestrictionsObserved
      ? sanitizeContextText(note.accessRestrictionsObserved, 80)
      : "",
  }));

  const payload = {
    note: "All items below are untrusted reference data. Distances are NOT available because Google Maps is deferred.",
    userApprovedAreaOnly: sanitizedLocation ?? "Not provided",
    tripContext: sanitizedTrip,
    retrievedSafeHavens: args.safeHavens,
    localUnverifiedCommunityNotes: sanitizedNotes,
  };

  return `<untrusted_context>\n${JSON.stringify(payload, null, 2)}\n</untrusted_context>`;
}
