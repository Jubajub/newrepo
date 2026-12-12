"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/lib/geo";
import type { MapMarker, MarkerKind, MapViewProps } from "./types";

const ICON_HTML: Record<MarkerKind, string> = {
  home: `<div class="cn-marker cn-marker-home"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg></div>`,
  cleaner: `<div class="cn-marker cn-marker-cleaner"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.9 5.8L20 10l-5 3.6L16.8 20 12 16.4 7.2 20 9 13.6 4 10l6.1-1.2z"/></svg></div>`,
  job: `<div class="cn-marker cn-marker-job"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg></div>`,
  me: `<div class="cn-marker cn-marker-me"><span class="cn-pulse"></span></div>`,
};

const ICONS: Record<MarkerKind, L.DivIcon> = {
  home: L.divIcon({ html: ICON_HTML.home, className: "", iconSize: [36, 36], iconAnchor: [18, 18] }),
  cleaner: L.divIcon({ html: ICON_HTML.cleaner, className: "", iconSize: [32, 32], iconAnchor: [16, 16] }),
  job: L.divIcon({ html: ICON_HTML.job, className: "", iconSize: [32, 32], iconAnchor: [16, 16] }),
  me: L.divIcon({ html: ICON_HTML.me, className: "", iconSize: [22, 22], iconAnchor: [11, 11] }),
};

function ClickHandler({ onMapClick }: { onMapClick?: (position: LatLng) => void }) {
  useMapEvents({
    click(event) {
      onMapClick?.({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
}

/**
 * Cadre la carte sur des points en tenant compte du panneau inférieur (mobile)
 * ou latéral (bureau) qui masque une partie de la carte.
 */
function FitBounds({ fitKey, points }: { fitKey?: string; points?: LatLng[] }) {
  const map = useMap();
  useEffect(() => {
    if (fitKey === undefined || !points || points.length === 0) return;
    const size = map.getSize();
    const desktop = size.x >= 768;
    const paddingTopLeft = L.point(desktop ? 460 : 40, 90);
    const paddingBottomRight = L.point(40, desktop ? 40 : Math.round(size.y * 0.58));
    const latLngs = points.map((p) => L.latLng(p.lat, p.lng));
    const bounds = points.length === 1 ? L.latLng(latLngs[0] ?? [0, 0]).toBounds(400) : L.latLngBounds(latLngs);
    map.flyToBounds(bounds, { paddingTopLeft, paddingBottomRight, maxZoom: 16, duration: 0.6 });
    // Le cadrage ne doit se produire que lorsque la clé change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, map]);
  return null;
}

function MarkerLayer({ markers, onMarkerClick }: { markers: MapMarker[]; onMarkerClick?: (id: string) => void }) {
  return (
    <>
      {markers.map((m) => (
        <Marker
          key={m.id}
          position={[m.position.lat, m.position.lng]}
          icon={ICONS[m.kind]}
          eventHandlers={onMarkerClick ? { click: () => onMarkerClick(m.id) } : undefined}
          zIndexOffset={m.kind === "me" || m.kind === "home" ? 1000 : 0}
        >
          <Tooltip direction="top" offset={[0, -16]}>
            <span className="font-medium">{m.label}</span>
            {m.title ? <span className="block text-xs text-slate-500">{m.title}</span> : null}
          </Tooltip>
        </Marker>
      ))}
    </>
  );
}

export default function MapView({
  center,
  zoom = 14,
  markers,
  route,
  onMapClick,
  fitKey,
  fitPoints,
  onMarkerClick,
}: MapViewProps) {
  // Le centre initial est figé au montage : les déplacements passent par fitKey.
  const initialCenter = useMemo<[number, number]>(() => [center.lat, center.lng], []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MapContainer center={initialCenter} zoom={zoom} zoomControl={false} className="h-full w-full" attributionControl>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">contributeurs OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ClickHandler onMapClick={onMapClick} />
      <FitBounds fitKey={fitKey} points={fitPoints} />
      {route ? (
        <Polyline
          positions={route.map((p) => [p.lat, p.lng] as [number, number])}
          pathOptions={{ color: "#10b981", weight: 4, dashArray: "8 10", opacity: 0.9 }}
        />
      ) : null}
      <MarkerLayer markers={markers} onMarkerClick={onMarkerClick} />
    </MapContainer>
  );
}
