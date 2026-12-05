"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  LocateFixed,
  Loader2,
  Share2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { DemoNoticeBanner } from "@/components/ui/DemoNoticeBanner";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

const VEHICLE_TYPES = [
  "Auto-rickshaw",
  "App Cab / Taxi",
  "PMPML Bus",
  "Pune Metro",
  "Two-Wheeler",
];

export default function SafeTripPage() {
  const { safeTrip, setSafeTrip, trustedContacts, journeyDraft, privacy } =
    useAppState();

  const [locationSnapshot, setLocationSnapshot] = useState(
    journeyDraft.origin || "Shivajinagar, Pune (Demo)"
  );
  const [locating, setLocating] = useState(false);
  const [locationMsg, setLocationMsg] = useState<string | null>(null);
  const [shareConfirmOpen, setShareConfirmOpen] = useState(false);

  const checklistItems: {
    key: keyof typeof safeTrip.checklist;
    label: string;
  }[] = [
    { key: "batteryChecked", label: "1. Check phone battery & power saver" },
    { key: "contactNotified", label: "2. Select trusted contact(s) below" },
    { key: "plateCaptured", label: "3. Record vehicle type & number plate" },
    { key: "havensReviewed", label: "4. Review Safe Havens along route" },
  ];

  const completedSteps = Object.values(safeTrip.checklist).filter(Boolean).length;

  const toggleContact = (id: string) => {
    setSafeTrip((prev) => {
      const exists = prev.selectedContactIds.includes(id);
      return {
        ...prev,
        selectedContactIds: exists
          ? prev.selectedContactIds.filter((c) => c !== id)
          : [...prev.selectedContactIds, id],
      };
    });
  };

  const handleRefreshLocation = () => {
    setLocationMsg(null);
    if (!privacy.allowGeolocationLookup) {
      setLocationMsg("Location lookup is disabled in Profile > Location.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationMsg("Geolocation unavailable in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setLocationSnapshot(
          `${pos.coords.latitude.toFixed(4)}° N, ${pos.coords.longitude.toFixed(4)}° E`
        );
        setLocationMsg("Coordinates captured locally.");
      },
      () => {
        setLocating(false);
        setLocationMsg("Location permission denied; using area text.");
      },
      { timeout: 5000 }
    );
  };

  return (
    <div className="space-y-5">
      {/* Header + Journey Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            SafeTrip
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Pre-trip checklist, vehicle capture, and check-in workflow
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
            safeTrip.status === "active"
              ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
              : safeTrip.status === "completed"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>
            Status:{" "}
            {safeTrip.status === "active"
              ? "Active (Local Demo)"
              : safeTrip.status === "completed"
                ? "Arrived Safely (Demo)"
                : "Not Started"}
          </span>
        </span>
      </div>

      <DemoNoticeBanner customMessage="SafeTrip Demo Workflow — Live background GPS tracking and automated SMS/push alerts are not connected yet. Vehicle details remain strictly in your local browser session." />

      {/* Route Deviation Alert Preview (when simulated) */}
      {safeTrip.deviationAlertSimulated && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/50 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="flex-1">
              <p className="font-semibold">
                Simulated Route Deviation Check (Demo)
              </p>
              <p className="mt-1 leading-relaxed">
                This previews how SafeShift prompts you if a trip appears off
                your planned corridor. Real GPS deviation detection is not active
                in demo mode.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSafeTrip((prev) => ({
                      ...prev,
                      deviationAlertSimulated: false,
                    }))
                  }
                  className="inline-flex min-h-11 items-center rounded-xl bg-white px-3.5 font-semibold text-amber-950 shadow-xs"
                >
                  I’m okay — Dismiss
                </button>
                <Link
                  href="/emergency"
                  className="inline-flex min-h-11 items-center rounded-xl bg-[var(--emergency-red)] px-3.5 font-semibold text-white"
                >
                  Open Emergency (112)
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Step-by-Step Pre-Trip Checklist */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Pre-Trip Checklist
            </h2>
            <span className="text-xs font-medium text-[var(--accent-primary)]">
              {completedSteps}/4 ready
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {checklistItems.map((item) => {
              const checked = safeTrip.checklist[item.key];
              return (
                <label
                  key={item.key}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 py-2.5 text-sm"
                >
                  <span className="text-xs font-medium text-[var(--text-primary)] sm:text-sm">
                    {item.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSafeTrip((prev) => ({
                        ...prev,
                        checklist: {
                          ...prev.checklist,
                          [item.key]: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                </label>
              );
            })}
          </div>

          <div className="mt-3">
            <Link
              href="/safe-havens"
              className="text-xs font-medium text-[var(--accent-primary)] underline"
            >
              Review Safe Havens directory →
            </Link>
          </div>
        </section>

        {/* Vehicle & Number-Plate Capture */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-2">
            <Car className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Vehicle &amp; Number Plate (Local)
            </h2>
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <label
                htmlFor="safetrip-vehicle-type"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Vehicle Type
              </label>
              <select
                id="safetrip-vehicle-type"
                value={safeTrip.vehicleType}
                onChange={(e) =>
                  setSafeTrip((prev) => ({
                    ...prev,
                    vehicleType: e.target.value,
                  }))
                }
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {VEHICLE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="safetrip-plate"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Number Plate
              </label>
              <input
                id="safetrip-plate"
                type="text"
                value={safeTrip.vehiclePlate}
                onChange={(e) =>
                  setSafeTrip((prev) => ({
                    ...prev,
                    vehiclePlate: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="e.g., MH-12 AB 0000"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 font-mono text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="safetrip-notes"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Optional Ride Note
              </label>
              <input
                id="safetrip-notes"
                type="text"
                value={safeTrip.vehicleNotes}
                onChange={(e) =>
                  setSafeTrip((prev) => ({
                    ...prev,
                    vehicleNotes: e.target.value,
                  }))
                }
                placeholder="e.g., Boarding near Deccan Metro Gate 2"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Trusted Contact Selection */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Trusted Contacts
              </h2>
            </div>
            <Link
              href="/profile"
              className="text-xs font-medium text-[var(--accent-primary)] underline"
            >
              Manage in Profile
            </Link>
          </div>

          <div className="mt-3 space-y-2">
            {trustedContacts.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No trusted contacts saved. Add one in Profile.
              </p>
            ) : (
              trustedContacts.map((c) => {
                const selected = safeTrip.selectedContactIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors ${
                      selected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)]/60"
                        : "border-[var(--border-hairline)] bg-[var(--bg-app)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {c.name}
                      </div>
                      <div className="truncate text-[11px] text-[var(--text-secondary)]">
                        {c.relation} • {c.phoneMasked}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleContact(c.id)}
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                  </label>
                );
              })
            )}
          </div>
        </section>

        {/* Live Location Sharing & Journey Status Controls */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Live Location &amp; Trip Controls
              </h2>
              <button
                type="button"
                onClick={handleRefreshLocation}
                disabled={locating}
                className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5" />
                )}
                <span>Refresh GPS</span>
              </button>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs">
              <div className="text-[11px] text-[var(--text-secondary)]">
                Trip Snapshot (Local)
              </div>
              <p className="mt-1 font-medium text-[var(--text-primary)]">
                {journeyDraft.origin} → {journeyDraft.destination}
              </p>
              <p className="mt-1 text-[var(--text-secondary)]">
                Location: {locationSnapshot} • Vehicle:{" "}
                {safeTrip.vehicleType}{" "}
                {safeTrip.vehiclePlate ? `(${safeTrip.vehiclePlate})` : ""}
              </p>
            </div>

            {locationMsg && (
              <p className="text-xs text-[var(--text-secondary)]">
                {locationMsg}
              </p>
            )}

            {safeTrip.liveShareConfirmed && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  Demo trip summary confirmed locally (external messaging not
                  connected).
                </span>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {safeTrip.status !== "active" ? (
                <button
                  type="button"
                  onClick={() =>
                    setSafeTrip((prev) => ({ ...prev, status: "active" }))
                  }
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  Start SafeTrip (Demo)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setSafeTrip((prev) => ({
                      ...prev,
                      status: "completed",
                      deviationAlertSimulated: false,
                    }))
                  }
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  Mark Arrived Safely
                </button>
              )}

              <button
                type="button"
                onClick={() => setShareConfirmOpen(true)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share Trip</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setSafeTrip((prev) => ({
                  ...prev,
                  deviationAlertSimulated: !prev.deviationAlertSimulated,
                }))
              }
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              {safeTrip.deviationAlertSimulated
                ? "Hide Simulated Route Deviation Alert"
                : "Preview Route Deviation Alert"}
            </button>
          </div>
        </section>
      </div>

      <ConfirmModal
        open={shareConfirmOpen}
        title="Confirm SafeTrip Share Preview"
        description={`Confirming prepares your SafeTrip summary for ${safeTrip.selectedContactIds.length} selected contact(s). In demo mode, SafeShift does not transmit SMS/push messages automatically.`}
        confirmLabel="Confirm Demo Share"
        onConfirm={() => {
          setShareConfirmOpen(false);
          setSafeTrip((prev) => ({ ...prev, liveShareConfirmed: true }));
        }}
        onCancel={() => setShareConfirmOpen(false)}
      >
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs text-[var(--text-secondary)]">
          Route: {journeyDraft.origin} → {journeyDraft.destination}. Vehicle:{" "}
          {safeTrip.vehicleType}{" "}
          {safeTrip.vehiclePlate || "(plate not entered)"}. Location:{" "}
          {locationSnapshot}.
        </div>
      </ConfirmModal>
    </div>
  );
}
