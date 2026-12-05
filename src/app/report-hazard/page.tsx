"use client";

import { DemoNoticeBanner } from "@/components/ui/DemoNoticeBanner";
import { HazardReportComposer } from "@/components/hazard/HazardReportComposer";

export default function ReportHazardPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">
          Report Hazard
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Log street lighting, footpath, or transit wait issues with preview and
          confirmation
        </p>
      </div>

      <DemoNoticeBanner customMessage="Moderated Hazard Feed — Approved/demo public alerts load from Supabase PostGIS (GET /api/reports). Confirmed submissions save as unverified (submitted) pending review, while local drafts stay separate." />

      <HazardReportComposer />
    </div>
  );
}
