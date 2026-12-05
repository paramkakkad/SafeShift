"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  LocateFixed,
  Loader2,
  MessageSquare,
  Phone,
  Share2,
  ShieldAlert,
  ShieldPlus,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { DEMO_SAFE_HAVENS } from "@/data/demo-safe-havens";
import {
  formatCachedTimestamp,
  useSavedSafeHavens,
} from "@/lib/storage/safe-havens-storage";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export default function EmergencyPage() {
  const { trustedContacts, privacy } = useAppState();

  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [locationText, setLocationText] = useState(
    "Shivajinagar Area, Pune (Demo placeholder)"
  );
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const savedRecords = useSavedSafeHavens();

  const shareMessage = `SafeShift Check-in: My current Pune location is ${locationText}. Please check in with me.`;
  const encodedBody = encodeURIComponent(shareMessage);

  const cachedHavens =
    savedRecords.length > 0
      ? savedRecords.slice(0, 4).map((r) => ({
          place: r.safeHaven,
          savedAt: r.savedAt,
        }))
      : DEMO_SAFE_HAVENS.slice(0, 4).map((place) => ({
          place,
          savedAt: null as string | null,
        }));

  const handleFetchLocation = () => {
    setLocationStatus(null);
    if (!privacy.allowGeolocationLookup) {
      setLocationStatus(
        "Location lookup is disabled in Profile > Location Settings."
      );
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationStatus(
        "Browser geolocation unavailable. Edit the location field manually."
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setLocationText(
          `${pos.coords.latitude.toFixed(5)}° N, ${pos.coords.longitude.toFixed(5)}° E (Pune / GPS)`
        );
        setLocationStatus("Device coordinates updated locally.");
      },
      () => {
        setLocating(false);
        setLocationStatus(
          "Location permission denied or timed out. Enter your area manually."
        );
      },
      { timeout: 6000 }
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopied(true);
      setDeliveryStatus(
        "Message copied to clipboard. Delivery status: send manually via your preferred app."
      );
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setDeliveryStatus("Unable to access clipboard; copy the text manually.");
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">
          Emergency Assistance
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Manual 112 dialing, confirmed location sharing, SMS/WhatsApp
          fallbacks, and cached Safe Havens
        </p>
      </div>

      {/* Explicit Non-Automation & Delivery Status Notice */}
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-2xl border border-[var(--emergency-red)]/35 bg-[var(--emergency-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)]"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--emergency-red)]" />
        <span>
          <strong>Actual delivery &amp; dialing status:</strong> SafeShift does{" "}
          <strong>not</strong> automatically contact police or emergency
          services, and cannot confirm SMS or WhatsApp delivery. Tapping{" "}
          <strong>112</strong>, <strong>SMS</strong>, or{" "}
          <strong>WhatsApp</strong> opens your device’s own app for manual
          action.
        </span>
      </div>

      {/* SOS Button + 112 / 1091 Direct Links */}
      <div className="grid gap-4 md:grid-cols-12">
        <section className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center shadow-xs md:col-span-5">
          <button
            type="button"
            onClick={() => setSosModalOpen(true)}
            className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-[var(--emergency-red)] text-white shadow-sm transition-opacity hover:opacity-95 active:opacity-90"
          >
            <Phone className="h-8 w-8" aria-hidden="true" />
            <span className="mt-1 text-lg font-bold tracking-wide">SOS</span>
          </button>
          <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            Opens a confirmation screen before launching your device dialer for{" "}
            <strong className="text-[var(--text-primary)]">112</strong>.
          </p>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs md:col-span-7">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Official Helplines (Manual Dial)
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <a
                href="tel:112"
                className="flex min-h-14 items-center justify-between rounded-xl border border-[var(--emergency-red)]/35 bg-[var(--emergency-soft)] p-3.5 transition-opacity hover:opacity-90"
              >
                <div>
                  <div className="text-xs font-medium text-[var(--emergency-red)]">
                    India National Emergency
                  </div>
                  <div className="text-2xl font-bold text-[var(--text-primary)]">
                    112
                  </div>
                </div>
                <Phone className="h-5 w-5 text-[var(--emergency-red)]" />
              </a>

              <a
                href="tel:1091"
                className="flex min-h-14 items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3.5 transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <div>
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    Women Helpline
                  </div>
                  <div className="text-2xl font-bold text-[var(--text-primary)]">
                    1091
                  </div>
                </div>
                <Phone className="h-5 w-5 text-[var(--accent-primary)]" />
              </a>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-[var(--text-secondary)]">
            Trusted contacts configured locally: {trustedContacts.length} (
            <Link
              href="/profile"
              className="font-medium text-[var(--accent-primary)] underline"
            >
              manage in Profile
            </Link>
            ).
          </p>
        </section>
      </div>

      {/* Location Sharing + SMS & WhatsApp Fallbacks */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Location Sharing &amp; Offline Fallbacks
          </h2>
          <button
            type="button"
            onClick={handleFetchLocation}
            disabled={locating}
            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
            <span>{locating ? "Updating..." : "Refresh GPS"}</span>
          </button>
        </div>

        <input
          type="text"
          value={locationText}
          onChange={(e) => setLocationText(e.target.value)}
          aria-label="Current location text"
          className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
        />

        {locationStatus && (
          <p className="text-xs text-[var(--text-secondary)]">
            {locationStatus}
          </p>
        )}

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)]">
            Message Preview:
          </strong>{" "}
          {shareMessage}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Prepare Location Share</span>
          </button>

          <a
            href={`sms:?body=${encodedBody}`}
            onClick={() =>
              setDeliveryStatus(
                "Handoff attempted to device SMS app. Actual SMS sending & delivery must be confirmed in your messaging app."
              )
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>SMS Fallback</span>
          </a>

          <a
            href={`https://wa.me/?text=${encodedBody}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              setDeliveryStatus(
                "Opened WhatsApp share link in a new tab. Actual delivery depends on selecting a contact and sending in WhatsApp."
              )
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Share2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>WhatsApp Fallback</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Copied" : "Copy Text"}</span>
          </button>
        </div>

        {deliveryStatus && (
          <p
            role="status"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-soft-purple)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
          >
            {deliveryStatus}
          </p>
        )}
      </section>

      {/* Cached Safe Haven Access */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldPlus className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Cached Safe Havens (
              {savedRecords.length > 0
                ? "Saved on Device"
                : "Offline Sample Reference"}
              )
            </h2>
          </div>
          <Link
            href="/safe-havens"
            className="text-xs font-medium text-[var(--accent-primary)] underline"
          >
            View all
          </Link>
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {cachedHavens.map(({ place, savedAt }) => (
            <div
              key={place.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs"
            >
              <div className="font-semibold text-[var(--text-primary)]">
                {place.name}
              </div>
              <div className="mt-0.5 text-[var(--text-secondary)]">
                {place.address}
              </div>
              <div className="mt-1 text-[11px] text-[var(--accent-primary)]">
                {savedAt
                  ? `Cached ${formatCachedTimestamp(savedAt)} (not real-time)`
                  : place.dataSource}
              </div>
            </div>
          ))}
        </div>
      </section>

      <ConfirmModal
        open={sosModalOpen}
        title="Confirm 112 Dialer Handoff"
        description="SafeShift does not automatically contact emergency services. Confirming opens your device phone dialer with 112."
        confirmLabel="Open 112 Dialer"
        variant="danger"
        onConfirm={() => {
          setSosModalOpen(false);
          if (typeof window !== "undefined") {
            window.location.href = "tel:112";
          }
        }}
        onCancel={() => setSosModalOpen(false)}
      />

      <ConfirmModal
        open={shareModalOpen}
        title="Confirm Location Message"
        description={`Confirming marks your message ready for ${trustedContacts.length} trusted contact(s). SafeShift does not transmit messages automatically; use SMS, WhatsApp, or Copy Text to send manually.`}
        confirmLabel="Confirm Ready"
        onConfirm={() => {
          setShareModalOpen(false);
          setDeliveryStatus(
            `Message confirmed locally for ${trustedContacts.length} contact(s). Status: Not sent automatically — use SMS Fallback, WhatsApp Fallback, or Copy Text above.`
          );
        }}
        onCancel={() => setShareModalOpen(false)}
      >
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs text-[var(--text-secondary)]">
          {shareMessage}
        </div>
      </ConfirmModal>
    </div>
  );
}
