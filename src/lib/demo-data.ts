import type {
  AppLanguage,
  DemoRouteOption,
  HazardCategory,
  HazardReport,
  PinkClusterZone,
  TravelMode,
  TrustedContact,
} from "@/types";

export {
  DEMO_SAFE_HAVENS,
  SAFE_HAVEN_CATEGORIES,
  SAFE_HAVEN_VERIFICATION_LABELS,
} from "@/data/demo-safe-havens";

export const TRAVEL_MODES: {
  id: TravelMode;
  label: string;
}[] = [
  { id: "auto_cab", label: "Auto / Cab" },
  { id: "metro_walk", label: "Metro + Walk" },
  { id: "walking", label: "Walking" },
  { id: "two_wheeler", label: "Two-Wheeler" },
];

export const HAZARD_CATEGORY_LABELS: Record<HazardCategory, string> = {
  poor_lighting: "Poor street lighting",
  harassment: "Harassment",
  stalking_or_following: "Stalking or following",
  isolated_streets: "Isolated streets",
  unsafe_transit: "Unsafe transit experiences",
  broken_infrastructure: "Broken public infrastructure",
  suspicious_activity: "Suspicious activity",
  other_safety: "Other safety concerns",
};

export const DEMO_HAZARD_REPORTS: HazardReport[] = [
  {
    id: "hz-demo-1",
    category: "poor_lighting",
    location: "Canal Road approach near Law College Rd (Sample Demo)",
    description:
      "Sample demo note: consecutive streetlamps reported dim along the footpath after 10:30 PM.",
    language: "en",
    confirmedCoordinates: null,
    observationTimestamp: null,
    reportedAt: "2026-12-04T16:45:00.000Z",
    reportedAtLabel: "Sample Demo • Today, 10:15 PM",
    expiresAt: "2026-12-18T16:45:00.000Z",
    status: "verified",
    verificationStatus: "demo",
    sourceLabel: "Sample Demo Feed",
    duplicateCount: 0,
    abuseFlagCount: 0,
    mapCoords: { x: 31, y: 45 },
    isDemoData: true,
  },
  {
    id: "hz-demo-2",
    category: "broken_infrastructure",
    location: "Feeder walkway near Karve Statue (Sample Demo)",
    description:
      "Sample demo note: sidewalk excavation narrows pedestrian space near the junction.",
    language: "en",
    confirmedCoordinates: null,
    observationTimestamp: null,
    reportedAt: "2026-12-03T16:10:00.000Z",
    reportedAtLabel: "Sample Demo • Yesterday, 9:40 PM",
    expiresAt: "2026-12-17T16:10:00.000Z",
    status: "verified",
    verificationStatus: "demo",
    sourceLabel: "Sample Demo Feed",
    duplicateCount: 0,
    abuseFlagCount: 0,
    mapCoords: { x: 22, y: 56 },
    isDemoData: true,
  },
  {
    id: "hz-demo-3",
    category: "unsafe_transit",
    location: "Outer bus bay near Wakdewadi stand (Sample Demo)",
    description:
      "Sample demo note: flickering shelter light and limited nearby open storefronts late at night.",
    language: "en",
    confirmedCoordinates: null,
    observationTimestamp: null,
    reportedAt: "2026-12-02T15:30:00.000Z",
    reportedAtLabel: "Sample Demo • 2 days ago",
    expiresAt: "2026-12-16T15:30:00.000Z",
    status: "under_review",
    verificationStatus: "demo",
    sourceLabel: "Sample Demo Feed",
    duplicateCount: 0,
    abuseFlagCount: 0,
    mapCoords: { x: 48, y: 24 },
    isDemoData: true,
  },
];

export const DEMO_PINK_CLUSTERS: PinkClusterZone[] = [
  {
    id: "pink-1",
    area: "Shivajinagar – FC Road Corridor",
    approxRangeLabel: "Sample zone (aggregated range only)",
    radiusLabel: "~800m zone",
    x: 41,
    y: 41,
    isDemoData: true,
  },
  {
    id: "pink-2",
    area: "Kothrud – Karve Road Junction",
    approxRangeLabel: "Sample zone (aggregated range only)",
    radiusLabel: "~1 km zone",
    x: 24,
    y: 55,
    isDemoData: true,
  },
  {
    id: "pink-3",
    area: "Viman Nagar – Nagar Road Hub",
    approxRangeLabel: "Sample zone (aggregated range only)",
    radiusLabel: "~1 km zone",
    x: 78,
    y: 26,
    isDemoData: true,
  },
];

export function buildDemoRoutes(
  origin: string,
  destination: string,
  mode: TravelMode
): DemoRouteOption[] {
  const from = origin.trim() || "Shivajinagar";
  const to = destination.trim() || "Kothrud";

  const speedMultiplier =
    mode === "walking" ? 2.5 : mode === "metro_walk" ? 1.3 : 1;

  return [
    {
      id: "route-demo-a",
      name: `Main Arterial Path (${from} → ${to})`,
      mode,
      durationMinutes: Math.round(18 * speedMultiplier),
      distanceKm: 5.4,
      lightingNote:
        "Demo placeholder: arterial roads usually have municipal streetlighting (live lighting feed not connected).",
      safeHavensCount: 3,
      hazardsCount: 1,
      geminiExplanation:
        "Preview explanation (Gemini AI offline): Keeps to wider arterial roads near Shivajinagar Police Station and Deccan Metro rather than inner lanes.",
      cautionNote:
        "Sample demo estimate only. Live Google Routes API is not connected and no route is guaranteed safe.",
      pathD: "M 46 36 Q 36 44 29 52 T 18 54",
      isDemoData: true,
    },
    {
      id: "route-demo-b",
      name: `Transit-Linked Path (${from} → ${to})`,
      mode,
      durationMinutes: Math.round(23 * speedMultiplier),
      distanceKm: 6.2,
      lightingNote:
        "Demo placeholder: lighting varies along feeder walkways (live sensor data not connected).",
      safeHavensCount: 2,
      hazardsCount: 2,
      geminiExplanation:
        "Preview explanation (Gemini AI offline): Connects via Swargate and Erandwane corridors with one pedestrian transfer segment.",
      cautionNote:
        "Sample demo estimate only. Always check current street conditions and metro operating hours.",
      pathD: "M 46 36 Q 52 54 40 62 T 18 54",
      isDemoData: true,
    },
  ];
}

export const INITIAL_DEMO_CONTACTS: TrustedContact[] = [
  {
    id: "tc-demo-1",
    name: "Trusted Contact 1 (Sample)",
    relation: "Family",
    phoneMasked: "+91 00000 00001 (Demo)",
    isDemoData: true,
  },
  {
    id: "tc-demo-2",
    name: "Trusted Contact 2 (Sample)",
    relation: "Friend / Roommate",
    phoneMasked: "+91 00000 00002 (Demo)",
    isDemoData: true,
  },
];

export const COPILOT_SUGGESTED_QUESTIONS: Record<AppLanguage, string[]> = {
  en: [
    "Someone is following me near a bus stop in Pune. What should I do?",
    "Where can I find menstrual hygiene or pharmacy Safe Havens in Pune?",
    "Give me practical precautions for taking an auto or cab at night.",
    "How do I report an unlit stretch or broken footpath?",
  ],
  hi: [
    "रात में ऑटो या कैब लेते समय मुझे किन सावधानियों का ध्यान रखना चाहिए?",
    "पुणे में महिला शौचालय या सैनिटरी पैड के लिए कौन से Safe Havens हैं?",
    "अगर कोई पीछा कर रहा हो तो तुरंत क्या कदम उठाने चाहिए?",
  ],
  mr: [
    "रात्री रिक्षा किंवा कॅबने प्रवास करताना कोणती काळजी घ्यावी?",
    "पुण्यात महिला स्वच्छतागृह किंवा सॅनिटरी पॅडसाठी कोणती Safe Havens आहेत?",
    "कोणी पाठलाग करत असल्यास तात्काळ कोणती पावले उचलावीत?",
  ],
};
