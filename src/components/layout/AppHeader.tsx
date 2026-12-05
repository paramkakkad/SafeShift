"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MapPin,
  Moon,
  Phone,
  Shield,
  Sun,
  User,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { UI_COPY } from "@/lib/i18n";
import { PRIMARY_NAV_ITEMS } from "@/components/layout/nav-items";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export function AppHeader() {
  const pathname = usePathname();
  const { language, theme, toggleTheme } = useAppState();
  const copy = UI_COPY[language];
  const [sosOpen, setSosOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          {/* Minimal SafeShift Wordmark + Shield + Current City */}
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="flex min-h-11 items-center gap-2 rounded-xl pr-1 focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <Shield
                className="h-5 w-5 shrink-0 text-[var(--accent-primary)]"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                SafeShift
              </span>
            </Link>

            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <MapPin
                className="h-3 w-3 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>{copy.city}</span>
            </span>
          </div>

          {/* Desktop 4-Tab Navigation (Clean, no cluttered sidebar) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {PRIMARY_NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : item.matchPrefixes.some((p) => pathname.startsWith(p));
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.nav[item.id]}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Night Mode Toggle, Profile Button, SOS */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "light"
                  ? "Switch to accessible night dark mode"
                  : "Switch to light mode"
              }
              title={
                theme === "light" ? "Night dark mode" : "Light mode"
              }
              className="hidden min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] sm:inline-flex"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <Link
              href="/profile"
              aria-label="Open profile and settings"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => setSosOpen(true)}
              aria-label="Open SOS confirmation"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--emergency-red)] px-3.5 text-xs font-semibold tracking-wide text-white transition-opacity hover:opacity-95 active:opacity-90 sm:px-4 sm:text-sm"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.sosLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Accessible SOS Quick Confirmation Modal on Every Screen */}
      <ConfirmModal
        open={sosOpen}
        title="Emergency Assistance (SOS)"
        description="SafeShift does not automatically contact police or emergency services. Choose an action below to open your device dialer for 112 or view full emergency options."
        confirmLabel="Call 112 on Device"
        cancelLabel="Close"
        variant="danger"
        onConfirm={() => {
          setSosOpen(false);
          if (typeof window !== "undefined") {
            window.location.href = "tel:112";
          }
        }}
        onCancel={() => setSosOpen(false)}
      >
        <div className="flex flex-col gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs text-[var(--text-secondary)]">
          <p>
            Need SMS/WhatsApp fallbacks, trusted contacts, or cached Pune Safe
            Havens?
          </p>
          <Link
            href="/emergency"
            onClick={() => setSosOpen(false)}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Open Emergency Screen
          </Link>
        </div>
      </ConfirmModal>
    </>
  );
}
