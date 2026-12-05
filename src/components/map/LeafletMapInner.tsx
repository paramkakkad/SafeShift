"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Loader2, ShieldAlert } from "lucide-react";
import { useAppState } from "@/context/AppContext";
import type {
  DemoRouteOption,
  HazardReport,
  LatLng,
  PinkClusterZone,
  RealRouteOption,
  SafeHavenPlace,
} from "@/types";

export interface MapCanvasProps {
  safeHavens?: SafeHavenPlace[];
  hazards?: HazardReport[];
  routes?: DemoRouteOption[];
  realRoutes?: RealRouteOption[];
  selectedRouteId?: string | null;
  onSelectRoute?: (routeId: string) => void;
  originCoords?: LatLng | null;
  originLabel?: string;
  destinationCoords?: LatLng | null;
  destinationLabel?: string;
  pinkClusters?: PinkClusterZone[];
  showRoute?: boolean;
  showHavens?: boolean;
  showHazards?: boolean;
  showPinkZones?: boolean;
  heightClassName?: string;
}

const PUNE_CENTER: [number, number] = [18.5204, 73.8567];

// Approximate general corridor centroids solely for anonymized public hazard reports
// that omit exact coordinates to protect reporter privacy.
const PUNE_AREA_CENTROIDS: { match: RegExp; coords: LatLng }[] = [
  { match: /law college|canal road/i, coords: { lat: 18.515, lng: 73.8295 } },
  { match: /karve/i, coords: { lat: 18.5042, lng: 73.8165 } },
  { match: /shivajinagar|jm road|jangli maharaj/i, coords: { lat: 18.5308, lng: 73.8475 } },
  { match: /deccan|fc road|fergusson/i, coords: { lat: 18.5158, lng: 73.8419 } },
  { match: /kothrud|paud/i, coords: { lat: 18.5074, lng: 73.8077 } },
  { match: /pune station|railway station|sassoon|somwar/i, coords: { lat: 18.5289, lng: 73.8744 } },
  { match: /viman nagar|nagar road/i, coords: { lat: 18.5679, lng: 73.9143 } },
  { match: /swargate/i, coords: { lat: 18.5018, lng: 73.8636 } },
  { match: /hinjewadi/i, coords: { lat: 18.5913, lng: 73.7389 } },
  { match: /wakdewadi/i, coords: { lat: 18.5405, lng: 73.8525 } },
  { match: /baner/i, coords: { lat: 18.559, lng: 73.7868 } },
  { match: /koregaon park/i, coords: { lat: 18.5362, lng: 73.894 } },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveHazardPlotPoint(hazard: HazardReport): {
  coords: LatLng;
  approximate: boolean;
} | null {
  if (
    hazard.confirmedCoordinates &&
    Number.isFinite(hazard.confirmedCoordinates.lat) &&
    Number.isFinite(hazard.confirmedCoordinates.lng)
  ) {
    return { coords: hazard.confirmedCoordinates, approximate: false };
  }
  const found = PUNE_AREA_CENTROIDS.find((entry) =>
    entry.match.test(hazard.location)
  );
  return found ? { coords: found.coords, approximate: true } : null;
}

export default function LeafletMapInner({
  safeHavens = [],
  hazards = [],
  realRoutes = [],
  selectedRouteId = null,
  onSelectRoute,
  originCoords = null,
  originLabel = "Origin",
  destinationCoords = null,
  destinationLabel = "Destination",
  showRoute = true,
  showHavens = true,
  showHazards = true,
  heightClassName = "h-[300px] sm:h-[380px]",
}: MapCanvasProps) {
  const { privacy } = useAppState();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const gpsMarkerRef = useRef<L.CircleMarker | null>(null);

  const [recentering, setRecentering] = useState(false);
  const [recenterNote, setRecenterNote] = useState<string | null>(null);
  const [userGpsCoords, setUserGpsCoords] = useState<LatLng | null>(null);

  const validHavens = useMemo(
    () =>
      safeHavens.filter(
        (h) =>
          typeof h.latitude === "number" &&
          typeof h.longitude === "number" &&
          Number.isFinite(h.latitude) &&
          Number.isFinite(h.longitude)
      ),
    [safeHavens]
  );

  // Initialize Leaflet map once on mount
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: PUNE_CENTER,
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      gpsMarkerRef.current = null;
    };
  }, []);

  // Re-render routes, origin/destination pins, Safe Havens, and Hazards when props change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: [number, number][] = [];

    // 1. OSRM Real Routes
    if (showRoute && realRoutes.length > 0) {
      // Draw unselected alternatives underneath selected route
      const ordered = [...realRoutes].sort((a, b) => {
        if (a.id === selectedRouteId) return 1;
        if (b.id === selectedRouteId) return -1;
        return 0;
      });

      for (const route of ordered) {
        if (!route.geometry || route.geometry.length < 2) continue;
        const isSelected = route.id === selectedRouteId;
        const latLngs: [number, number][] = route.geometry.map((pt) => [
          pt.lat,
          pt.lng,
        ]);
        for (const ll of latLngs) boundsPoints.push(ll);

        const poly = L.polyline(latLngs, {
          color: isSelected ? "#7955B5" : "#9CA3AF",
          weight: isSelected ? 5 : 4,
          opacity: isSelected ? 0.92 : 0.65,
          dashArray: isSelected ? undefined : "6 6",
        }).addTo(group);

        poly.bindPopup(
          `<div style="font-size:12px;line-height:1.4">
            <strong>${escapeHtml(route.name)}</strong><br/>
            ${escapeHtml(String(route.distanceKm))} km • ~${escapeHtml(String(route.durationMinutes))} min<br/>
            <span style="color:#6B7280">OSRM route • ${escapeHtml(String(route.safeHavensCount))} Safe Havens, ${escapeHtml(String(route.hazardsCount))} corridor hazards</span>
          </div>`
        );

        if (onSelectRoute) {
          poly.on("click", () => onSelectRoute(route.id));
        }
      }
    }

    // 2. Origin & Destination pins
    if (originCoords) {
      boundsPoints.push([originCoords.lat, originCoords.lng]);
      const originIcon = L.divIcon({
        className: "safeshift-pin",
        html: `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:#16A34A;color:#fff;font-weight:700;font-size:12px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.28);">A</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([originCoords.lat, originCoords.lng], { icon: originIcon })
        .addTo(group)
        .bindPopup(
          `<div style="font-size:12px"><strong>Start (A):</strong> ${escapeHtml(originLabel)}</div>`
        );
    }

    if (destinationCoords) {
      boundsPoints.push([destinationCoords.lat, destinationCoords.lng]);
      const destIcon = L.divIcon({
        className: "safeshift-pin",
        html: `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:#7955B5;color:#fff;font-weight:700;font-size:12px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.28);">B</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([destinationCoords.lat, destinationCoords.lng], { icon: destIcon })
        .addTo(group)
        .bindPopup(
          `<div style="font-size:12px"><strong>Destination (B):</strong> ${escapeHtml(destinationLabel)}</div>`
        );
    }

    // 3. Safe Havens markers (clearly labeled seeded demo when isDemoData === true)
    if (showHavens) {
      for (const haven of validHavens) {
        const lat = haven.latitude as number;
        const lng = haven.longitude as number;
        if (realRoutes.length === 0) {
          boundsPoints.push([lat, lng]);
        }

        const marker = L.circleMarker([lat, lng], {
          radius: 7,
          color: "#FFFFFF",
          weight: 2,
          fillColor: "#7955B5",
          fillOpacity: 0.95,
        }).addTo(group);

        const badgeText = haven.isDemoData
          ? "Seeded Demo Record (not live verified)"
          : haven.verificationStatus;

        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;max-width:220px">
            <strong>${escapeHtml(haven.name)}</strong><br/>
            <span style="color:#4B5563">${escapeHtml(haven.address)}</span><br/>
            <span style="display:inline-block;margin-top:4px;padding:1px 6px;border-radius:999px;background:#F1ECF8;color:#5B3A96;font-size:10px;font-weight:600">${escapeHtml(badgeText)}</span>
          </div>`
        );
      }
    }

    // 4. Hazard markers (exact only if user-confirmed locally; otherwise approximate corridor zone)
    if (showHazards) {
      for (const hazard of hazards) {
        const resolved = resolveHazardPlotPoint(hazard);
        if (!resolved) continue;

        const { coords, approximate } = resolved;
        if (approximate) {
          L.circle([coords.lat, coords.lng], {
            radius: 260,
            color: "#D97706",
            weight: 1.5,
            fillColor: "#F59E0B",
            fillOpacity: 0.16,
          }).addTo(group);
        }

        const hMarker = L.circleMarker([coords.lat, coords.lng], {
          radius: 6,
          color: "#FFFFFF",
          weight: 2,
          fillColor: "#D97706",
          fillOpacity: 0.95,
        }).addTo(group);

        const sourceBadge = hazard.isDemoData
          ? "Seeded Demo Hazard"
          : hazard.sourceLabel;
        const coordNotice = approximate
          ? "Approximate area center — exact coordinates hidden"
          : "User-confirmed coordinates";

        hMarker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;max-width:220px">
            <strong>${escapeHtml(hazard.location)}</strong><br/>
            <span style="color:#4B5563">${escapeHtml(hazard.description)}</span><br/>
            <span style="display:inline-block;margin-top:4px;padding:1px 6px;border-radius:999px;background:#FEF3C7;color:#92400E;font-size:10px;font-weight:600">${escapeHtml(sourceBadge)}</span>
            <div style="margin-top:3px;font-size:10px;color:#6B7280">${escapeHtml(coordNotice)}</div>
          </div>`
        );
      }
    }

    // Fit bounds cleanly when routes or markers exist
    if (boundsPoints.length >= 2) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    } else {
      map.setView(PUNE_CENTER, 13);
    }
  }, [
    validHavens,
    hazards,
    realRoutes,
    selectedRouteId,
    onSelectRoute,
    originCoords,
    originLabel,
    destinationCoords,
    destinationLabel,
    showRoute,
    showHavens,
    showHazards,
  ]);

  // Render live user GPS marker cleanly when captured
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (gpsMarkerRef.current) {
      gpsMarkerRef.current.remove();
      gpsMarkerRef.current = null;
    }

    if (userGpsCoords) {
      gpsMarkerRef.current = L.circleMarker(
        [userGpsCoords.lat, userGpsCoords.lng],
        {
          radius: 8,
          color: "#FFFFFF",
          weight: 2.5,
          fillColor: "#2563EB",
          fillOpacity: 1,
        }
      )
        .addTo(map)
        .bindPopup(
          `<div style="font-size:12px"><strong>Your Device Location</strong><br/>${userGpsCoords.lat.toFixed(4)}° N, ${userGpsCoords.lng.toFixed(4)}° E</div>`
        );
    }
  }, [userGpsCoords]);

  const handleRecenter = () => {
    setRecenterNote(null);
    if (!privacy.allowGeolocationLookup) {
      setRecenterNote(
        "Location lookup is turned off in Profile > Privacy & Location."
      );
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      mapRef.current?.setView(PUNE_CENTER, 13);
      setRecenterNote("Centered on Pune (browser geolocation unavailable).");
      return;
    }
    setRecentering(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setRecentering(false);
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserGpsCoords(coords);
        mapRef.current?.setView([coords.lat, coords.lng], 15);
        setRecenterNote(
          `Centered on device GPS (${coords.lat.toFixed(4)}° N, ${coords.lng.toFixed(4)}° E).`
        );
      },
      () => {
        setRecentering(false);
        mapRef.current?.setView(PUNE_CENTER, 13);
        setRecenterNote("Location permission denied; centered on Pune.");
      },
      { timeout: 6000 }
    );
  };

  return (
    <div
      aria-label="Pune OpenStreetMap interactive map"
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--map-bg)] ${heightClassName}`}
    >
      <div ref={containerRef} className="z-0 h-full w-full" />

      {/* Live Map Source Pill */}
      <div className="pointer-events-none absolute top-3 left-3 z-[400] flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] shadow-xs">
        <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
        <span>OpenStreetMap • Seeded Pune Safe Havens</span>
      </div>

      {/* GPS Recenter Button */}
      <button
        type="button"
        onClick={handleRecenter}
        disabled={recentering}
        aria-label="Center map on my location"
        title="Center on my GPS location"
        className="absolute top-3 right-3 z-[400] flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)] shadow-xs transition-colors hover:bg-[var(--bg-subtle)]"
      >
        {recentering ? (
          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-primary)]" />
        ) : (
          <LocateFixed className="h-4 w-4 text-[var(--accent-primary)]" />
        )}
      </button>

      {recenterNote && (
        <div className="pointer-events-none absolute bottom-8 left-3 z-[400] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-1.5 text-[11px] text-[var(--text-secondary)] shadow-xs">
          {recenterNote}
        </div>
      )}
    </div>
  );
}
