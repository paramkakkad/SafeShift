"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { HAZARD_CATEGORY_LABELS } from "@/lib/demo-data";
import {
  getEffectiveLifecycleStatus,
  LIFECYCLE_STATUS_LABELS,
} from "@/lib/services/reports/lifecycle";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { HazardReport, ReportLifecycleStatus } from "@/types";

type FeedFilter = "active" | "pending_local" | ReportLifecycleStatus;

const FILTER_TABS: { id: FeedFilter; label: string }[] = [
  { id: "active", label: "Moderated Public Feed" },
  { id: "pending_local", label: "Your Pending / Unverified" },
  { id: "submitted", label: "Submitted" },
  { id: "under_review", label: "Under review" },
  { id: "verified", label: "Verified" },
  { id: "rejected", label: "Rejected" },
  { id: "expired", label: "Expired" },
];

export function CommunityHazardFeed() {
  const {
    hazardReports,
    hazardFeedSource,
    hazardFeedLoading,
    pendingModerationCount,
    refreshHazardFeed,
    nowMs,
    updateHazardReportStatus,
    flagHazardReportAbuse,
  } = useAppState();

  const [filter, setFilter] = useState<FeedFilter>("active");
  const [moderationMode, setModerationMode] = useState(false);
  const [flagTarget, setFlagTarget] = useState<HazardReport | null>(null);

  const enrichedReports = useMemo(() => {
    return hazardReports.map((item) => ({
      item,
      effectiveStatus: getEffectiveLifecycleStatus(item, nowMs),
    }));
  }, [hazardReports, nowMs]);

  const filteredReports = useMemo(() => {
    if (filter === "active") {
      // Strictly keep moderated/approved public alerts separate from pending/unverified reports
      return enrichedReports.filter(
        ({ item, effectiveStatus }) =>
          effectiveStatus === "verified" &&
          (item.verificationStatus === "verified" ||
            item.verificationStatus === "demo")
      );
    }
    if (filter === "pending_local") {
      return enrichedReports.filter(
        ({ item, effectiveStatus }) =>
          Boolean(item.isLocalSubmission) ||
          effectiveStatus === "submitted" ||
          effectiveStatus === "under_review"
      );
    }
    return enrichedReports.filter(
      ({ effectiveStatus }) => effectiveStatus === filter
    );
  }, [enrichedReports, filter]);

  const feedSourceLabel =
    hazardFeedSource === "postgres_postgis"
      ? "Supabase PostGIS (Moderated Public Feed)"
      : hazardFeedSource === "offline_demo_fallback"
        ? "Offline / Demo Fallback"
        : "Local Demo Fallback";

  return (
    <section
      aria-labelledby="community-feed-heading"
      className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="community-feed-heading"
            className="text-base font-semibold text-[var(--text-primary)]"
          >
            Community Safety Feed ({filteredReports.length})
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Source: <strong className="text-[var(--text-primary)]">{feedSourceLabel}</strong>
            {hazardFeedLoading ? " • Refreshing..." : ""}
            {pendingModerationCount > 0
              ? ` • ${pendingModerationCount} pending moderation in DB (kept separate)`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshHazardFeed()}
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Refresh Feed
          </button>
          <button
            type="button"
            onClick={() => setModerationMode((v) => !v)}
            aria-pressed={moderationMode}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
              moderationMode
                ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Moderation Preview (Local)</span>
          </button>
        </div>
      </div>

      {moderationMode && (
        <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
          Local preview controls only — changes apply inside this browser session and do not overwrite Supabase moderation records.
        </p>
      )}

      {/* Lifecycle Separation Tabs */}
      <div
        role="tablist"
        aria-label="Filter reports by lifecycle status"
        className="flex flex-wrap gap-1.5"
      >
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`min-h-10 rounded-xl border px-3 text-xs font-medium transition-colors ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Reports Grid or Empty State */}
      {filteredReports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-app)] p-6 text-center">
          <p className="text-xs font-medium text-[var(--text-primary)]">
            No reports in “{FILTER_TABS.find((t) => t.id === filter)?.label}”
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Switch lifecycle tabs above or submit a new observation.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredReports.map(({ item, effectiveStatus }) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3.5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="rounded-md bg-amber-100/80 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                    {HAZARD_CATEGORY_LABELS[item.category]}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      effectiveStatus === "verified"
                        ? "bg-emerald-500/15 text-emerald-700"
                        : effectiveStatus === "rejected" ||
                            effectiveStatus === "expired"
                          ? "bg-slate-200/70 text-slate-700"
                          : "bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                    }`}
                  >
                    {LIFECYCLE_STATUS_LABELS[effectiveStatus]}
                  </span>
                </div>

                <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                  <span>{item.location}</span>
                </p>

                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.description}
                </p>

                <div className="mt-3 space-y-1 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--text-secondary)]">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3 shrink-0" />
                    <span>
                      {item.observationTimestamp
                        ? `Observed: ${new Date(item.observationTimestamp).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}`
                        : item.reportedAtLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                    <span>
                      Verification:{" "}
                      <strong className="text-[var(--text-primary)]">
                        {item.verificationStatus}
                      </strong>{" "}
                      • {item.sourceLabel}
                    </span>
                  </div>
                  {item.duplicateCount > 0 && (
                    <div className="text-amber-700">
                      Similar active area report noted ({item.duplicateCount})
                    </div>
                  )}
                  {item.abuseFlagCount > 0 && (
                    <div className="text-[var(--emergency-red)]">
                      Flagged for review ({item.abuseFlagCount})
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                <button
                  type="button"
                  disabled={item.abuseFlaggedByUser}
                  onClick={() => setFlagTarget(item)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--emergency-red)] disabled:opacity-50"
                >
                  <Flag className="h-3 w-3" />
                  <span>
                    {item.abuseFlaggedByUser ? "Flagged" : "Report Abuse"}
                  </span>
                </button>

                {moderationMode && (
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateHazardReportStatus(item.id, "verified")
                      }
                      aria-label={`Approve ${item.id}`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-600 px-2 text-[10px] font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Verify</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateHazardReportStatus(item.id, "rejected")
                      }
                      aria-label={`Reject ${item.id}`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--emergency-red)] px-2 text-[10px] font-semibold text-white"
                    >
                      <XCircle className="h-3 w-3" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateHazardReportStatus(item.id, "expired")
                      }
                      aria-label={`Expire ${item.id}`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[10px] font-medium text-[var(--text-secondary)]"
                    >
                      <span>Expire</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(flagTarget)}
        title="Flag Report for Moderation"
        description="Report spam, personal identifying details, or a false personal accusation. Flagged reports move to Under review."
        confirmLabel="Flag Report"
        variant="danger"
        onConfirm={() => {
          if (flagTarget) {
            flagHazardReportAbuse(flagTarget.id);
          }
          setFlagTarget(null);
        }}
        onCancel={() => setFlagTarget(null)}
      >
        {flagTarget && (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs text-[var(--text-secondary)]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--emergency-red)]" />
            <span>{flagTarget.description}</span>
          </div>
        )}
      </ConfirmModal>
    </section>
  );
}
