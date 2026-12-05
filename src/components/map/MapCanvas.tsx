"use client";

import dynamic from "next/dynamic";
import type { MapCanvasProps } from "@/components/map/LeafletMapInner";

const DynamicLeafletMap = dynamic(
  () => import("@/components/map/LeafletMapInner"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[300px] w-full items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--map-bg)] text-xs text-[var(--text-secondary)] sm:h-[380px]">
        Loading Pune OpenStreetMap...
      </div>
    ),
  }
);

export function MapCanvas(props: MapCanvasProps) {
  return <DynamicLeafletMap {...props} />;
}
