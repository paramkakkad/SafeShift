import type {
  HazardCategory,
  HazardReport,
  ReportLifecycleStatus,
} from "@/types";

export const LIFECYCLE_STATUS_LABELS: Record<ReportLifecycleStatus, string> = {
  draft: "Draft",
  submitted: "Submitted (unverified)",
  under_review: "Under review",
  verified: "Verified",
  rejected: "Rejected",
  expired: "Expired",
};

export function isReportExpired(
  report: HazardReport,
  now?: number | null
): boolean {
  if (report.status === "expired") return true;
  if (typeof now !== "number" || !report.expiresAt) return false;
  const expMs = Date.parse(report.expiresAt);
  return Number.isFinite(expMs) && expMs <= now;
}

export function getEffectiveLifecycleStatus(
  report: HazardReport,
  now?: number | null
): ReportLifecycleStatus {
  if (isReportExpired(report, now)) {
    return "expired";
  }
  return report.status;
}

/**
 * Masks overly specific locations on sensitive categories (harassment, stalking,
 * suspicious activity) so public community feeds do not expose victims'
 * exact spots or home approaches.
 */
export function generalizeAreaForFeed(
  areaOrLandmark: string,
  category: HazardCategory
): string {
  const cleaned = areaOrLandmark.trim();
  if (!cleaned) return "Pune (general area)";

  const sensitiveCategory =
    category === "harassment" ||
    category === "stalking_or_following" ||
    category === "suspicious_activity";

  if (!sensitiveCategory) return cleaned;
  if (/\(general area\)$/i.test(cleaned)) return cleaned;

  const segments = cleaned
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length >= 2) {
    return `${segments[segments.length - 2]} area, ${segments[segments.length - 1]}`;
  }
  return `${cleaned} (general area)`;
}

/**
 * Basic duplicate detection foundation: matches active, non-rejected reports
 * in the same category with overlapping area keywords.
 */
export function findPotentialDuplicateReport(
  candidate: { category: HazardCategory; areaOrLandmark: string },
  existing: HazardReport[]
): HazardReport | null {
  const areaWords = candidate.areaOrLandmark
    .toLowerCase()
    .split(/[\s,/.-]+/)
    .filter((w) => w.length >= 4 && w !== "pune" && w !== "road" && w !== "near");

  if (areaWords.length === 0) return null;

  for (const rep of existing) {
    const status = getEffectiveLifecycleStatus(rep);
    if (status === "rejected" || status === "expired") continue;
    if (rep.category !== candidate.category) continue;

    const hay = rep.location.toLowerCase();
    if (areaWords.some((word) => hay.includes(word))) {
      return rep;
    }
  }
  return null;
}

/**
 * Exposes approved / verified (and clearly labelled demo) non-expired reports
 * to the route comparison engine and map markers. Unverified, rejected,
 * expired, or draft reports are excluded from approved route guidance.
 */
export function getApprovedRouteHazards(
  reports: HazardReport[],
  now?: number | null
): HazardReport[] {
  return reports.filter((rep) => {
    const status = getEffectiveLifecycleStatus(rep, now);
    return status === "verified";
  });
}

/**
 * Active non-rejected, non-expired reports shown on map/community views
 * (still displaying verificationStatus clearly).
 */
export function getActiveFeedHazards(
  reports: HazardReport[],
  now?: number | null
): HazardReport[] {
  return reports.filter((rep) => {
    const status = getEffectiveLifecycleStatus(rep, now);
    return status !== "rejected" && status !== "expired" && status !== "draft";
  });
}
