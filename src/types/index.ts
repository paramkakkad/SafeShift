/**
 * Shared TypeScript domain types for SafeShift.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export type ThemeMode = "light" | "dark";

export type AppLanguage = "en" | "hi" | "mr";

export type TravelMode = "walking" | "auto_cab" | "metro_walk" | "two_wheeler";

export type SafeHavenCategoryValue =
  | "pharmacy_24_7"
  | "womens_hostel"
  | "hospital"
  | "police"
  | "metro"
  | "eatery"
  | "womens_washroom"
  | "menstrual_hygiene";

export type SafeHavenCategory = "all" | SafeHavenCategoryValue;

export type SafeHavenVerificationStatus =
  | "verified"
  | "community_reported"
  | "unknown"
  | "demo";

export type SafeHavenOpeningStatus = "open" | "closed" | "unknown";

export type TriStateAvailability = "available" | "unavailable" | "unknown";

export interface SafeHaven {
  id: string;
  name: string;
  category: SafeHavenCategoryValue;
  area: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  openingHours: string | null;
  openingStatus: SafeHavenOpeningStatus;
  contactNumber: string | null;
  womenSpecificFacilities: string[];
  sanitaryPadAvailability: TriStateAvailability;
  washroomCleanliness: string | null;
  accessibilityInfo: string | null;
  entryRestrictions: string | null;
  verificationStatus: SafeHavenVerificationStatus;
  dataSource: string;
  lastVerifiedAt: string | null;
  mapCoords: { x: number; y: number };
  distanceMeters?: number | null;
  isDemoData: boolean;
}

/** Backwards-compatible alias for map/home components */
export type SafeHavenPlace = SafeHaven;

export interface SafeHavenCommunityReport {
  id: string;
  safeHavenId: string;
  safeHavenName: string;
  sanitaryPadAvailability: TriStateAvailability;
  womensWashroomAvailable: TriStateAvailability;
  cleanlinessObservation: string;
  openingHoursObserved: string;
  accessRestrictionsObserved: string;
  submittedAt: string;
  verificationStatus: "community_reported";
  storageScope: "local_browser_only" | "postgres_postgis";
}

export interface SavedSafeHavenRecord {
  safeHaven: SafeHaven;
  savedAt: string;
}

export type HazardCategory =
  | "poor_lighting"
  | "harassment"
  | "stalking_or_following"
  | "isolated_streets"
  | "unsafe_transit"
  | "broken_infrastructure"
  | "suspicious_activity"
  | "other_safety";

export type ReportLifecycleStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "verified"
  | "rejected"
  | "expired";

export type ReportVerificationStatus = "unverified" | "verified" | "demo";

export interface ParsedHazardReport {
  category: HazardCategory;
  sanitizedDescription: string;
  language: AppLanguage;
  areaOrLandmark: string;
  confirmedCoordinates: LatLng | null;
  observationTimestamp: string | null;
  requiresLocationConfirmation: boolean;
  requiresUserConfirmation: boolean;
  verificationStatus: "unverified";
  redactionsApplied: string[];
  moderationFlags: string[];
  parserProvider: "gemini" | "deterministic_fallback";
  model?: string;
}

export interface HazardReport {
  id: string;
  category: HazardCategory;
  /** Generalized area or public landmark — avoids exposing victim addresses */
  location: string;
  description: string;
  language: AppLanguage;
  confirmedCoordinates: LatLng | null;
  observationTimestamp: string | null;
  reportedAt: string;
  reportedAtLabel: string;
  expiresAt: string;
  status: ReportLifecycleStatus;
  verificationStatus: ReportVerificationStatus;
  sourceLabel: string;
  duplicateCount: number;
  abuseFlagCount: number;
  abuseFlaggedByUser?: boolean;
  mapCoords: { x: number; y: number };
  isLocalSubmission?: boolean;
  isDemoData: boolean;
}

export interface DemoRouteOption {
  id: string;
  name: string;
  mode: TravelMode;
  durationMinutes: number;
  distanceKm: number;
  lightingNote: string;
  safeHavensCount: number;
  hazardsCount: number;
  geminiExplanation: string;
  cautionNote: string;
  pathD: string;
  isDemoData: true;
}

export interface RealRouteOption {
  id: string;
  name: string;
  mode: TravelMode;
  durationMinutes: number;
  distanceKm: number;
  distanceMeters: number;
  durationSeconds: number;
  geometry: LatLng[];
  safeHavensCount: number;
  safeHavensAlongRoute: SafeHaven[];
  hazardsCount: number;
  hazardsNearRoute: {
    id: string;
    category: string;
    areaLabel: string;
    verificationStatus: string;
    isDemo: boolean;
    distanceMeters: number | null;
  }[];
  lightingNote: string;
  geminiExplanation: string;
  explanationProvider: "gemini" | "factual_fallback";
  geminiModel?: string;
  cautionNote: string;
  routingProvider: "osrm_public_demo";
}

export interface PinkClusterZone {
  id: string;
  area: string;
  approxRangeLabel: string;
  radiusLabel: string;
  x: number;
  y: number;
  isDemoData: true;
}

export interface TrustedContact {
  id: string;
  name: string;
  relation: string;
  phoneMasked: string;
  isDemoData?: boolean;
}

export interface CopilotMessage {
  id: string;
  role: "user" | "assistant" | "system_error";
  content: string;
  timestamp: string;
  language: AppLanguage;
}

export interface PrivacySettings {
  anonymousHazardReports: boolean;
  localSessionOnly: boolean;
  allowGeolocationLookup: boolean;
}

export type SafeTripStatus = "idle" | "active" | "completed";

export interface SafeTripState {
  status: SafeTripStatus;
  vehicleType: string;
  vehiclePlate: string;
  vehicleNotes: string;
  selectedContactIds: string[];
  checklist: {
    batteryChecked: boolean;
    contactNotified: boolean;
    plateCaptured: boolean;
    havensReviewed: boolean;
  };
  deviationAlertSimulated: boolean;
  liveShareConfirmed: boolean;
}
