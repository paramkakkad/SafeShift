"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  LocateFixed,
  Loader2,
  MapPin,
  Mic,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { HAZARD_CATEGORY_LABELS } from "@/lib/demo-data";
import { findPotentialDuplicateReport } from "@/lib/services/reports/lifecycle";
import { SPEECH_LOCALE_MAP, useSpeechInput } from "@/lib/voice/speech";
import { LanguageSelect } from "@/components/layout/LanguageSelect";
import { CommunityHazardFeed } from "@/components/hazard/CommunityHazardFeed";
import type {
  HazardCategory,
  LatLng,
  ParsedHazardReport,
} from "@/types";

export function HazardReportComposer() {
  const {
    language,
    hazardReports,
    addHazardReport,
    refreshHazardFeed,
    privacy,
  } = useAppState();
  const speechInput = useSpeechInput(language);

  const [rawText, setRawText] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [capturedCoords, setCapturedCoords] = useState<LatLng | null>(null);
  const [confirmCoords, setConfirmCoords] = useState(false);
  const [observationTime, setObservationTime] = useState("");

  const [locating, setLocating] = useState(false);
  const [locationHint, setLocationHint] = useState<string | null>(null);

  const [isParsing, setIsParsing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  // Draft state produced by POST /api/reports/parse (editable before confirmation)
  const [draft, setDraft] = useState<ParsedHazardReport | null>(null);
  const [draftCategory, setDraftCategory] =
    useState<HazardCategory>("poor_lighting");
  const [draftArea, setDraftArea] = useState("");
  const [draftDescription, setDraftDescription] = useState("");

  const handleUseLocation = () => {
    setLocationHint(null);
    if (!privacy.allowGeolocationLookup) {
      setLocationHint(
        "Location lookup is disabled in Profile > Privacy & Location."
      );
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationHint(
        "Geolocation is unavailable in this browser. Type a general Pune area manually."
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const coords: LatLng = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setCapturedCoords(coords);
        if (!locationLabel.trim()) {
          setLocationLabel("Current Pune area (user-confirmed GPS)");
        }
        setLocationHint(
          `Captured (${coords.lat}° N, ${coords.lng}° E). Check the box below to confirm attaching coordinates.`
        );
      },
      () => {
        setLocating(false);
        setLocationHint(
          "Could not access device location. Type a general Pune area manually."
        );
      },
      { timeout: 6000 }
    );
  };

  const handleConfirmTranscriptIntoRawText = () => {
    const confirmed = speechInput.transcriptDraft.trim();
    if (confirmed) {
      setRawText((prev) =>
        prev.trim() ? `${prev.trim()} ${confirmed}` : confirmed
      );
    }
    speechInput.clearTranscriptDraft();
  };

  const handleParseDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedNotice(null);
    if (!rawText.trim()) {
      setValidationError(
        "Describe what you observed (via text or voice) before previewing."
      );
      return;
    }
    setValidationError(null);
    setIsParsing(true);

    try {
      const res = await fetch("/api/reports/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: rawText.trim(),
          language,
          locationLabel: locationLabel.trim() || undefined,
          confirmedCoordinates:
            confirmCoords && capturedCoords ? capturedCoords : null,
          observationTime: observationTime.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        parsedReport?: ParsedHazardReport;
        error?: string;
      };

      if (!res.ok || !data.parsedReport) {
        setValidationError(
          data.error ?? "Unable to parse report preview. Check your inputs."
        );
        return;
      }

      setDraft(data.parsedReport);
      setDraftCategory(data.parsedReport.category);
      setDraftArea(data.parsedReport.areaOrLandmark);
      setDraftDescription(data.parsedReport.sanitizedDescription);
    } catch {
      setValidationError(
        "Unable to reach /api/reports/parse. Please try again."
      );
    } finally {
      setIsParsing(false);
    }
  };

  const potentialDuplicate = draft
    ? findPotentialDuplicateReport(
        { category: draftCategory, areaOrLandmark: draftArea },
        hazardReports
      )
    : null;

  const handleConfirmAndSubmit = async () => {
    if (!draft) return;
    if (!draftArea.trim() || !draftDescription.trim()) {
      setValidationError(
        "Both general area and sanitized description are required before submitting."
      );
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: draftCategory,
          location: draftArea.trim(),
          description: draftDescription.trim(),
          language,
          confirmedCoordinates: draft.confirmedCoordinates,
          observationTimestamp: draft.observationTimestamp,
        }),
      });

      const data = (await res.json()) as {
        storageMode?: string;
        report?: {
          id?: string;
          location: string;
          description: string;
          sourceLabel?: string;
        };
        error?: string;
      };

      if (!res.ok || !data.report) {
        setValidationError(data.error ?? "Unable to submit report.");
        return;
      }

      addHazardReport({
        id: data.report.id,
        category: draftCategory,
        location: data.report.location,
        description: data.report.description,
        language,
        confirmedCoordinates: draft.confirmedCoordinates,
        observationTimestamp: draft.observationTimestamp,
        duplicateCount: potentialDuplicate ? 1 : 0,
        sourceLabel: data.report.sourceLabel,
      });

      await refreshHazardFeed();

      setDraft(null);
      setRawText("");
      setLocationLabel("");
      setCapturedCoords(null);
      setConfirmCoords(false);
      setObservationTime("");
      setLocationHint(null);
      setSubmittedNotice(
        data.storageMode === "postgres_postgis"
          ? "Submitted to Supabase PostgreSQL as Submitted (unverified) pending moderation review. Pending reports remain separated from verified public alerts."
          : "Report confirmed and saved in local browser storage as Submitted (unverified). Offline / local fallback active."
      );
    } catch {
      setValidationError("Unable to submit report right now.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDiscardDraft = () => {
    setDraft(null);
    setValidationError(null);
  };

  return (
    <div className="space-y-5">
      {submittedNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{submittedNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setSubmittedNotice(null)}
            aria-label="Dismiss submission notice"
            className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Input Form */}
        <form
          onSubmit={handleParseDraft}
          className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5 lg:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Describe Safety Observation
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                AI extracts category &amp; removes personal details before you
                confirm.
              </p>
            </div>
            <LanguageSelect align="left" />
          </div>

          {/* Privacy Guardrail Notice */}
          <div className="flex items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-[11px] text-[var(--text-secondary)]">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            <span>
              Names, phone numbers, home addresses, vehicle plates, and
              accusations naming individuals are automatically redacted.
              Raw reports are never published without your confirmation.
            </span>
          </div>

          {/* Text + Voice Description */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="hazard-raw-text"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                What did you observe? (English, Hindi, or Marathi)
              </label>
              <button
                type="button"
                onClick={() =>
                  speechInput.isListening
                    ? speechInput.stopListening()
                    : speechInput.startListening()
                }
                aria-pressed={speechInput.isListening}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                  speechInput.isListening
                    ? "border-[var(--emergency-red)] bg-[var(--emergency-soft)] text-[var(--emergency-red)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-primary)]"
                }`}
              >
                {speechInput.isListening ? (
                  <Square className="h-3.5 w-3.5" />
                ) : (
                  <Mic className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                )}
                <span>
                  {speechInput.isListening
                    ? `Stop (${SPEECH_LOCALE_MAP[language]})`
                    : `Voice (${SPEECH_LOCALE_MAP[language]})`}
                </span>
              </button>
            </div>

            <textarea
              id="hazard-raw-text"
              rows={3}
              maxLength={1200}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="e.g., Streetlights are off near Nal Stop bus stand after 10 PM..."
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />

            {speechInput.isListening && (
              <p className="mt-1.5 text-xs font-medium text-[var(--accent-primary)]">
                Listening ({SPEECH_LOCALE_MAP[language]})...{" "}
                {speechInput.interimTranscript
                  ? `“${speechInput.interimTranscript}”`
                  : ""}
              </p>
            )}

            {speechInput.error && (
              <p
                role="alert"
                className="mt-1.5 text-xs text-[var(--text-secondary)]"
              >
                {speechInput.error.message}
              </p>
            )}

            {speechInput.hasTranscriptDraft && (
              <div className="mt-2 space-y-2 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-app)] p-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Edit Voice Transcript ({SPEECH_LOCALE_MAP[language]})
                  </span>
                  <button
                    type="button"
                    onClick={speechInput.clearTranscriptDraft}
                    aria-label="Discard hazard transcript"
                    className="inline-flex min-h-8 items-center gap-1 text-[var(--text-secondary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Discard</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={speechInput.transcriptDraft}
                  onChange={(e) =>
                    speechInput.setTranscriptDraft(e.target.value)
                  }
                  aria-label="Editable hazard voice transcript"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleConfirmTranscriptIntoRawText}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-semibold text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Confirm &amp; Use Transcript</span>
                </button>
              </div>
            )}
          </div>

          {/* General Area + Optional Confirmed Coordinates */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="hazard-loc"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                General Area or Landmark (Optional)
              </label>
              <button
                type="button"
                onClick={handleUseLocation}
                disabled={locating}
                className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-60"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5" />
                )}
                <span>{locating ? "Locating..." : "Capture GPS"}</span>
              </button>
            </div>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--accent-primary)]" />
              <input
                id="hazard-loc"
                type="text"
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="e.g., Karve Road near Nal Stop, Pune"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            {locationHint && (
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {locationHint}
              </p>
            )}

            {capturedCoords && (
              <label className="mt-2 flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 py-2 text-xs text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={confirmCoords}
                  onChange={(e) => setConfirmCoords(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent-primary)]"
                />
                <span>
                  Confirm attaching coordinates ({capturedCoords.lat},{" "}
                  {capturedCoords.lng})
                </span>
              </label>
            )}
          </div>

          {/* Optional Observation Time */}
          <div>
            <label
              htmlFor="hazard-obs-time"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Observation Time (Optional — never invented)</span>
            </label>
            <input
              id="hazard-obs-time"
              type="datetime-local"
              value={observationTime}
              onChange={(e) => setObservationTime(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          {validationError && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs text-[var(--emergency-red)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{validationError}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={isParsing}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
          >
            {isParsing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>
              {isParsing
                ? "Analyzing & Redacting..."
                : "Generate Structured Preview"}
            </span>
          </button>
        </form>

        {/* Structured Draft Preview (Edit, Confirm, or Discard) */}
        <aside className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Structured Report Preview
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Status: <strong>Draft</strong> — edit, confirm, or discard
                before saving.
              </p>
            </div>
            {draft && (
              <span className="rounded-full bg-[var(--accent-soft-purple)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
                {draft.parserProvider === "gemini"
                  ? `Gemini • ${draft.model ?? "Flash"}`
                  : "Local fallback parser"}
              </span>
            )}
          </div>

          {!draft ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-app)] p-8 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-[var(--accent-primary)]" />
              <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                No draft generated yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Enter your safety observation and click{" "}
                <strong>Generate Structured Preview</strong> to review the
                redacted draft before submitting.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {/* Redaction & Moderation Transparency */}
              {(draft.redactionsApplied.length > 0 ||
                draft.moderationFlags.length > 0) && (
                <div className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft-purple)] p-3 text-xs text-[var(--text-primary)]">
                  {draft.redactionsApplied.length > 0 && (
                    <div>
                      <strong>Privacy redactions applied:</strong>{" "}
                      {draft.redactionsApplied.join(", ")}
                    </div>
                  )}
                  {draft.moderationFlags.length > 0 && (
                    <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                      Flags: {draft.moderationFlags.join(", ")}
                    </div>
                  )}
                </div>
              )}

              {/* Duplicate Detection Warning */}
              {potentialDuplicate && (
                <div className="rounded-xl border border-amber-400/60 bg-amber-50 p-3 text-xs text-amber-900">
                  <strong>Possible duplicate detected:</strong> An active{" "}
                  {HAZARD_CATEGORY_LABELS[potentialDuplicate.category]} report
                  already exists near “{potentialDuplicate.location}”. You may
                  still confirm if this is a new observation.
                </div>
              )}

              {/* Editable Category */}
              <div>
                <label
                  htmlFor="draft-category"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Category (Editable)
                </label>
                <select
                  id="draft-category"
                  value={draftCategory}
                  onChange={(e) =>
                    setDraftCategory(e.target.value as HazardCategory)
                  }
                  className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {(
                    Object.entries(HAZARD_CATEGORY_LABELS) as [
                      HazardCategory,
                      string,
                    ][]
                  ).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Editable General Area */}
              <div>
                <label
                  htmlFor="draft-area"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  General Area / Landmark (Editable)
                </label>
                <input
                  id="draft-area"
                  type="text"
                  value={draftArea}
                  onChange={(e) => setDraftArea(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              {/* Editable Sanitized Description */}
              <div>
                <label
                  htmlFor="draft-desc"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Sanitised Public Description (Editable)
                </label>
                <textarea
                  id="draft-desc"
                  rows={3}
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              {/* Extracted Metadata Summary */}
              <dl className="grid gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--text-secondary)]">
                    Confirmed coordinates:
                  </dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {draft.confirmedCoordinates
                      ? `${draft.confirmedCoordinates.lat}, ${draft.confirmedCoordinates.lng}`
                      : "None supplied (optional)"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-secondary)]">
                    Observation time:
                  </dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {draft.observationTimestamp
                      ? new Date(draft.observationTimestamp).toLocaleString(
                          "en-IN",
                          { dateStyle: "medium", timeStyle: "short" }
                        )
                      : "Not supplied"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-secondary)]">
                    Verification status:
                  </dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {draft.verificationStatus} (even after confirmation)
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-secondary)]">
                    Location confirmation:
                  </dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {draft.requiresLocationConfirmation
                      ? "Area text only (no GPS)"
                      : "GPS confirmed by user"}
                  </dd>
                </div>
              </dl>

              {/* Edit / Confirm / Discard Actions */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Discard</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleConfirmAndSubmit()}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isSubmitting ? "Submitting..." : "Confirm & Submit Report"}
                  </span>
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Community Feed */}
      <CommunityHazardFeed />
    </div>
  );
}
