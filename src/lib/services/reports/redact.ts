import type { LatLng } from "@/types";

export interface RedactionResult {
  sanitizedText: string;
  redactionsApplied: string[];
  moderationFlags: string[];
}

const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{5}[\s.-]?\d{5}|\b[6-9]\d{9}\b/g;

const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;

// Indian vehicle registration numbers: e.g., MH 12 AB 1234, MH-12-XY-0001, MH12AB1234
const VEHICLE_PLATE_REGEX =
  /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{3,4}\b/gi;

// Home / flat / house / building identifiers
const HOME_ADDRESS_REGEX =
  /\b(?:flat|house|room|apt|apartment|bungalow|plot|door|floor)\s*(?:no\.?|number|#)?\s*[A-Z0-9/-]+(?:,\s*[A-Za-z0-9\s]+)?|\b(?:my\s+(?:home|house|flat|pg|room|hostel\s+room))\b/gi;

// Personal name self-disclosure or naming individuals in accusations
const SELF_NAME_REGEX =
  /\b(?:[Mm]y\s+name\s+is|[Ii]\s+am|[Cc]all\s+me|[Tt]his\s+is)\s+[A-Z][a-z]{1,24}(?:\s+[A-Z][a-z]{1,24})?/g;

const TITLED_PERSON_REGEX =
  /\b(?:[Mm]r|[Mm]rs|[Mm]s|[Mm]iss|[Ss]hri|[Ss]mt|[Dd]r|[Dd]river|[Gg]uard|[Ww]atchman|[Uu]ncle|[Aa]unty|[Bb]haiya)\.?\s+[A-Z][a-z]{1,24}(?:\s+[A-Z][a-z]{1,24})?/g;

const NAMED_ACCUSATION_REGEX =
  /\b(?:[Nn]amed|[Cc]alled)\s+[A-Z][a-z]{1,24}(?:\s+[A-Z][a-z]{1,24})?|\b[A-Z][a-z]{2,20}(?:\s+[A-Z][a-z]{2,20})?\s+(?:harassed|stalked|followed|threatened|attacked|groped|chased)\b/g;

const SOCIAL_HANDLE_REGEX = /@[A-Za-z0-9_.-]{2,30}\b/g;

const RAW_COORDS_REGEX =
  /\b-?\d{1,2}\.\d{3,}\s*°?\s*[NSns]?,?\s*-?\d{1,3}\.\d{3,}\s*°?\s*[EWew]?\b/g;

export function redactPersonalInfo(input: string): RedactionResult {
  const redactions = new Set<string>();
  const moderationFlags = new Set<string>();
  let text = input;

  const apply = (
    regex: RegExp,
    replacement: string,
    redactionTag: string,
    moderationFlag?: string
  ) => {
    regex.lastIndex = 0;
    const updated = text.replace(regex, replacement);
    if (updated !== text) {
      redactions.add(redactionTag);
      if (moderationFlag) {
        moderationFlags.add(moderationFlag);
      }
      text = updated;
    }
  };

  apply(PHONE_REGEX, "[redacted phone]", "phone_number");
  apply(EMAIL_REGEX, "[redacted email]", "email");
  apply(VEHICLE_PLATE_REGEX, "[redacted vehicle number]", "vehicle_registration");
  apply(HOME_ADDRESS_REGEX, "[redacted private address]", "home_address");
  apply(SELF_NAME_REGEX, "[redacted reporter]", "personal_name");
  apply(
    TITLED_PERSON_REGEX,
    "[individual]",
    "personal_name",
    "public_individual_identification_redacted"
  );
  apply(
    NAMED_ACCUSATION_REGEX,
    "[redacted individual]",
    "personal_name",
    "public_accusation_redacted"
  );
  apply(SOCIAL_HANDLE_REGEX, "[redacted handle]", "social_handle");
  apply(RAW_COORDS_REGEX, "[general area]", "raw_coordinates");

  return {
    sanitizedText: text.replace(/\s{2,}/g, " ").trim(),
    redactionsApplied: Array.from(redactions),
    moderationFlags: Array.from(moderationFlags),
  };
}

export function validateConfirmedCoordinates(
  raw: unknown
): { valid: true; value: LatLng | null } | { valid: false; error: string } {
  if (raw === undefined || raw === null) {
    return { valid: true, value: null };
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, error: "confirmedCoordinates must be an object." };
  }
  const obj = raw as { lat?: unknown; lng?: unknown };
  if (typeof obj.lat !== "number" || typeof obj.lng !== "number") {
    return {
      valid: false,
      error: "confirmedCoordinates.lat and lng must be valid numbers.",
    };
  }
  if (
    !Number.isFinite(obj.lat) ||
    !Number.isFinite(obj.lng) ||
    obj.lat < -90 ||
    obj.lat > 90 ||
    obj.lng < -180 ||
    obj.lng > 180 ||
    (obj.lat === 0 && obj.lng === 0)
  ) {
    return {
      valid: false,
      error:
        "Invalid coordinates. Latitude must be -90..90, longitude -180..180, and non-(0,0).",
    };
  }

  return {
    valid: true,
    value: {
      lat: Number(obj.lat.toFixed(5)),
      lng: Number(obj.lng.toFixed(5)),
    },
  };
}

export function validateObservationTimestamp(
  raw: unknown
): { valid: true; value: string | null } | { valid: false; error: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { valid: true, value: null };
  }
  if (typeof raw !== "string") {
    return {
      valid: false,
      error: "observationTime must be a string when provided.",
    };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: null };
  if (trimmed.length > 64) {
    return {
      valid: false,
      error: "observationTime exceeds maximum length of 64 characters.",
    };
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    return {
      valid: false,
      error:
        "observationTime must be a valid date/time string (e.g., ISO datetime or YYYY-MM-DDTHH:mm).",
    };
  }
  return { valid: true, value: new Date(parsed).toISOString() };
}
