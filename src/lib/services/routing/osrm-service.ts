import { GoogleGenAI, Type } from "@google/genai";
import { getServerEnv } from "@/lib/env";
import { getDbPool, isDatabaseConfigured } from "@/lib/db/pool";
import {
  findHazardsNearRoute,
  findSafeHavensAlongRoute,
} from "@/lib/db/spatial-queries";
import { DEMO_SAFE_HAVENS } from "@/data/demo-safe-havens";
import type {
  AppLanguage,
  LatLng,
  RealRouteOption,
  SafeHaven,
  TravelMode,
} from "@/types";

const OSRM_TIMEOUT_MS = 8_000;
const NOMINATIM_TIMEOUT_MS = 5_000;
const GEMINI_ROUTE_TIMEOUT_MS = 20_000;

const KNOWN_PUNE_LOCATIONS: { pattern: RegExp; label: string; coords: LatLng }[] = [
  { pattern: /shivajinagar/i, label: "Shivajinagar, Pune", coords: { lat: 18.5308, lng: 73.8475 } },
  { pattern: /deccan/i, label: "Deccan Gymkhana, Pune", coords: { lat: 18.5158, lng: 73.8419 } },
  { pattern: /fc road|fergusson/i, label: "FC Road, Pune", coords: { lat: 18.5226, lng: 73.8415 } },
  { pattern: /jm road|jangli maharaj/i, label: "JM Road, Pune", coords: { lat: 18.5236, lng: 73.8468 } },
  { pattern: /kothrud/i, label: "Kothrud, Pune", coords: { lat: 18.5074, lng: 73.8077 } },
  { pattern: /viman nagar/i, label: "Viman Nagar, Pune", coords: { lat: 18.5679, lng: 73.9143 } },
  { pattern: /pune station|railway station|sassoon/i, label: "Pune Railway Station", coords: { lat: 18.5289, lng: 73.8744 } },
  { pattern: /swargate/i, label: "Swargate, Pune", coords: { lat: 18.5018, lng: 73.8636 } },
  { pattern: /hinjewadi/i, label: "Hinjewadi, Pune", coords: { lat: 18.5913, lng: 73.7389 } },
  { pattern: /baner/i, label: "Baner, Pune", coords: { lat: 18.559, lng: 73.7868 } },
  { pattern: /koregaon park|\bkp\b/i, label: "Koregaon Park, Pune", coords: { lat: 18.5362, lng: 73.894 } },
  { pattern: /aundh/i, label: "Aundh, Pune", coords: { lat: 18.558, lng: 73.8075 } },
  { pattern: /katraj/i, label: "Katraj, Pune", coords: { lat: 18.4575, lng: 73.8677 } },
  { pattern: /hadapsar/i, label: "Hadapsar, Pune", coords: { lat: 18.5089, lng: 73.926 } },
  { pattern: /camp|mg road/i, label: "MG Road / Camp, Pune", coords: { lat: 18.5149, lng: 73.8797 } },
  { pattern: /karve nagar|nal stop/i, label: "Karve Road / Nal Stop, Pune", coords: { lat: 18.5092, lng: 73.8321 } },
];

function parseEmbeddedCoordinates(text: string): LatLng | null {
  const match = text.match(
    /(-?\d{1,2}\.\d{3,})\s*°?\s*[NS]?[,\s]+(-?\d{1,3}\.\d{3,})\s*°?\s*[EW]?/i
  );
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (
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

export async function resolvePunePlace(
  text?: string,
  explicitCoords?: LatLng | null
): Promise<{ coords: LatLng; label: string } | null> {
  if (
    explicitCoords &&
    Number.isFinite(explicitCoords.lat) &&
    Number.isFinite(explicitCoords.lng) &&
    explicitCoords.lat >= -90 &&
    explicitCoords.lat <= 90 &&
    explicitCoords.lng >= -180 &&
    explicitCoords.lng <= 180
  ) {
    return {
      coords: explicitCoords,
      label: text?.trim() || `${explicitCoords.lat.toFixed(4)}, ${explicitCoords.lng.toFixed(4)}`,
    };
  }

  const clean = text?.trim() ?? "";
  if (!clean) return null;

  const embedded = parseEmbeddedCoordinates(clean);
  if (embedded) {
    return { coords: embedded, label: clean };
  }

  const known = KNOWN_PUNE_LOCATIONS.find((entry) => entry.pattern.test(clean));
  if (known) {
    return { coords: known.coords, label: clean };
  }

  // Fallback to Nominatim OpenStreetMap search bounded to Pune metropolitan region
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), NOMINATIM_TIMEOUT_MS);
  try {
    const query = /pune/i.test(clean) ? clean : `${clean}, Pune, Maharashtra, India`;
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", query);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "1");
    url.searchParams.set("countrycodes", "in");
    url.searchParams.set("viewbox", "73.70,18.68,74.02,18.40");
    url.searchParams.set("bounded", "1");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "SafeShift-Pune-Hackathon-MVP/1.0",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
    }>;
    const first = data[0];
    if (!first?.lat || !first?.lon) return null;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return {
      coords: { lat, lng },
      label: clean,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function downsampleWaypoints(coords: LatLng[], maxPoints = 35): LatLng[] {
  if (coords.length <= maxPoints) return coords;
  const result: LatLng[] = [coords[0]];
  const step = (coords.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i += 1) {
    result.push(coords[Math.round(i * step)]);
  }
  result.push(coords[coords.length - 1]);
  return result;
}

function approxMinDistanceMeters(point: LatLng, route: LatLng[]): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let best = Number.POSITIVE_INFINITY;
  for (const pt of route) {
    const dLat = toRad(pt.lat - point.lat);
    const dLng = toRad(pt.lng - point.lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(point.lat)) *
        Math.cos(toRad(pt.lat)) *
        Math.sin(dLng / 2) ** 2;
    const d = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (d < best) best = d;
  }
  return best;
}

async function generateGeminiRouteExplanations(args: {
  routes: RealRouteOption[];
  originLabel: string;
  destinationLabel: string;
  mode: TravelMode;
  language: AppLanguage;
}): Promise<{
  explanations: Record<string, string>;
  provider: "gemini" | "factual_fallback";
  model?: string;
}> {
  const { geminiApiKey, geminiModel } = getServerEnv();
  if (!geminiApiKey || args.routes.length === 0) {
    return { explanations: {}, provider: "factual_fallback" };
  }

  const ai = new GoogleGenAI({ apiKey: geminiApiKey });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_ROUTE_TIMEOUT_MS);

  try {
    const langName =
      args.language === "hi"
        ? "Hindi (Devanagari)"
        : args.language === "mr"
          ? "Marathi (Devanagari)"
          : "English";

    const routeSummaries = args.routes.map((r) => ({
      id: r.id,
      name: r.name,
      distanceKm: r.distanceKm,
      durationMinutes: r.durationMinutes,
      safeHavensAlongCorridor: r.safeHavensAlongRoute.slice(0, 4).map((h) => ({
        name: h.name,
        category: h.category,
        isDemo: h.isDemoData,
      })),
      hazardsNearCorridorCount: r.hazardsCount,
      hazardAreas: r.hazardsNearRoute.slice(0, 3).map((hz) => ({
        category: hz.category,
        area: hz.areaLabel,
        isDemo: hz.isDemo,
      })),
    }));

    const response = await ai.models.generateContent({
      model: geminiModel,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: JSON.stringify({
                origin: args.originLabel,
                destination: args.destinationLabel,
                travelMode: args.mode,
                routes: routeSummaries,
              }),
            },
          ],
        },
      ],
      config: {
        systemInstruction: [
          `You are SafeShift, a calm night-safety companion for women in Pune. Respond in ${langName}.`,
          "For each route id, write a concise 1–2 sentence context summary using ONLY the supplied OSRM distance/duration and PostGIS corridor counts.",
          "RULES:",
          "- Explicitly state that Safe Havens and hazard notices shown are seeded demo/moderated records where applicable.",
          "- NEVER claim a route is guaranteed safe or invent street lighting/crime statistics.",
        ].join("\n"),
        temperature: 0.2,
        maxOutputTokens: 800,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summaries: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ["id", "explanation"],
              },
            },
          },
          required: ["summaries"],
        },
        abortSignal: controller.signal,
      },
    });

    const raw = response.text?.trim();
    if (!raw) return { explanations: {}, provider: "factual_fallback" };

    const parsed = JSON.parse(raw) as {
      summaries?: Array<{ id?: string; explanation?: string }>;
    };
    const explanations: Record<string, string> = {};
    for (const item of parsed.summaries ?? []) {
      if (typeof item.id === "string" && typeof item.explanation === "string") {
        explanations[item.id] = item.explanation.trim().slice(0, 320);
      }
    }

    return {
      explanations,
      provider: Object.keys(explanations).length > 0 ? "gemini" : "factual_fallback",
      model: geminiModel,
    };
  } catch {
    return { explanations: {}, provider: "factual_fallback" };
  } finally {
    clearTimeout(timeout);
  }
}

export async function planOsrmSafetyRoutes(input: {
  originText?: string;
  destinationText?: string;
  originCoords?: LatLng | null;
  destinationCoords?: LatLng | null;
  mode: TravelMode;
  language: AppLanguage;
}): Promise<
  | {
      ok: true;
      origin: { label: string; coords: LatLng };
      destination: { label: string; coords: LatLng };
      routes: RealRouteOption[];
      spatialProvider: "postgis" | "demo_fallback";
    }
  | { ok: false; status: number; error: string }
> {
  const resolvedOrigin = await resolvePunePlace(
    input.originText,
    input.originCoords
  );
  if (!resolvedOrigin) {
    return {
      ok: false,
      status: 400,
      error:
        "Could not locate starting point in Pune. Try a Pune landmark (e.g., Shivajinagar, Deccan, Kothrud) or use GPS.",
    };
  }

  const resolvedDestination = await resolvePunePlace(
    input.destinationText,
    input.destinationCoords
  );
  if (!resolvedDestination) {
    return {
      ok: false,
      status: 400,
      error:
        "Could not locate destination in Pune. Try a Pune landmark (e.g., Kothrud, Viman Nagar, Pune Station, FC Road).",
    };
  }

  const osrmProfile =
    input.mode === "walking" || input.mode === "metro_walk"
      ? "foot"
      : "driving";

  const osrmUrl = `https://router.project-osrm.org/route/v1/${osrmProfile}/${resolvedOrigin.coords.lng},${resolvedOrigin.coords.lat};${resolvedDestination.coords.lng},${resolvedDestination.coords.lat}?alternatives=true&overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);

  let osrmData: {
    code?: string;
    routes?: Array<{
      distance?: number;
      duration?: number;
      geometry?: { coordinates?: [number, number][] };
    }>;
  };

  try {
    const res = await fetch(osrmUrl, {
      headers: {
        "User-Agent": "SafeShift-Pune-Hackathon-MVP/1.0",
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        error: `Live OSRM routing returned HTTP ${res.status}. Routes cannot be generated right now.`,
      };
    }

    osrmData = (await res.json()) as typeof osrmData;
  } catch {
    return {
      ok: false,
      status: 502,
      error:
        "Live OSRM routing provider timed out or is unreachable. SafeShift does not fabricate routes when routing is offline.",
    };
  } finally {
    clearTimeout(timeout);
  }

  if (osrmData.code !== "Ok" || !osrmData.routes || osrmData.routes.length === 0) {
    return {
      ok: false,
      status: 404,
      error: "No drivable/walkable OSRM route found between these two locations.",
    };
  }

  const pool = isDatabaseConfigured() ? getDbPool() : null;
  let spatialProvider: "postgis" | "demo_fallback" = pool
    ? "postgis"
    : "demo_fallback";

  const builtRoutes: RealRouteOption[] = [];

  for (let i = 0; i < Math.min(osrmData.routes.length, 3); i += 1) {
    const r = osrmData.routes[i];
    const rawCoords = r.geometry?.coordinates ?? [];
    if (rawCoords.length < 2) continue;

    const geometry: LatLng[] = rawCoords.map(([lng, lat]) => ({ lat, lng }));
    const sampled = downsampleWaypoints(geometry, 35);
    const distanceMeters = Math.round(r.distance ?? 0);
    const durationSeconds = Math.round(r.duration ?? 0);

    let safeHavensAlongRoute: SafeHaven[] = [];
    let hazardsNearRoute: RealRouteOption["hazardsNearRoute"] = [];

    if (pool) {
      try {
        safeHavensAlongRoute = await findSafeHavensAlongRoute(pool, {
          routeWaypoints: sampled,
          bufferMeters: 500,
          limit: 15,
        });

        const rawHazards = await findHazardsNearRoute(pool, {
          routeWaypoints: sampled,
          bufferMeters: 400,
          limit: 15,
        });

        // Keep strictly moderated/approved items on route comparisons
        hazardsNearRoute = rawHazards
          .filter(
            (h) =>
              h.status === "verified" &&
              (h.verification_status === "verified" || h.is_demo)
          )
          .map((h) => ({
            id: h.id,
            category: h.category,
            areaLabel: h.area_label,
            verificationStatus: h.verification_status,
            isDemo: h.is_demo,
            distanceMeters:
              typeof h.distance_meters === "number"
                ? Math.round(h.distance_meters)
                : null,
          }));
      } catch {
        spatialProvider = "demo_fallback";
      }
    }

    if (spatialProvider === "demo_fallback" && safeHavensAlongRoute.length === 0) {
      safeHavensAlongRoute = DEMO_SAFE_HAVENS.filter((h) => {
        if (typeof h.latitude !== "number" || typeof h.longitude !== "number") {
          return false;
        }
        return (
          approxMinDistanceMeters(
            { lat: h.latitude, lng: h.longitude },
            sampled
          ) <= 500
        );
      });
    }

    const distanceKm = Number((distanceMeters / 1000).toFixed(1));
    const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));

    builtRoutes.push({
      id: `osrm-route-${i + 1}`,
      name: i === 0 ? "OSRM Primary Route" : `OSRM Alternative ${i}`,
      mode: input.mode,
      durationMinutes,
      distanceKm,
      distanceMeters,
      durationSeconds,
      geometry,
      safeHavensCount: safeHavensAlongRoute.length,
      safeHavensAlongRoute,
      hazardsCount: hazardsNearRoute.length,
      hazardsNearRoute,
      lightingNote:
        "Street lighting coverage data is not available from OpenStreetMap/OSRM; verify main road visibility locally.",
      geminiExplanation: `OSRM route (${distanceKm} km, ~${durationMinutes} min). PostGIS corridor check found ${safeHavensAlongRoute.length} seeded Safe Haven(s) within 500 m and ${hazardsNearRoute.length} moderated hazard notice(s) within 400 m.`,
      explanationProvider: "factual_fallback",
      cautionNote:
        "OSRM public demo router (subject to fair-use limits). No route is guaranteed safe; always verify road conditions locally.",
      routingProvider: "osrm_public_demo",
    });
  }

  const aiSummaries = await generateGeminiRouteExplanations({
    routes: builtRoutes,
    originLabel: resolvedOrigin.label,
    destinationLabel: resolvedDestination.label,
    mode: input.mode,
    language: input.language,
  });

  for (const route of builtRoutes) {
    const customSummary = aiSummaries.explanations[route.id];
    if (customSummary) {
      route.geminiExplanation = customSummary;
      route.explanationProvider = aiSummaries.provider;
      route.geminiModel = aiSummaries.model;
    }
  }

  return {
    ok: true,
    origin: resolvedOrigin,
    destination: resolvedDestination,
    routes: builtRoutes,
    spatialProvider,
  };
}
