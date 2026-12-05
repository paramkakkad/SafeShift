import { useSyncExternalStore } from "react";
import type { HazardReport } from "@/types";

const REPORTS_STORAGE_KEY = "safeshift_community_hazard_reports_v2";
const REPORTS_EVENT = "safeshift-hazard-reports-storage";
const EMPTY_REPORTS: HazardReport[] = [];

let lastRaw: string | null = null;
let lastParsed: HazardReport[] = EMPTY_REPORTS;

function notifyReportsChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(REPORTS_EVENT));
  }
}

function subscribeReports(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(REPORTS_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(REPORTS_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function loadLocalHazardReports(): HazardReport[] {
  if (typeof window === "undefined") return EMPTY_REPORTS;
  try {
    const raw = window.localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) {
      lastRaw = null;
      lastParsed = EMPTY_REPORTS;
      return EMPTY_REPORTS;
    }
    if (raw === lastRaw) {
      return lastParsed;
    }
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? (parsed as HazardReport[]) : EMPTY_REPORTS;
    lastRaw = raw;
    lastParsed = list;
    return list;
  } catch {
    return EMPTY_REPORTS;
  }
}

export function useLocalHazardReports(): HazardReport[] {
  return useSyncExternalStore(
    subscribeReports,
    loadLocalHazardReports,
    () => EMPTY_REPORTS
  );
}

export function saveLocalHazardReports(reports: HazardReport[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
    notifyReportsChange();
    return true;
  } catch {
    return false;
  }
}
