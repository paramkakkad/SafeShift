"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DEMO_HAZARD_REPORTS } from "@/lib/demo-data";
import {
  loadLocalHazardReports,
  saveLocalHazardReports,
  useLocalHazardReports,
} from "@/lib/services/reports/storage";
import {
  loadLocalTrustedContacts,
  resetLocalTrustedContacts,
  saveLocalTrustedContacts,
  useLocalTrustedContacts,
} from "@/lib/storage/trusted-contacts-storage";
import type {
  AppLanguage,
  HazardReport,
  LatLng,
  PrivacySettings,
  ReportLifecycleStatus,
  SafeTripState,
  ThemeMode,
  TravelMode,
  TrustedContact,
} from "@/types";

interface JourneyDraft {
  origin: string;
  destination: string;
  mode: TravelMode;
}

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  journeyDraft: JourneyDraft;
  setJourneyDraft: React.Dispatch<React.SetStateAction<JourneyDraft>>;
  hazardReports: HazardReport[];
  hazardFeedSource:
    | "postgres_postgis"
    | "local_browser_only"
    | "offline_demo_fallback";
  hazardFeedLoading: boolean;
  pendingModerationCount: number;
  refreshHazardFeed: () => Promise<void>;
  nowMs: number | null;
  addHazardReport: (report: {
    id?: string;
    category: HazardReport["category"];
    location: string;
    description: string;
    language?: AppLanguage;
    confirmedCoordinates?: LatLng | null;
    observationTimestamp?: string | null;
    duplicateCount?: number;
    sourceLabel?: string;
  }) => HazardReport;
  updateHazardReportStatus: (id: string, status: ReportLifecycleStatus) => void;
  flagHazardReportAbuse: (id: string) => void;
  trustedContacts: TrustedContact[];
  addTrustedContact: (
    contact: Omit<TrustedContact, "id" | "isDemoData">
  ) => void;
  updateTrustedContact: (
    id: string,
    contact: Omit<TrustedContact, "id" | "isDemoData">
  ) => void;
  removeTrustedContact: (id: string) => void;
  privacy: PrivacySettings;
  setPrivacy: React.Dispatch<React.SetStateAction<PrivacySettings>>;
  pinkNetworkOptIn: boolean;
  setPinkNetworkOptIn: (val: boolean) => void;
  pinkVerifiedDemo: boolean;
  setPinkVerifiedDemo: (val: boolean) => void;
  safeTrip: SafeTripState;
  setSafeTrip: React.Dispatch<React.SetStateAction<SafeTripState>>;
  resetDemoState: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_JOURNEY: JourneyDraft = {
  origin: "Shivajinagar Metro Station, Pune",
  destination: "Kothrud Stand, Pune",
  mode: "auto_cab",
};

const DEFAULT_PRIVACY: PrivacySettings = {
  anonymousHazardReports: true,
  localSessionOnly: true,
  allowGeolocationLookup: true,
};

const DEFAULT_SAFETRIP: SafeTripState = {
  status: "idle",
  vehicleType: "Auto-rickshaw",
  vehiclePlate: "",
  vehicleNotes: "",
  selectedContactIds: ["tc-demo-1"],
  checklist: {
    batteryChecked: false,
    contactNotified: false,
    plateCaptured: false,
    havensReviewed: false,
  },
  deviationAlertSimulated: false,
  liveShareConfirmed: false,
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [language, setLanguage] = useState<AppLanguage>("en");
  const [journeyDraft, setJourneyDraft] =
    useState<JourneyDraft>(DEFAULT_JOURNEY);
  const localHazardReports = useLocalHazardReports();
  const [remotePublicReports, setRemotePublicReports] = useState<HazardReport[]>(
    () => DEMO_HAZARD_REPORTS.filter((item) => item.status === "verified")
  );
  const [hazardFeedSource, setHazardFeedSource] = useState<
    "postgres_postgis" | "local_browser_only" | "offline_demo_fallback"
  >("local_browser_only");
  const [hazardFeedLoading, setHazardFeedLoading] = useState(true);
  const [pendingModerationCount, setPendingModerationCount] = useState(0);
  const [demoHazardOverrides, setDemoHazardOverrides] = useState<
    Record<string, Partial<HazardReport>>
  >({});

  const refreshHazardFeed = useCallback(async () => {
    setHazardFeedLoading(true);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        storageMode?: "postgres_postgis" | "local_browser_only";
        approvedItems?: HazardReport[];
        items?: HazardReport[];
        pendingReviewCount?: number;
      };
      const approved = data.approvedItems ?? data.items ?? [];
      setRemotePublicReports(
        approved.length > 0
          ? approved
          : DEMO_HAZARD_REPORTS.filter((item) => item.status === "verified")
      );
      setHazardFeedSource(data.storageMode ?? "local_browser_only");
      setPendingModerationCount(
        typeof data.pendingReviewCount === "number"
          ? data.pendingReviewCount
          : 0
      );
    } catch {
      setRemotePublicReports(
        DEMO_HAZARD_REPORTS.filter((item) => item.status === "verified")
      );
      setHazardFeedSource("offline_demo_fallback");
    } finally {
      setHazardFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshHazardFeed();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshHazardFeed]);

  const hazardReports = useMemo(() => {
    const publicList = remotePublicReports.map((item) => {
      const override = demoHazardOverrides[item.id];
      return override ? { ...item, ...override } : item;
    });
    return [...localHazardReports, ...publicList];
  }, [localHazardReports, remotePublicReports, demoHazardOverrides]);
  const trustedContacts = useLocalTrustedContacts();
  const [privacy, setPrivacy] = useState<PrivacySettings>(DEFAULT_PRIVACY);
  const [pinkNetworkOptIn, setPinkNetworkOptIn] = useState(false);
  const [pinkVerifiedDemo, setPinkVerifiedDemo] = useState(false);
  const [safeTrip, setSafeTrip] = useState<SafeTripState>(DEFAULT_SAFETRIP);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggleTheme = () =>
    setTheme((prev) => (prev === "light" ? "dark" : "light"));

  const addHazardReport = (report: {
    id?: string;
    category: HazardReport["category"];
    location: string;
    description: string;
    language?: AppLanguage;
    confirmedCoordinates?: LatLng | null;
    observationTimestamp?: string | null;
    duplicateCount?: number;
    sourceLabel?: string;
  }): HazardReport => {
    const now = new Date();
    const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const newReport: HazardReport = {
      id: report.id ?? `hz-local-${now.getTime()}`,
      category: report.category,
      location: report.location,
      description: report.description,
      language: report.language ?? language,
      confirmedCoordinates: report.confirmedCoordinates ?? null,
      observationTimestamp: report.observationTimestamp ?? null,
      reportedAt: now.toISOString(),
      reportedAtLabel: "Submitted (unverified) • Just now",
      expiresAt: expires.toISOString(),
      status: "submitted",
      verificationStatus: "unverified",
      sourceLabel: report.sourceLabel ?? "Local Browser Storage (unverified)",
      duplicateCount: report.duplicateCount ?? 0,
      abuseFlagCount: 0,
      mapCoords: { x: 42, y: 48 },
      isLocalSubmission: true,
      isDemoData: false,
    };

    const currentLocal = loadLocalHazardReports();
    saveLocalHazardReports([newReport, ...currentLocal]);
    return newReport;
  };

  const updateHazardReportStatus = (
    id: string,
    status: ReportLifecycleStatus
  ) => {
    const currentLocal = loadLocalHazardReports();
    if (currentLocal.some((item) => item.id === id)) {
      saveLocalHazardReports(
        currentLocal.map((item) =>
          item.id === id
            ? {
                ...item,
                status,
                verificationStatus:
                  status === "verified" ? ("verified" as const) : ("unverified" as const),
              }
            : item
        )
      );
      return;
    }

    setDemoHazardOverrides((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] ?? {}),
        status,
        verificationStatus: "demo",
      },
    }));
  };

  const flagHazardReportAbuse = (id: string) => {
    const currentLocal = loadLocalHazardReports();
    if (currentLocal.some((item) => item.id === id)) {
      saveLocalHazardReports(
        currentLocal.map((item) => {
          if (item.id !== id || item.abuseFlaggedByUser) return item;
          return {
            ...item,
            abuseFlagCount: item.abuseFlagCount + 1,
            abuseFlaggedByUser: true,
            status:
              item.status === "submitted"
                ? ("under_review" as const)
                : item.status,
          };
        })
      );
      return;
    }

    setDemoHazardOverrides((prev) => {
      const existingDemo = DEMO_HAZARD_REPORTS.find((d) => d.id === id);
      const prevOv = prev[id];
      const alreadyFlagged =
        prevOv?.abuseFlaggedByUser ?? existingDemo?.abuseFlaggedByUser;
      if (alreadyFlagged) return prev;
      const baseFlags = prevOv?.abuseFlagCount ?? existingDemo?.abuseFlagCount ?? 0;
      const baseStatus = prevOv?.status ?? existingDemo?.status ?? "submitted";
      return {
        ...prev,
        [id]: {
          ...(prevOv ?? {}),
          abuseFlagCount: baseFlags + 1,
          abuseFlaggedByUser: true,
          status:
            baseStatus === "submitted" ? ("under_review" as const) : baseStatus,
        },
      };
    });
  };

  const addTrustedContact = (
    contact: Omit<TrustedContact, "id" | "isDemoData">
  ) => {
    const current = loadLocalTrustedContacts();
    const newContact: TrustedContact = {
      ...contact,
      id: `tc-local-${Date.now()}`,
      isDemoData: false,
    };
    saveLocalTrustedContacts([...current, newContact]);
  };

  const updateTrustedContact = (
    id: string,
    contact: Omit<TrustedContact, "id" | "isDemoData">
  ) => {
    const current = loadLocalTrustedContacts();
    saveLocalTrustedContacts(
      current.map((c) =>
        c.id === id ? { ...c, ...contact, isDemoData: false } : c
      )
    );
  };

  const removeTrustedContact = (id: string) => {
    const current = loadLocalTrustedContacts();
    saveLocalTrustedContacts(current.filter((c) => c.id !== id));
  };

  const resetDemoState = () => {
    setTheme("light");
    saveLocalHazardReports([]);
    setDemoHazardOverrides({});
    resetLocalTrustedContacts();
    setJourneyDraft(DEFAULT_JOURNEY);
    setPrivacy(DEFAULT_PRIVACY);
    setPinkNetworkOptIn(false);
    setPinkVerifiedDemo(false);
    setSafeTrip(DEFAULT_SAFETRIP);
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        language,
        setLanguage,
        journeyDraft,
        setJourneyDraft,
        hazardReports,
        hazardFeedSource,
        hazardFeedLoading,
        pendingModerationCount,
        refreshHazardFeed,
        nowMs,
        addHazardReport,
        updateHazardReportStatus,
        flagHazardReportAbuse,
        trustedContacts,
        addTrustedContact,
        updateTrustedContact,
        removeTrustedContact,
        privacy,
        setPrivacy,
        pinkNetworkOptIn,
        setPinkNetworkOptIn,
        pinkVerifiedDemo,
        setPinkVerifiedDemo,
        safeTrip,
        setSafeTrip,
        resetDemoState,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppProvider");
  }
  return ctx;
}
