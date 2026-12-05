"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bath,
  Bookmark,
  BookmarkCheck,
  Clock,
  Cross,
  Home,
  Hospital,
  Info,
  List,
  LocateFixed,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Utensils,
  X,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import {
  SAFE_HAVEN_CATEGORIES,
  SAFE_HAVEN_VERIFICATION_LABELS,
} from "@/data/demo-safe-havens";
import {
  addSafeHavenReport,
  formatCachedTimestamp,
  removeSavedSafeHaven,
  saveSafeHavenOffline,
  useSafeHavenReports,
  useSavedSafeHavens,
  type NewSafeHavenReportInput,
} from "@/lib/storage/safe-havens-storage";
import { MapCanvas } from "@/components/map/MapCanvas";
import { DemoNoticeBanner } from "@/components/ui/DemoNoticeBanner";
import { SafeHavenDetailModal } from "@/components/safe-havens/SafeHavenDetailModal";
import { SafeHavenContributionModal } from "@/components/safe-havens/SafeHavenContributionModal";
import type { SafeHavenFacilityFilter } from "@/lib/services/safe-havens";
import type {
  SafeHaven,
  SafeHavenCategory,
  SafeHavenCommunityReport,
} from "@/types";

const CATEGORY_ICON_MAP: Record<
  SafeHaven["category"],
  React.ComponentType<{ className?: string }>
> = {
  pharmacy_24_7: Cross,
  womens_hostel: Home,
  hospital: Hospital,
  police: Shield,
  metro: TrainFront,
  eatery: Utensils,
  womens_washroom: Bath,
  menstrual_hygiene: Sparkles,
};

const FACILITY_FILTERS: { id: SafeHavenFacilityFilter; label: string }[] = [
  { id: "all", label: "All facilities" },
  { id: "sanitary_pads", label: "Sanitary pads / hygiene" },
  { id: "womens_washroom", label: "Women's washroom" },
  { id: "women_facilities", label: "Women-specific facilities" },
  { id: "accessibility", label: "Accessibility info" },
];

export function SafeHavensClient() {
  const { setJourneyDraft, privacy } = useAppState();

  const [selectedCategory, setSelectedCategory] =
    useState<SafeHavenCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [facilityFilter, setFacilityFilter] =
    useState<SafeHavenFacilityFilter>("all");
  const [openNowVerified, setOpenNowVerified] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "map" | "saved">("list");

  const [places, setPlaces] = useState<SafeHaven[]>([]);
  const [activeProvider, setActiveProvider] = useState<
    "demo" | "google_places" | "postgis"
  >("demo");
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [spatialCoords, setSpatialCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const savedRecords = useSavedSafeHavens();
  const communityReports = useSafeHavenReports();

  const [detailPlace, setDetailPlace] = useState<SafeHaven | null>(null);
  const [serverContributions, setServerContributions] = useState<
    SafeHavenCommunityReport[]
  >([]);
  const [contributePlace, setContributePlace] = useState<SafeHaven | null>(
    null
  );
  const [directionsNotice, setDirectionsNotice] = useState<SafeHaven | null>(
    null
  );
  const [contributionToast, setContributionToast] = useState<string | null>(
    null
  );

  const fetchSafeHavens = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const qs = new URLSearchParams();
      if (selectedCategory !== "all") qs.set("category", selectedCategory);
      if (searchQuery.trim()) qs.set("search", searchQuery.trim());
      if (facilityFilter !== "all") qs.set("facility", facilityFilter);
      if (openNowVerified) qs.set("openNowVerified", "true");
      if (spatialCoords) {
        qs.set("lat", String(spatialCoords.lat));
        qs.set("lng", String(spatialCoords.lng));
        qs.set("radius", "5000");
      }

      const res = await fetch(`/api/safe-havens?${qs.toString()}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        items: SafeHaven[];
        provider?: "demo" | "google_places" | "postgis";
      };
      setPlaces(data.items ?? []);
      if (data.provider) {
        setActiveProvider(data.provider);
      }
    } catch {
      setFetchError(
        "Unable to load Safe Havens from /api/safe-havens. You can still view your Saved (Offline) Safe Havens."
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    selectedCategory,
    searchQuery,
    facilityFilter,
    openNowVerified,
    spatialCoords,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSafeHavens();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchSafeHavens]);

  const handleToggleNearMe = () => {
    setLocationNotice(null);
    if (spatialCoords) {
      setSpatialCoords(null);
      setLocationNotice("Cleared 5 km location filter.");
      return;
    }
    if (!privacy.allowGeolocationLookup) {
      setLocationNotice(
        "Location lookup is disabled in Profile > Privacy & Location."
      );
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationNotice("Browser geolocation is unavailable on this device.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setSpatialCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationNotice(
          "Sorted & filtered within 5 km of your device coordinates (Pune demo dataset)."
        );
      },
      () => {
        setLocating(false);
        setLocationNotice(
          "Location permission denied. Showing all Pune entries."
        );
      },
      { timeout: 6000 }
    );
  };

  const getSavedRecord = (id: string) =>
    savedRecords.find((r) => r.safeHaven.id === id) ?? null;

  const handleToggleSave = (place: SafeHaven) => {
    const existing = getSavedRecord(place.id);
    if (existing) {
      removeSavedSafeHaven(place.id);
    } else {
      saveSafeHavenOffline(place);
    }
  };

  const handleDirections = (place: SafeHaven) => {
    setJourneyDraft((prev) => ({
      ...prev,
      destination: `${place.name}, ${place.area}, Pune`,
    }));
    setDirectionsNotice(place);
    setDetailPlace(null);
  };

  useEffect(() => {
    if (!detailPlace) return;
    let active = true;
    fetch(
      `/api/safe-havens/contributions?safeHavenId=${encodeURIComponent(detailPlace.id)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            contributions?: Array<{
              id: string;
              safeHavenId: string;
              sanitaryPadAvailability: SafeHaven["sanitaryPadAvailability"];
              womensWashroomAvailable: SafeHaven["sanitaryPadAvailability"];
              cleanlinessObservation: string | null;
              openingHoursObserved: string | null;
              accessRestrictionsObserved: string | null;
              createdAt: string;
            }>;
          } | null
        ) => {
          if (!active || !data?.contributions) return;
          setServerContributions(
            data.contributions.map((c) => ({
              id: c.id,
              safeHavenId: c.safeHavenId,
              safeHavenName: detailPlace.name,
              sanitaryPadAvailability: c.sanitaryPadAvailability,
              womensWashroomAvailable: c.womensWashroomAvailable,
              cleanlinessObservation: c.cleanlinessObservation ?? "",
              openingHoursObserved: c.openingHoursObserved ?? "",
              accessRestrictionsObserved: c.accessRestrictionsObserved ?? "",
              submittedAt: c.createdAt,
              verificationStatus: "community_reported" as const,
              storageScope: "postgres_postgis" as const,
            }))
          );
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [detailPlace]);

  const handleReportSubmit = async (input: NewSafeHavenReportInput) => {
    try {
      const res = await fetch("/api/safe-havens/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as {
        persisted?: boolean;
        requiresAuthForServerPersist?: boolean;
        error?: string;
      };

      if (res.status === 201 && data.persisted) {
        setContributionToast(
          `Submitted facility observation for ${input.safeHavenName} to PostgreSQL as unverified (pending moderation). Verified venue facts remain unchanged.`
        );
        return;
      }

      if (res.status === 401 || data.requiresAuthForServerPersist) {
        addSafeHavenReport(input);
        setContributionToast(
          `Saved unverified local draft for ${input.safeHavenName} in browser storage (PostgreSQL submission requires user sign-in). Verified venue facts remain unchanged.`
        );
        return;
      }

      if (!res.ok) {
        setContributionToast(
          data.error ?? "Unable to save facility observation."
        );
        return;
      }

      addSafeHavenReport(input);
      setContributionToast(
        `Saved unverified local draft for ${input.safeHavenName} in browser storage.`
      );
    } catch {
      addSafeHavenReport(input);
      setContributionToast(
        `Offline fallback: saved unverified local draft for ${input.safeHavenName} in browser storage.`
      );
    }
  };

  const resetAllFilters = () => {
    setSelectedCategory("all");
    setFacilityFilter("all");
    setOpenNowVerified(false);
    setSearchQuery("");
    setSpatialCoords(null);
    setLocationNotice(null);
  };

  const activeItems =
    viewMode === "saved" ? savedRecords.map((r) => r.safeHaven) : places;

  return (
    <div className="space-y-4">
      {/* Top Header + Emergency Shortcut + View Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            Safe Havens
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Women-specific support landmarks in Pune (
            {activeProvider === "postgis"
              ? "PostgreSQL / PostGIS"
              : "demo provider"}
            )
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/emergency"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--emergency-red)]/35 bg-[var(--emergency-soft)] px-3 text-xs font-semibold text-[var(--emergency-red)]"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Emergency 112</span>
          </Link>

          <div
            role="group"
            aria-label="Safe Havens view mode"
            className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                viewMode === "list"
                  ? "bg-[var(--accent-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              aria-pressed={viewMode === "map"}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                viewMode === "map"
                  ? "bg-[var(--accent-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("saved")}
              aria-pressed={viewMode === "saved"}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                viewMode === "saved"
                  ? "bg-[var(--accent-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Saved ({savedRecords.length})</span>
            </button>
          </div>
        </div>
      </div>

      <DemoNoticeBanner
        customMessage={
          activeProvider === "postgis"
            ? "Pune Demo Dataset — Served from PostgreSQL / PostGIS. Demo entries remain labeled; Google Places live verification is not connected yet."
            : "Pune Demo Dataset — Served via GET /api/safe-havens provider abstraction. Google Places and PostGIS are not connected yet; unverified fields remain marked unknown."
        }
      />

      {/* Directions Banner */}
      {directionsNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft-purple)] px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <span>
            Destination set to <strong>{directionsNotice.name}</strong>.
          </span>
          <div className="flex items-center gap-2">
            <Link
              href="/journey"
              className="inline-flex min-h-10 items-center rounded-xl bg-[var(--accent-primary)] px-3 font-semibold text-white"
            >
              Open Journey
            </Link>
            <button
              type="button"
              onClick={() => setDirectionsNotice(null)}
              aria-label="Dismiss directions banner"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-[var(--text-secondary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Community Contribution Toast */}
      {contributionToast && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--accent-soft-pink)] px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <span>{contributionToast}</span>
          <button
            type="button"
            onClick={() => setContributionToast(null)}
            aria-label="Dismiss contribution notice"
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Filters (shown for List & Map views) */}
      {viewMode !== "saved" && (
        <section
          aria-label="Safe Havens search and filters"
          className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by place name, category, or Pune area..."
                aria-label="Search safe havens"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setOpenNowVerified((v) => !v)}
              aria-pressed={openNowVerified}
              className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors ${
                openNowVerified
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Open now (verified)</span>
            </button>

            <button
              type="button"
              onClick={handleToggleNearMe}
              disabled={locating}
              aria-pressed={Boolean(spatialCoords)}
              className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors ${
                spatialCoords
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {locating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              <span>{spatialCoords ? "Within 5 km" : "Near me (5 km)"}</span>
            </button>
          </div>

          {locationNotice && (
            <p className="text-xs text-[var(--text-secondary)]">
              {locationNotice}
            </p>
          )}

          {/* 8 Category Filters */}
          <div
            role="tablist"
            aria-label="Safe Haven categories"
            className="flex flex-wrap gap-1.5"
          >
            {SAFE_HAVEN_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-11 rounded-xl border px-3 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Women's Facility Filters */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-3">
            <span className="mr-1 text-[11px] font-medium text-[var(--text-secondary)]">
              Women&apos;s facilities:
            </span>
            {FACILITY_FILTERS.map((fac) => {
              const active = facilityFilter === fac.id;
              return (
                <button
                  key={fac.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFacilityFilter(fac.id)}
                  className={`min-h-10 rounded-xl border px-3 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft-pink)] text-[var(--accent-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {fac.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Offline Saved Banner */}
      {viewMode === "saved" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          <span>
            <strong className="text-[var(--text-primary)]">
              Saved on this device:
            </strong>{" "}
            Cached Safe Havens remain accessible offline, but saved snapshots
            may be outdated and never represent real-time availability.
          </span>
        </div>
      )}

      {/* Map View */}
      {viewMode === "map" && (
        <MapCanvas
          safeHavens={places}
          showRoute={false}
          showHazards={false}
          heightClassName="h-[340px] sm:h-[420px]"
        />
      )}

      {/* Loading / Error / Empty / Cards */}
      {viewMode !== "saved" && isLoading ? (
        <div
          aria-label="Loading Safe Havens"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            />
          ))}
        </div>
      ) : viewMode !== "saved" && fetchError ? (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--emergency-red)]/35 bg-[var(--emergency-soft)] p-6 text-center"
        >
          <AlertCircle className="mx-auto h-6 w-6 text-[var(--emergency-red)]" />
          <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
            {fetchError}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => void fetchSafeHavens()}
              className="inline-flex min-h-11 items-center rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => setViewMode("saved")}
              className="inline-flex min-h-11 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)]"
            >
              Open Saved ({savedRecords.length})
            </button>
          </div>
        </div>
      ) : activeItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {viewMode === "saved"
              ? "No Safe Havens saved offline yet"
              : openNowVerified
                ? "No verified open-now Safe Havens in demo mode"
                : "No matching Safe Havens found"}
          </p>
          <p className="mt-1.5 mx-auto max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
            {viewMode === "saved"
              ? "Tap Save on any Safe Haven card or detail view to cache its address and details on this device."
              : openNowVerified
                ? "Live opening hours from Google Places are not connected yet, and SafeShift never fabricates verified open status."
                : "Try clearing your search query or switching category and facility filters."}
          </p>
          {viewMode === "saved" ? (
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white"
            >
              Browse Safe Havens
            </button>
          ) : (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activeItems.map((place) => {
            const Icon = CATEGORY_ICON_MAP[place.category];
            const savedRecord = getSavedRecord(place.id);
            const localReportsCount = communityReports.filter(
              (r) => r.safeHavenId === place.id
            ).length;

            return (
              <article
                key={place.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-soft-purple)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)]">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {
                          SAFE_HAVEN_CATEGORIES.find(
                            (c) => c.id === place.category
                          )?.label
                        }
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => handleToggleSave(place)}
                      aria-label={
                        savedRecord
                          ? `Remove ${place.name} from saved`
                          : `Save ${place.name} offline`
                      }
                      className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border transition-colors ${
                        savedRecord
                          ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {savedRecord ? (
                        <BookmarkCheck className="h-4 w-4" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <h2 className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                    {place.name}
                  </h2>

                  <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{place.address}</span>
                  </p>

                  {typeof place.distanceMeters === "number" && (
                    <p className="mt-1 text-[11px] font-medium text-[var(--accent-primary)]">
                      ~{(place.distanceMeters / 1000).toFixed(1)} km from your
                      GPS (demo coordinates)
                    </p>
                  )}

                  {/* Metadata Box */}
                  <div className="mt-3 space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-2.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">
                        Verification:
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                        <ShieldCheck className="h-3 w-3 text-[var(--accent-primary)]" />
                        {
                          SAFE_HAVEN_VERIFICATION_LABELS[
                            place.verificationStatus
                          ]
                        }
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">
                        Sanitary pads:
                      </span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {place.sanitaryPadAvailability}
                      </span>
                    </div>
                    <div className="text-[var(--text-secondary)]">
                      {place.dataSource}
                    </div>
                    {savedRecord && (
                      <div className="font-medium text-[var(--accent-primary)]">
                        Saved offline: {formatCachedTimestamp(savedRecord.savedAt)}
                      </div>
                    )}
                    {localReportsCount > 0 && (
                      <div className="font-medium text-[var(--accent-primary)]">
                        +{localReportsCount} local unverified community note
                        {localReportsCount === 1 ? "" : "s"}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <button
                    type="button"
                    onClick={() => setDetailPlace(place)}
                    className="inline-flex min-h-11 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    Details
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDirections(place)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Directions</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <SafeHavenDetailModal
        place={detailPlace}
        savedAt={
          detailPlace ? (getSavedRecord(detailPlace.id)?.savedAt ?? null) : null
        }
        communityReports={
          detailPlace
            ? [
                ...communityReports.filter(
                  (r) => r.safeHavenId === detailPlace.id
                ),
                ...serverContributions.filter(
                  (r) => r.safeHavenId === detailPlace.id
                ),
              ]
            : []
        }
        onClose={() => setDetailPlace(null)}
        onToggleSave={handleToggleSave}
        onDirections={handleDirections}
        onOpenContribute={(place) => {
          setDetailPlace(null);
          setContributePlace(place);
        }}
      />

      {/* Community Contribution Modal */}
      <SafeHavenContributionModal
        place={contributePlace}
        onClose={() => setContributePlace(null)}
        onSubmitReport={handleReportSubmit}
      />
    </div>
  );
}
