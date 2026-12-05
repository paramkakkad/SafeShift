"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { DEMO_PINK_CLUSTERS } from "@/lib/demo-data";
import { MapCanvas } from "@/components/map/MapCanvas";
import { DemoNoticeBanner } from "@/components/ui/DemoNoticeBanner";

export default function PinkNetworkPage() {
  const {
    pinkNetworkOptIn,
    setPinkNetworkOptIn,
    pinkVerifiedDemo,
    setPinkVerifiedDemo,
  } = useAppState();
  const [institutionEmail, setInstitutionEmail] = useState("");
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  const handleDemoVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!institutionEmail.trim()) {
      setVerifyNotice(
        "Enter a sample campus or workplace alias to preview the verification flow."
      );
      return;
    }
    setPinkVerifiedDemo(true);
    setVerifyNotice(
      "Demo verification preview completed locally. No real identity document or email was sent."
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">
          Pink Network
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Opt-in, privacy-preserving community presence across Pune corridors
        </p>
      </div>

      <DemoNoticeBanner customMessage="Pink Network Preview — Live community clustering is not connected yet. Map zones below show sample aggregated ranges only and never expose individual locations." />

      {/* Opt-In Card */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft-pink)] text-[var(--accent-primary)]">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Opt-in Anonymous Community Presence
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              When enabled in a live release, only coarse, delayed zone activity
              is aggregated—never your exact coordinates or identity.
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={pinkNetworkOptIn}
          onClick={() => setPinkNetworkOptIn(!pinkNetworkOptIn)}
          className={`inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-4 text-xs font-semibold transition-colors ${
            pinkNetworkOptIn
              ? "bg-[var(--accent-primary)] text-white"
              : "border border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          }`}
        >
          {pinkNetworkOptIn ? "Opted In (Demo)" : "Opt In to Preview"}
        </button>
      </section>

      {/* Aggregated Pink Map Indicators */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Aggregated Zone Indicators (No Individual Pins)
          </h2>
          <span className="rounded-full bg-[var(--accent-soft-pink)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
            {pinkNetworkOptIn ? "Zones visible (demo)" : "Opt in to preview zones"}
          </span>
        </div>

        <MapCanvas
          pinkClusters={DEMO_PINK_CLUSTERS}
          showPinkZones={pinkNetworkOptIn}
          showRoute={false}
          showHavens={false}
          showHazards={false}
          heightClassName="h-[300px] sm:h-[360px]"
        />
      </section>

      {/* Privacy Explanation + Verification Interface */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Privacy Explanation */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Privacy Protections
            </h2>
          </div>

          <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            <li className="flex items-start gap-2">
              <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span>
                <strong className="text-[var(--text-primary)]">
                  Never exposes individual women:
                </strong>{" "}
                No personal markers, live trails, or user profiles appear on any
                map.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span>
                <strong className="text-[var(--text-primary)]">
                  Coarse area aggregation:
                </strong>{" "}
                Presence is intended to be bucketed into ~800m–1km corridor
                zones with minimum thresholds before displaying.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span>
                <strong className="text-[var(--text-primary)]">
                  Opt-out anytime:
                </strong>{" "}
                You control participation with one tap.
              </span>
            </li>
          </ul>
        </section>

        {/* Verification Interface */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Community Verification (Demo)
              </h2>
            </div>
            {pinkVerifiedDemo && (
              <span className="rounded-full bg-[var(--accent-soft-purple)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
                Demo Checked
              </span>
            )}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            Designed for future opt-in trust checks (e.g., university or
            workplace verification). No personal data is collected or verified
            in this demo.
          </p>

          <form onSubmit={handleDemoVerification} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="pink-verify-alias"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Sample Institution / Workplace Handle
              </label>
              <input
                id="pink-verify-alias"
                type="text"
                value={institutionEmail}
                onChange={(e) => setInstitutionEmail(e.target.value)}
                placeholder="e.g., sample-student@pune-campus.demo"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            {verifyNotice && (
              <p className="text-xs text-[var(--accent-primary)]">
                {verifyNotice}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              Preview Verification Step
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
