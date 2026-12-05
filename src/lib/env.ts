/**
 * Centralized environment variable access for SafeShift.
 *
 * Keeps client-safe configuration separate from server-only secrets so API
 * credentials are never bundled into browser JavaScript.
 */

export const publicEnv = {
  googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "",
} as const;

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error(
      "getServerEnv() must only be called on the server to protect secrets."
    );
  }

  return {
    googleMapsServerApiKey: process.env.GOOGLE_MAPS_SERVER_API_KEY ?? "",
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() ?? "",
    geminiModel: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    databaseUrl: process.env.DATABASE_URL ?? "",
  } as const;
}
