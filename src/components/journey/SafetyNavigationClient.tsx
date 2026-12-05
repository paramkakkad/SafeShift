"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  Lightbulb,
  LocateFixed,
  Loader2,
  MapPin,
  Phone,
  ShieldPlus,
  Sparkles,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { DEMO_SAFE_HAVENS, TRAVEL_MODES } from "@/lib/demo-data";
import { getApprovedRouteHazards } from "@/lib/services/reports/lifecycle";
import { UI_COPY } from "@/lib/i18n";
import { MapCanvas } from "@/components/map/MapCanvas";
import { DemoNoticeBanner } from "@/components/ui/DemoNoticeBanner";
import type { LatLng, RealRouteOption, SafeHaven } from "@/types";

interface RoutesApiResponse {
  available: boolean;
  origin?: { label: string; coords: LatLng };
  destination?: { label: string; coords: LatLng };
  routes?: RealRouteOption[];
  spatialProvider?: "postgis" | "demo_fallback";
  error?: string;
}

export function SafetyNavigationClient() {
  const {
    language,
    journeyDraft,
    setJourneyDraft,
    hazardReports,
    nowMs,
    privacy,
  } = useAppState();
  const copy = UI_COPY[language];

  const [routes, setRoutes] = useState<RealRouteOption[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [originPin, setOriginPin] = useState<{
    label: string;
    coords: LatLng;
  } | null>(null);
  const [destinationPin, setDestinationPin] = useState<{
    label: string;
    coords: LatLng;
  } | null>(null);
  const [originGpsCoords, setOriginGpsCoords] = useState<LatLng | null>(null);
  const [spatialProvider, setSpatialProvider] = useState<
    "postgis" | "demo_fallback" | null
  >(null);

  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [routingError, setRoutingError] = useState<string | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(true);
  const [locating, setLocating] = useState(false);

  const [safeHavens, setSafeHavens] = useState<SafeHaven[]>(
    DEMO_SAFE_HAVENS.slice(0, 6)
  );

  const selectedRoute =
    routes.find((r) => r.id === selectedRouteId) ?? routes[0] ?? null;
  const approvedRouteHazards = getApprovedRouteHazards(hazardReports, nowMs);

  // Load Safe Havens from /api/safe-havens (Supabase PostGIS or demo fallback)
  useEffect(() => {
    let active = true;
    fetch("/api/safe-havens")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: SafeHaven[] } | null) => {
        if (active && data?.items && data.items.length > 0) {
          setSafeHavens(data.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const draftOrigin = journeyDraft.origin;
  const draftDestination = journeyDraft.destination;
  const draftMode = journeyDraft.mode;

  const fetchRealRoutes = useCallback(
    async (overrideMode?: typeof draftMode) => {
      const originText = draftOrigin.trim();
      const destinationText = draftDestination.trim();
      if (!originText && !originGpsCoords) {
        setValidationError("Enter a starting point in Pune or use GPS.");
        return;
      }
      if (!destinationText) {
        setValidationError("Enter a destination in Pune.");
        return;
      }

      setValidationError(null);
      setRoutingError(null);
      setIsLoading(true);

      try {
        const res = await fetch("/api/routes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            originText,
            destinationText,
            originCoords: originGpsCoords,
            mode: overrideMode ?? draftMode,
            language,
          }),
        });

        const data = (await res.json()) as RoutesApiResponse;
        if (!res.ok || !data.available || !data.routes?.length) {
          setRoutes([]);
          setSelectedRouteId(null);
          setRoutingError(
            data.error ??
              "Live routing is unavailable right now. SafeShift does not fabricate routes."
          );
          return;
        }

        setRoutes(data.routes);
        setSelectedRouteId(data.routes[0]?.id ?? null);
        setOriginPin(data.origin ?? null);
        setDestinationPin(data.destination ?? null);
        setSpatialProvider(data.spatialProvider ?? null);
        setSheetExpanded(true);
      } catch {
        setRoutes([]);
        setSelectedRouteId(null);
        setRoutingError(
          "Unable to reach /api/routes. Check your network connection and try again."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [draftOrigin, draftDestination, draftMode, originGpsCoords, language]
  );

  // Initial route lookup on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchRealRoutes();
    }, 0);
    return () => clearTimeout(timer);
    // Run once with initial journeyDraft defaults; subsequent updates use Find Routes / mode buttons
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUseLocation = () => {
    if (!privacy.allowGeolocationLookup) {
      setValidationError(
        "Location lookup is turned off in Profile > Privacy & Location."
      );
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setValidationError(
        "Browser geolocation is unavailable. Enter your starting area manually."
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setValidationError(null);
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setOriginGpsCoords(coords);
        setJourneyDraft((prev) => ({
          ...prev,
          origin: `Current Location (${coords.lat.toFixed(4)}° N, ${coords.lng.toFixed(4)}° E)`,
        }));
      },
      () => {
        setLocating(false);
        setValidationError(
          "Location permission denied. Enter your starting point manually."
        );
      },
      { timeout: 6000 }
    );
  };

  const handlePlan = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchRealRoutes();
  };

  return (
    <div className="space-y-4">
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            Safety Navigation
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Live OpenStreetMap + OSRM routing with PostGIS corridor context
          </p>
        </div>
        <Link
          href="/emergency"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--emergency-red)]/35 bg-[var(--emergency-soft)] px-3.5 text-xs font-semibold text-[var(--emergency-red)]"
        >
          <Phone className="h-3.5 w-3.5" />
          <span>Emergency 112</span>
        </Link>
      </div>

      {/* Starting Point & Destination Inputs */}
      <form
        onSubmit={handlePlan}
        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs"
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="nav-origin"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Starting point
              </label>
              <button
                type="button"
                onClick={handleUseLocation}
                disabled={locating}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                {locating ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <LocateFixed className="h-3 w-3" />
                )}
                <span>Current location</span>
              </button>
            </div>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--accent-primary)]" />
              <input
                id="nav-origin"
                type="text"
                value={journeyDraft.origin}
                onChange={(e) => {
                  setOriginGpsCoords(null);
                  setJourneyDraft((prev) => ({
                    ...prev,
                    origin: e.target.value,
                  }));
                }}
                placeholder="Starting point in Pune"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="nav-destination"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Destination
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input
                id="nav-destination"
                type="text"
                value={journeyDraft.destination}
                onChange={(e) =>
                  setJourneyDraft((prev) => ({
                    ...prev,
                    destination: e.target.value,
                  }))
                }
                placeholder="Destination in Pune"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {TRAVEL_MODES.map((m) => {
              const active = journeyDraft.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setJourneyDraft((prev) => ({ ...prev, mode: m.id }));
                    void fetchRealRoutes(m.id);
                  }}
                  aria-pressed={active}
                  className={`min-h-11 rounded-xl border px-3 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)]"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isLoading ? "Routing..." : "Find Routes"}</span>
          </button>
        </div>

        {validationError && (
          <p role="alert" className="mt-2.5 text-xs text-[var(--emergency-red)]">
            {validationError}
          </p>
        )}
      </form>

      {/* Live Leaflet + OpenStreetMap Canvas */}
      <MapCanvas
        safeHavens={safeHavens}
        hazards={approvedRouteHazards}
        realRoutes={routes}
        selectedRouteId={selectedRoute?.id ?? null}
        onSelectRoute={setSelectedRouteId}
        originCoords={originPin?.coords ?? null}
        originLabel={originPin?.label ?? journeyDraft.origin}
        destinationCoords={destinationPin?.coords ?? null}
        destinationLabel={destinationPin?.label ?? journeyDraft.destination}
        heightClassName="h-[300px] sm:h-[380px]"
      />

      {/* Bottom Sheet: Real OSRM Route Options + PostGIS Corridor Context + Gemini Explanation */}
      <section
        aria-label="Route options bottom sheet"
        className="rounded-t-3xl rounded-b-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-sm sm:p-5"
      >
        <button
          type="button"
          onClick={() => setSheetExpanded((v) => !v)}
          aria-expanded={sheetExpanded}
          className="flex w-full flex-col items-center gap-2 text-left"
        >
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-full bg-[var(--border-hairline)]"
          />
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Route Options (Live OSRM{spatialProvider === "postgis" ? " + PostGIS" : ""})
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {copy.noSafetyGuarantee}
              </p>
            </div>
            <span className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--text-secondary)]">
              {sheetExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronUp className="h-4 w-4" />
              )}
            </span>
          </div>
        </button>

        {sheetExpanded && (
          <div className="mt-4 space-y-4">
            {isLoading ? (
              <div className="grid gap-3 md:grid-cols-2">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-32 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                  />
                ))}
              </div>
            ) : routingError ? (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--emergency-red)]/35 bg-[var(--emergency-soft)] p-4 text-xs text-[var(--text-primary)]"
              >
                <p className="font-semibold text-[var(--emergency-red)]">
                  Routing Unavailable
                </p>
                <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                  {routingError}
                </p>
              </div>
            ) : routes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-app)] p-4 text-xs text-[var(--text-secondary)]">
                Enter an origin and destination in Pune and click{" "}
                <strong>Find Routes</strong>.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {routes.map((route) => {
                  const selected = route.id === selectedRoute?.id;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => setSelectedRouteId(route.id)}
                      className={`rounded-2xl border p-4 text-left transition-colors ${
                        selected
                          ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)]/60"
                          : "border-[var(--border-hairline)] bg-[var(--bg-app)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          {route.name}
                        </h3>
                        <span className="shrink-0 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
                          OSRM Live
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                          <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                          ~{route.durationMinutes} min
                        </span>
                        <span>•</span>
                        <span>{route.distanceKm} km</span>
                        <span>•</span>
                        <span>{route.safeHavensCount} Safe Havens (500 m)</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Route Context Details */}
            {selectedRoute && (
              <div className="grid gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {selectedRoute.explanationProvider === "gemini"
                        ? `Gemini Route Context (${selectedRoute.geminiModel ?? "gemini"})`
                        : "Route Corridor Summary (Factual)"}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                    {selectedRoute.geminiExplanation}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                    <span>Lighting Information</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {selectedRoute.lightingNote}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    <span>
                      Corridor Hazard Notices ({selectedRoute.hazardsCount} within 400 m)
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {selectedRoute.hazardsNearRoute.length > 0
                      ? selectedRoute.hazardsNearRoute
                          .slice(0, 2)
                          .map((h) => h.areaLabel)
                          .join(" • ")
                      : `No moderated corridor hazards matched within 400 m (${approvedRouteHazards.length} moderated total in city feed)`}
                  </p>
                  <Link
                    href="/report-hazard"
                    className="inline-flex min-h-9 items-center whitespace-nowrap text-xs font-medium text-[var(--accent-primary)] underline"
                  >
                    Report a hazard
                  </Link>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <ShieldPlus className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>
                      Safe Havens Along Corridor ({selectedRoute.safeHavensCount})
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {selectedRoute.safeHavensAlongRoute.length > 0
                      ? selectedRoute.safeHavensAlongRoute
                          .slice(0, 2)
                          .map((s) => s.name)
                          .join(" • ")
                      : "No seeded Safe Havens within 500 m of this corridor"}
                  </p>
                  <Link
                    href="/safe-havens"
                    className="inline-flex min-h-9 items-center whitespace-nowrap text-xs font-medium text-[var(--accent-primary)] underline"
                  >
                    View Safe Havens
                  </Link>
                </div>

                <div className="flex items-start gap-2 border-t border-[var(--border-hairline)] pt-3 text-[11px] text-[var(--text-secondary)] sm:col-span-2">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{selectedRoute.cautionNote}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <DemoNoticeBanner />
    </div>
  );
}
