import { useSyncExternalStore } from "react";
import type {
  SafeHaven,
  SafeHavenCommunityReport,
  SavedSafeHavenRecord,
  TriStateAvailability,
} from "@/types";

const SAVED_KEY = "safeshift_saved_safe_havens_v1";
const REPORTS_KEY = "safeshift_safe_haven_reports_v1";
const STORAGE_EVENT = "safeshift-safe-havens-storage";

const EMPTY_SAVED: SavedSafeHavenRecord[] = [];
const EMPTY_REPORTS: SafeHavenCommunityReport[] = [];

let lastSavedRaw: string | null = null;
let lastSavedParsed: SavedSafeHavenRecord[] = EMPTY_SAVED;

let lastReportsRaw: string | null = null;
let lastReportsParsed: SafeHavenCommunityReport[] = EMPTY_REPORTS;

function notifyStorageChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(STORAGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(STORAGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function safeWriteJson<T>(key: string, value: T): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedSafeHavens(): SavedSafeHavenRecord[] {
  if (typeof window === "undefined") return EMPTY_SAVED;
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (!raw) {
      lastSavedRaw = null;
      lastSavedParsed = EMPTY_SAVED;
      return EMPTY_SAVED;
    }
    if (raw === lastSavedRaw) {
      return lastSavedParsed;
    }
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? (parsed as SavedSafeHavenRecord[])
      : EMPTY_SAVED;
    lastSavedRaw = raw;
    lastSavedParsed = list;
    return list;
  } catch {
    return EMPTY_SAVED;
  }
}

export function useSavedSafeHavens(): SavedSafeHavenRecord[] {
  return useSyncExternalStore(
    subscribeStorage,
    loadSavedSafeHavens,
    () => EMPTY_SAVED
  );
}

export function saveSafeHavenOffline(
  safeHaven: SafeHaven
): SavedSafeHavenRecord[] {
  const existing = loadSavedSafeHavens().filter(
    (entry) => entry.safeHaven.id !== safeHaven.id
  );
  const next: SavedSafeHavenRecord[] = [
    {
      safeHaven,
      savedAt: new Date().toISOString(),
    },
    ...existing,
  ];
  safeWriteJson(SAVED_KEY, next);
  notifyStorageChange();
  return next;
}

export function removeSavedSafeHaven(id: string): SavedSafeHavenRecord[] {
  const next = loadSavedSafeHavens().filter(
    (entry) => entry.safeHaven.id !== id
  );
  safeWriteJson(SAVED_KEY, next);
  notifyStorageChange();
  return next;
}

export function loadSafeHavenReports(): SafeHavenCommunityReport[] {
  if (typeof window === "undefined") return EMPTY_REPORTS;
  try {
    const raw = window.localStorage.getItem(REPORTS_KEY);
    if (!raw) {
      lastReportsRaw = null;
      lastReportsParsed = EMPTY_REPORTS;
      return EMPTY_REPORTS;
    }
    if (raw === lastReportsRaw) {
      return lastReportsParsed;
    }
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? (parsed as SafeHavenCommunityReport[])
      : EMPTY_REPORTS;
    lastReportsRaw = raw;
    lastReportsParsed = list;
    return list;
  } catch {
    return EMPTY_REPORTS;
  }
}

export function useSafeHavenReports(): SafeHavenCommunityReport[] {
  return useSyncExternalStore(
    subscribeStorage,
    loadSafeHavenReports,
    () => EMPTY_REPORTS
  );
}

export interface NewSafeHavenReportInput {
  safeHavenId: string;
  safeHavenName: string;
  sanitaryPadAvailability: TriStateAvailability;
  womensWashroomAvailable: TriStateAvailability;
  cleanlinessObservation: string;
  openingHoursObserved: string;
  accessRestrictionsObserved: string;
}

export function addSafeHavenReport(
  input: NewSafeHavenReportInput
): SafeHavenCommunityReport[] {
  const existing = loadSafeHavenReports();
  const report: SafeHavenCommunityReport = {
    id: `sh-report-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    safeHavenId: input.safeHavenId,
    safeHavenName: input.safeHavenName,
    sanitaryPadAvailability: input.sanitaryPadAvailability,
    womensWashroomAvailable: input.womensWashroomAvailable,
    cleanlinessObservation: input.cleanlinessObservation.trim(),
    openingHoursObserved: input.openingHoursObserved.trim(),
    accessRestrictionsObserved: input.accessRestrictionsObserved.trim(),
    submittedAt: new Date().toISOString(),
    verificationStatus: "community_reported",
    storageScope: "local_browser_only",
  };
  const next = [report, ...existing];
  safeWriteJson(REPORTS_KEY, next);
  notifyStorageChange();
  return next;
}

export function formatCachedTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}
