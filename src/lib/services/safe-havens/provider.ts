import type { SafeHaven, SafeHavenCategory } from "@/types";

export type SafeHavenFacilityFilter =
  | "all"
  | "sanitary_pads"
  | "womens_washroom"
  | "women_facilities"
  | "accessibility";

export interface SafeHavenQueryParams {
  category?: SafeHavenCategory | string;
  search?: string;
  openNowVerified?: boolean;
  facility?: SafeHavenFacilityFilter | string;
  lat?: number | null;
  lng?: number | null;
  radiusMeters?: number | null;
}

export interface SafeHavenSpatialFilterInfo {
  lat: number | null;
  lng: number | null;
  radiusMeters: number | null;
  applied: boolean;
}

export interface SafeHavenQueryResult {
  items: SafeHaven[];
  total: number;
  provider: "demo" | "google_places" | "postgis";
  spatialFilter: SafeHavenSpatialFilterInfo;
  disclaimer: string;
}

/**
 * Provider abstraction allowing SafeShift to swap the Pune demo dataset
 * with Google Places API and PostgreSQL/PostGIS queries without rewriting UI
 * or API route consumers.
 */
export interface SafeHavenProvider {
  querySafeHavens(params: SafeHavenQueryParams): Promise<SafeHavenQueryResult>;
}
