"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import type { NewSafeHavenReportInput } from "@/lib/storage/safe-havens-storage";
import type { SafeHaven, TriStateAvailability } from "@/types";

interface SafeHavenContributionModalProps {
  place: SafeHaven | null;
  onClose: () => void;
  onSubmitReport: (input: NewSafeHavenReportInput) => Promise<void> | void;
}

export function SafeHavenContributionModal({
  place,
  onClose,
  onSubmitReport,
}: SafeHavenContributionModalProps) {
  const [sanitaryPadAvailability, setSanitaryPadAvailability] =
    useState<TriStateAvailability>("unknown");
  const [womensWashroomAvailable, setWomensWashroomAvailable] =
    useState<TriStateAvailability>("unknown");
  const [cleanlinessObservation, setCleanlinessObservation] = useState("");
  const [openingHoursObserved, setOpeningHoursObserved] = useState("");
  const [accessRestrictionsObserved, setAccessRestrictionsObserved] =
    useState("");
  const [step, setStep] = useState<"edit" | "confirm">("edit");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!place) return null;

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    const hasDetails =
      sanitaryPadAvailability !== "unknown" ||
      womensWashroomAvailable !== "unknown" ||
      cleanlinessObservation.trim() !== "" ||
      openingHoursObserved.trim() !== "" ||
      accessRestrictionsObserved.trim() !== "";

    if (!hasDetails) {
      setError(
        "Please provide at least one facility observation before submitting."
      );
      return;
    }
    setError(null);
    setStep("confirm");
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onSubmitReport({
        safeHavenId: place.id,
        safeHavenName: place.name,
        sanitaryPadAvailability,
        womensWashroomAvailable,
        cleanlinessObservation,
        openingHoursObserved,
        accessRestrictionsObserved,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contribute-haven-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="contribute-haven-title"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              Contribute Facility Information
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {place.name} • Unverified observation (draft or pending review)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contribution form"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === "edit" ? (
          <form onSubmit={handleReview} className="mt-4 space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contrib-pads"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Sanitary Pad Availability
                </label>
                <select
                  id="contrib-pads"
                  value={sanitaryPadAvailability}
                  onChange={(e) =>
                    setSanitaryPadAvailability(
                      e.target.value as TriStateAvailability
                    )
                  }
                  className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="unknown">Unknown</option>
                  <option value="available">Observed available</option>
                  <option value="unavailable">Observed unavailable</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="contrib-washroom"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Women&apos;s Washroom Availability
                </label>
                <select
                  id="contrib-washroom"
                  value={womensWashroomAvailable}
                  onChange={(e) =>
                    setWomensWashroomAvailable(
                      e.target.value as TriStateAvailability
                    )
                  }
                  className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="unknown">Unknown</option>
                  <option value="available">Observed available</option>
                  <option value="unavailable">Observed unavailable</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="contrib-cleanliness"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Cleanliness Observation
              </label>
              <textarea
                id="contrib-cleanliness"
                rows={2}
                value={cleanlinessObservation}
                onChange={(e) => setCleanlinessObservation(e.target.value)}
                placeholder="e.g., Well-lit washroom entrance, running water checked"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="contrib-hours"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Opening Hours Observed
              </label>
              <input
                id="contrib-hours"
                type="text"
                value={openingHoursObserved}
                onChange={(e) => setOpeningHoursObserved(e.target.value)}
                placeholder="e.g., Counter open at 11:15 PM"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="contrib-access"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Access Restrictions Observed
              </label>
              <input
                id="contrib-access"
                type="text"
                value={accessRestrictionsObserved}
                onChange={(e) => setAccessRestrictionsObserved(e.target.value)}
                placeholder="e.g., Entry via night gate / ID check"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs text-[var(--emergency-red)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-4 text-xs font-medium text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
              >
                Review Contribution
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft-purple)] p-3.5 text-xs text-[var(--text-primary)]">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>Confirm Unverified Facility Observation</span>
              </div>
              <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                Submitted observations remain labelled{" "}
                <strong>Community-reported (unverified)</strong> pending moderation
                and never alter verified venue facts automatically. Without sign-in,
                this stays as a <strong>local browser draft</strong>.
              </p>
            </div>

            <dl className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3.5 text-xs">
              <div>
                <dt className="text-[var(--text-secondary)]">Sanitary pads:</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {sanitaryPadAvailability}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-secondary)]">
                  Women&apos;s washroom:
                </dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {womensWashroomAvailable}
                </dd>
              </div>
              {cleanlinessObservation.trim() && (
                <div>
                  <dt className="text-[var(--text-secondary)]">Cleanliness:</dt>
                  <dd className="text-[var(--text-primary)]">
                    {cleanlinessObservation}
                  </dd>
                </div>
              )}
              {openingHoursObserved.trim() && (
                <div>
                  <dt className="text-[var(--text-secondary)]">
                    Opening hours:
                  </dt>
                  <dd className="text-[var(--text-primary)]">
                    {openingHoursObserved}
                  </dd>
                </div>
              )}
              {accessRestrictionsObserved.trim() && (
                <div>
                  <dt className="text-[var(--text-secondary)]">
                    Access restrictions:
                  </dt>
                  <dd className="text-[var(--text-primary)]">
                    {accessRestrictionsObserved}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setStep("edit")}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-4 text-xs font-medium text-[var(--text-primary)]"
              >
                Edit
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirm}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Save Unverified Observation"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
