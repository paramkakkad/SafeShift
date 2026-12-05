import type { LatLng } from "@/types";

export const APP_CONFIG = {
  name: "SafeShift",
  tagline: "AI-Powered Night-Safety Companion for Women in Pune",
  city: "Pune, Maharashtra",
  hackathonLabel: "Google Gemini Hackathon Build",
} as const;

/**
 * Default geographic center of Pune for future map initialization.
 */
export const PUNE_CENTER: LatLng = {
  lat: 18.5204,
  lng: 73.8567,
};
