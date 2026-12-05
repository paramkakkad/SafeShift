"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  LocateFixed,
  Loader2,
  Mic,
  MicOff,
  Phone,
  Search,
  ShieldPlus,
  Sparkles,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { UI_COPY } from "@/lib/i18n";
import { DEMO_SAFE_HAVENS } from "@/lib/demo-data";
import { getApprovedRouteHazards } from "@/lib/services/reports/lifecycle";
import { MapCanvas } from "@/components/map/MapCanvas";
import { DemoNoticeBanner } from "@/components/ui/DemoNoticeBanner";
import type { SafeHaven } from "@/types";

export function HomeClient() {
  const router = useRouter();
  const {
    language,
    journeyDraft,
    setJourneyDraft,
    hazardReports,
    nowMs,
    privacy,
  } = useAppState();
  const copy = UI_COPY[language];

  const [searchInput, setSearchInput] = useState(
    journeyDraft.destination === "Kothrud Stand, Pune"
      ? ""
      : journeyDraft.destination
  );
  const [locating, setLocating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [showHavensLayer, setShowHavensLayer] = useState(true);
  const [showHazardsLayer, setShowHazardsLayer] = useState(true);
  const [safeHavens, setSafeHavens] = useState<SafeHaven[]>(
    DEMO_SAFE_HAVENS.slice(0, 6)
  );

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

  const activeHazards = getApprovedRouteHazards(hazardReports, nowMs);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = searchInput.trim() || journeyDraft.destination;
    setJourneyDraft((prev) => ({ ...prev, destination: target }));
    router.push("/journey");
  };

  const handleUseCurrentLocation = () => {
    setStatusMessage(null);
    if (!privacy.allowGeolocationLookup) {
      setStatusMessage(
        "Location lookup is disabled in Profile > Location Settings."
      );
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatusMessage(
        "Browser geolocation is unavailable. Your starting area remains Shivajinagar, Pune."
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setJourneyDraft((prev) => ({
          ...prev,
          origin: `Current Location (${pos.coords.latitude.toFixed(4)}° N, ${pos.coords.longitude.toFixed(4)}° E)`,
        }));
        setStatusMessage("Current location updated locally for your journey.");
      },
      () => {
        setLocating(false);
        setStatusMessage(
          "Location permission denied. Enter your starting point on the Journey screen."
        );
      },
      { timeout: 5000 }
    );
  };

  const handleVoiceSearch = () => {
    setStatusMessage(null);
    if (isListening) {
      setIsListening(false);
      return;
    }
    const SpeechRec =
      typeof window !== "undefined"
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>)
              .webkitSpeechRecognition)
        : null;

    if (!SpeechRec) {
      setStatusMessage(
        "Voice search is unavailable in this browser. Type your Pune destination."
      );
      return;
    }

    try {
      const recognition = new (SpeechRec as new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      })();
      recognition.lang =
        language === "hi" ? "hi-IN" : language === "mr" ? "mr-IN" : "en-IN";
      recognition.interimResults = false;
      setIsListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        if (transcript) {
          setSearchInput(transcript);
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
        setStatusMessage(
          "Microphone access denied or voice recognition unavailable."
        );
      };
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
      setStatusMessage("Unable to start voice search.");
    }
  };

  const quickActions = [
    {
      label: copy.quickActions.safeHavens,
      href: "/safe-havens",
      icon: ShieldPlus,
      tint: "bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]",
    },
    {
      label: copy.quickActions.askAi,
      href: "/copilot",
      icon: Sparkles,
      tint: "bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]",
    },
    {
      label: copy.quickActions.reportHazard,
      href: "/report-hazard",
      icon: AlertTriangle,
      tint: "bg-amber-100/80 text-amber-700",
    },
    {
      label: "Emergency 112",
      href: "/emergency",
      icon: Phone,
      tint: "bg-[var(--emergency-soft)] text-[var(--emergency-red)]",
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Journey Search */}
      <section
        aria-labelledby="home-search-heading"
        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1
            id="home-search-heading"
            className="text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl"
          >
            {copy.whereGoing}
          </h1>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-soft-purple)] disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
            <span>
              {locating ? "Locating..." : "Use current location"}
            </span>
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label="Destination search"
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleVoiceSearch}
            aria-label={isListening ? "Stop voice search" : "Voice search"}
            aria-pressed={isListening}
            className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              isListening
                ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {isListening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <button
            type="submit"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <span>Go</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {statusMessage && (
          <p
            role="status"
            className="mt-2.5 text-xs text-[var(--text-secondary)]"
          >
            {statusMessage}
          </p>
        )}
      </section>

      {/* Live Pune OpenStreetMap + Layer Toggles */}
      <section aria-label="Pune interactive OpenStreetMap" className="space-y-2.5">
        <MapCanvas
          safeHavens={safeHavens}
          hazards={activeHazards}
          showRoute={false}
          showHavens={showHavensLayer}
          showHazards={showHazardsLayer}
          heightClassName="h-[310px] sm:h-[400px]"
        />

        {/* Compact Map Marker Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHavensLayer((v) => !v)}
            aria-pressed={showHavensLayer}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
              showHavensLayer
                ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            <span>Safe Havens ({safeHavens.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHazardsLayer((v) => !v)}
            aria-pressed={showHazardsLayer}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
              showHazardsLayer
                ? "border-amber-500/50 bg-amber-50 text-amber-800"
                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            <span>Hazards ({activeHazards.length})</span>
          </button>
        </div>
      </section>

      {/* Four Compact Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="flex min-h-14 items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-xs transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${action.tint}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {action.label}
              </span>
            </Link>
          );
        })}
      </section>

      {/* Calm Notice */}
      <DemoNoticeBanner />
    </div>
  );
}
