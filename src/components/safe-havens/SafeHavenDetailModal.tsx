"use client";

import React from "react";
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Phone,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  SAFE_HAVEN_CATEGORIES,
  SAFE_HAVEN_VERIFICATION_LABELS,
} from "@/data/demo-safe-havens";
import { formatCachedTimestamp } from "@/lib/storage/safe-havens-storage";
import type { SafeHaven, SafeHavenCommunityReport } from "@/types";

interface SafeHavenDetailModalProps {
  place: SafeHaven | null;
  savedAt: string | null;
  communityReports: SafeHavenCommunityReport[];
  onClose: () => void;
  onToggleSave: (place: SafeHaven) => void;
  onDirections: (place: SafeHaven) => void;
  onOpenContribute: (place: SafeHaven) => void;
}

export function SafeHavenDetailModal({
  place,
  savedAt,
  communityReports,
  onClose,
  onToggleSave,
  onDirections,
  onOpenContribute,
}: SafeHavenDetailModalProps) {
  if (!place) return null;

  const categoryLabel =
    SAFE_HAVEN_CATEGORIES.find((c) => c.id === place.category)?.label ??
    place.category;

  const padLabel =
    place.sanitaryPadAvailability === "available"
      ? "Available"
      : place.sanitaryPadAvailability === "unavailable"
        ? "Not available"
        : "Unknown";

  const openingStatusLabel =
    place.openingStatus === "open"
      ? "Open"
      : place.openingStatus === "closed"
        ? "Closed"
        : "Unknown";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="safehaven-detail-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xl sm:rounded-2xl sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-[var(--accent-soft-purple)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)]">
                {categoryLabel}
              </span>
              <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]">
                {SAFE_HAVEN_VERIFICATION_LABELS[place.verificationStatus]}
              </span>
            </div>
            <h2
              id="safehaven-detail-title"
              className="mt-2 text-lg font-semibold text-[var(--text-primary)]"
            >
              {place.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close place details"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Non-guarantee safety note */}
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          <span>
            SafeShift never guarantees that any location is safe. Verify current
            conditions on-site and dial <strong>112</strong> in an emergency.
          </span>
        </div>

        {/* Cached offline notice if saved */}
        {savedAt && (
          <div className="mt-3 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft-purple)] px-3 py-2 text-xs text-[var(--text-primary)]">
            <strong>Saved offline on device:</strong>{" "}
            {formatCachedTimestamp(savedAt)}. Cached information does not
            reflect real-time availability.
          </div>
        )}

        {/* Structured Details */}
        <dl className="mt-4 space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-4 text-xs">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <div>
              <dt className="font-medium text-[var(--text-secondary)]">
                Address &amp; Coordinates
              </dt>
              <dd className="mt-0.5 text-[var(--text-primary)]">
                {place.address}
              </dd>
              <dd className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                {place.latitude !== null && place.longitude !== null
                  ? `${place.latitude.toFixed(4)}° N, ${place.longitude.toFixed(4)}° E`
                  : "Coordinates unknown"}
              </dd>
            </div>
          </div>

          <div className="grid gap-3 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
              <div>
                <dt className="font-medium text-[var(--text-secondary)]">
                  Opening Hours &amp; Status
                </dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">
                  {place.openingHours ?? "Unknown — verify locally"} (Status:{" "}
                  {openingStatusLabel})
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
              <div>
                <dt className="font-medium text-[var(--text-secondary)]">
                  Contact Number
                </dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">
                  {place.contactNumber ?? "Not available (unknown)"}
                </dd>
              </div>
            </div>
          </div>

          <div className="grid gap-3 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-2">
            <div>
              <dt className="font-medium text-[var(--text-secondary)]">
                Sanitary Pad Availability
              </dt>
              <dd className="mt-0.5 text-[var(--text-primary)]">{padLabel}</dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--text-secondary)]">
                Washroom Cleanliness
              </dt>
              <dd className="mt-0.5 text-[var(--text-primary)]">
                {place.washroomCleanliness ?? "Unknown (not rated)"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--text-secondary)]">
                Accessibility Information
              </dt>
              <dd className="mt-0.5 text-[var(--text-primary)]">
                {place.accessibilityInfo ?? "Unknown"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--text-secondary)]">
                Entry Restrictions
              </dt>
              <dd className="mt-0.5 text-[var(--text-primary)]">
                {place.entryRestrictions ?? "Unknown"}
              </dd>
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-3">
            <dt className="font-medium text-[var(--text-secondary)]">
              Women-Specific Facilities
            </dt>
            <dd className="mt-1 text-[var(--text-primary)]">
              {place.womenSpecificFacilities.length > 0
                ? place.womenSpecificFacilities.join(" • ")
                : "None verified / unknown"}
            </dd>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-3">
            <dt className="flex items-center gap-1 font-medium text-[var(--text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>Source &amp; Verification</span>
            </dt>
            <dd className="mt-0.5 text-[var(--text-primary)]">
              {place.dataSource}
            </dd>
            <dd className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Last verified:{" "}
              {place.lastVerifiedAt
                ? formatCachedTimestamp(place.lastVerifiedAt)
                : "Never verified (demo dataset)"}
            </dd>
          </div>
        </dl>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onDirections(place)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Directions</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleSave(place)}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
              savedAt
                ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {savedAt ? (
              <BookmarkCheck className="h-4 w-4" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
            <span>{savedAt ? "Saved Offline" : "Save Offline"}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenContribute(place)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <MessageSquarePlus className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Contribute Info</span>
          </button>
        </div>

        {/* Separate Unverified Local Community Reports */}
        <section className="mt-5 border-t border-[var(--border-hairline)] pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              Community Facility Observations (Separate from Verified Venue Facts)
            </h3>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {communityReports.length} report
              {communityReports.length === 1 ? "" : "s"}
            </span>
          </div>

          {communityReports.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              No local community observations submitted for this place yet.
            </p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {communityReports.map((rep) => (
                <article
                  key={rep.id}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-[var(--accent-soft-pink)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                      {rep.storageScope === "postgres_postgis"
                        ? "Community-reported (PostgreSQL reviewed)"
                        : "Community-reported (unverified • local draft)"}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {formatCachedTimestamp(rep.submittedAt)}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1 text-[var(--text-secondary)]">
                    <div>
                      <strong className="text-[var(--text-primary)]">
                        Sanitary pads:
                      </strong>{" "}
                      {rep.sanitaryPadAvailability} •{" "}
                      <strong className="text-[var(--text-primary)]">
                        Women&apos;s washroom:
                      </strong>{" "}
                      {rep.womensWashroomAvailable}
                    </div>
                    {rep.cleanlinessObservation && (
                      <div>
                        <strong className="text-[var(--text-primary)]">
                          Cleanliness note:
                        </strong>{" "}
                        {rep.cleanlinessObservation}
                      </div>
                    )}
                    {rep.openingHoursObserved && (
                      <div>
                        <strong className="text-[var(--text-primary)]">
                          Observed hours:
                        </strong>{" "}
                        {rep.openingHoursObserved}
                      </div>
                    )}
                    {rep.accessRestrictionsObserved && (
                      <div>
                        <strong className="text-[var(--text-primary)]">
                          Access note:
                        </strong>{" "}
                        {rep.accessRestrictionsObserved}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
