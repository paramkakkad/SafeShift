"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Compass,
  Globe,
  Lock,
  MapPin,
  Moon,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  ShieldPlus,
  Sun,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { LANGUAGE_OPTIONS } from "@/lib/i18n";
import { DemoNoticeBanner } from "@/components/ui/DemoNoticeBanner";
import type { AppLanguage } from "@/types";

export function ProfileSettingsClient() {
  const {
    theme,
    setTheme,
    language,
    setLanguage,
    privacy,
    setPrivacy,
    trustedContacts,
    addTrustedContact,
    updateTrustedContact,
    removeTrustedContact,
    resetDemoState,
  } = useAppState();

  const [geoPermState, setGeoPermState] = useState<string>("unknown");
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletingData, setDeletingData] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [relationInput, setRelationInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRelation, setEditRelation] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (
      typeof navigator !== "undefined" &&
      "permissions" in navigator &&
      typeof navigator.permissions.query === "function"
    ) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((result) => {
          if (active) setGeoPermState(result.state);
        })
        .catch(() => {
          if (active) setGeoPermState("unavailable");
        });
    }
    return () => {
      active = false;
    };
  }, []);

  const handleTestLocationPermission = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoPermState("unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => setGeoPermState("granted"),
      () => setGeoPermState("denied"),
      { timeout: 5000 }
    );
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || !phoneInput.trim()) {
      setFormError("Enter both a contact alias and placeholder number.");
      return;
    }
    setFormError(null);
    addTrustedContact({
      name: nameInput.trim(),
      relation: relationInput.trim() || "Trusted Contact",
      phoneMasked: phoneInput.trim(),
    });
    setNameInput("");
    setRelationInput("");
    setPhoneInput("");
  };

  const featureShortcuts = [
    { label: "Safety Navigation", href: "/journey", icon: Compass },
    { label: "Safe Havens", href: "/safe-havens", icon: ShieldPlus },
    { label: "Report Hazard", href: "/report-hazard", icon: AlertTriangle },
    { label: "Emergency 112", href: "/emergency", icon: Phone },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">
          Profile &amp; Settings
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Theme, language, trusted contacts, privacy, and feature shortcuts
        </p>
      </div>

      <DemoNoticeBanner customMessage="Settings apply to your local browser session only. No personal data is uploaded or stored externally." />

      {/* Feature Shortcuts */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {featureShortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-12 items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <Icon className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Appearance: Light Default + Accessible Night Dark Mode */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center gap-2">
            {theme === "light" ? (
              <Sun className="h-4 w-4 text-[var(--accent-primary)]" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--accent-primary)]" />
            )}
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Appearance &amp; Night-Travel Mode
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Light mode is default. Switch to dark mode to reduce glare during
            late-night travel.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
                theme === "light"
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)]"
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>Light (Default)</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
                theme === "dark"
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-secondary)]"
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>Dark (Night)</span>
            </button>
          </div>
        </section>

        {/* Language Preferences */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Language Preferences
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Updates navigation, prompts, and Gemini Copilot language.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = language === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code as AppLanguage)}
                  aria-pressed={active}
                  className={`min-h-12 rounded-xl border p-2.5 text-left transition-colors ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-primary)]"
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.nativeLabel}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {opt.label}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Privacy & Location Permissions */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Privacy &amp; Location
              </h2>
            </div>
            <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-app)] px-2.5 py-0.5 text-[11px] capitalize text-[var(--text-secondary)]">
              GPS: {geoPermState}
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Allow in-app geolocation lookup
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Required for “Use current location” and map recenter.
                </div>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowGeolocationLookup}
                onChange={(e) =>
                  setPrivacy((prev) => ({
                    ...prev,
                    allowGeolocationLookup: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
            </label>

            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Anonymous hazard reports
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Keep hazard submissions free of personal identifiers.
                </div>
              </div>
              <input
                type="checkbox"
                checked={privacy.anonymousHazardReports}
                onChange={(e) =>
                  setPrivacy((prev) => ({
                    ...prev,
                    anonymousHazardReports: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              onClick={handleTestLocationPermission}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <MapPin className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>Check Browser GPS</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetDemoState();
                setConfirmingDelete(false);
                setResetMessage("Demo session reset.");
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo Data</span>
            </button>

            {!confirmingDelete ? (
              <button
                type="button"
                onClick={() => {
                  setConfirmingDelete(true);
                  setResetMessage(null);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[var(--emergency-soft)] px-3 text-xs font-medium text-[var(--emergency-red)] hover:opacity-90"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete My Personal Data</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#FECACA] bg-[var(--emergency-soft)] px-3 py-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  Delete local &amp; server personal records?
                </span>
                <button
                  type="button"
                  disabled={deletingData}
                  onClick={async () => {
                    setDeletingData(true);
                    resetDemoState();
                    try {
                      const res = await fetch("/api/user/data", {
                        method: "DELETE",
                      });
                      const data = (await res.json()) as {
                        deleted?: boolean;
                        storageMode?: string;
                        message?: string;
                        error?: string;
                      };
                      if (res.ok && data.deleted) {
                        setResetMessage(
                          "All local and PostgreSQL personal records deleted."
                        );
                      } else if (res.ok) {
                        setResetMessage(
                          data.message ??
                            "Local browser session cleared (no server database configured)."
                        );
                      } else if (res.status === 401) {
                        setResetMessage(
                          "Local browser data cleared. Sign in to delete authenticated server records."
                        );
                      } else {
                        setResetMessage(
                          data.error ?? "Local browser data cleared."
                        );
                      }
                    } catch {
                      setResetMessage("Local browser data cleared.");
                    } finally {
                      setDeletingData(false);
                      setConfirmingDelete(false);
                    }
                  }}
                  className="inline-flex min-h-9 items-center rounded-lg bg-[var(--emergency-red)] px-2.5 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {deletingData ? "Deleting..." : "Confirm Delete"}
                </button>
                <button
                  type="button"
                  disabled={deletingData}
                  onClick={() => setConfirmingDelete(false)}
                  className="inline-flex min-h-9 items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  Cancel
                </button>
              </div>
            )}

            {resetMessage && (
              <span className="text-xs text-[var(--accent-primary)]">
                {resetMessage}
              </span>
            )}
          </div>
        </section>

        {/* Trusted Contacts */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Trusted Contacts (Local Browser Storage)
              </h2>
            </div>
            <span className="text-xs text-[var(--text-secondary)]">
              {trustedContacts.length} listed
            </span>
          </div>

          <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
            Saved privately in your browser&apos;s localStorage across reloads.
            Never uploaded to a server without explicit sign-in and consent.
          </p>

          <div className="mt-3 space-y-2">
            {trustedContacts.map((c) =>
              editingId === c.id ? (
                <div
                  key={c.id}
                  className="space-y-2 rounded-xl border border-[var(--accent-primary)]/50 bg-[var(--bg-app)] p-3"
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Name / Alias"
                      aria-label="Edit contact name"
                      className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={editRelation}
                      onChange={(e) => setEditRelation(e.target.value)}
                      placeholder="Relation"
                      aria-label="Edit contact relation"
                      className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="Phone number"
                      aria-label="Edit contact phone"
                      className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  {editError && (
                    <p className="text-[11px] text-[var(--emergency-red)]">
                      {editError}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!editName.trim() || !editPhone.trim()) {
                          setEditError(
                            "Enter both a contact alias and phone number."
                          );
                          return;
                        }
                        updateTrustedContact(c.id, {
                          name: editName.trim(),
                          relation: editRelation.trim() || "Trusted Contact",
                          phoneMasked: editPhone.trim(),
                        });
                        setEditingId(null);
                        setEditError(null);
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3 text-xs font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditError(null);
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {c.name}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-secondary)]">
                      {c.relation} • {c.phoneMasked}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(c.id);
                        setEditName(c.name);
                        setEditRelation(c.relation);
                        setEditPhone(c.phoneMasked);
                        setEditError(null);
                      }}
                      aria-label={`Edit ${c.name}`}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTrustedContact(c.id)}
                      aria-label={`Remove ${c.name}`}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--emergency-soft)] hover:text-[var(--emergency-red)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>

          <form
            onSubmit={handleAddContact}
            className="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-4"
          >
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Name / Alias"
                aria-label="Contact name"
                className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <input
                type="text"
                value={relationInput}
                onChange={(e) => setRelationInput(e.target.value)}
                placeholder="Relation"
                aria-label="Contact relation"
                className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <input
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Placeholder phone"
                aria-label="Contact phone"
                className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            {formError && (
              <p className="text-xs text-[var(--emergency-red)]">{formError}</p>
            )}
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Trusted Contact (Local)</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
