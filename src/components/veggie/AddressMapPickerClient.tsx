import { useEffect, useMemo, useState } from "react";
import { Crosshair, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { useQuery } from "@tanstack/react-query";
import { reverseGeocode } from "@/lib/geocode.functions";
import { FARM_HUB } from "@/lib/google-maps";
import { COVERAGE_CENTER, COVERAGE_RADIUS_KM } from "@/lib/delivery-areas";
import { deliveryZonesQuery } from "@/lib/delivery-zones";
import { findCoveringZone } from "@/lib/coverage";
import type { AddressPick } from "./AddressAutocomplete";

type Point = { lat: number; lng: number };

type Props = {
  lat: number | null;
  lng: number | null;
  onChange: (pick: AddressPick & Point) => void;
  className?: string;
};

const pinIcon = L.divIcon({
  className: "veggiedoor-map-pin",
  html: '<span aria-hidden="true"></span>',
  iconSize: [26, 34],
  iconAnchor: [13, 34],
});

function MapInteraction({ point, onCommit }: { point: Point; onCommit: (point: Point) => void }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    if (!map.getBounds().pad(-0.2).contains([point.lat, point.lng])) {
      map.panTo([point.lat, point.lng]);
    }
  }, [map, point.lat, point.lng]);
  useMapEvents({ click: (event) => onCommit(event.latlng) });
  return (
    <Marker
      position={[point.lat, point.lng]}
      icon={pinIcon}
      draggable
      title="Exact delivery pin"
      eventHandlers={{
        dragend: (event) => {
          const next = event.target.getLatLng();
          onCommit({ lat: next.lat, lng: next.lng });
        },
      }}
    />
  );
}

/** Lightweight OpenStreetMap picker with live admin-configured coverage circles. */
export function AddressMapPickerClient({ lat, lng, onChange, className }: Props) {
  const reverse = useServerFn(reverseGeocode);
  const { data: zones = [] } = useQuery(deliveryZonesQuery);
  const [busy, setBusy] = useState(false);
  const point = useMemo<Point>(() => ({ lat: lat ?? FARM_HUB.lat, lng: lng ?? FARM_HUB.lng }), [lat, lng]);
  const coverage = findCoveringZone(zones, lat, lng);
  const mappedZones = zones.filter(
    (zone) => zone.is_serviceable && zone.latitude != null && zone.longitude != null,
  );

  async function commit(next: Point) {
    setBusy(true);
    try {
      const hit = await reverse({ data: next }).catch(() => null);
      onChange({
        ...next,
        line1: hit?.line1,
        city: hit?.city,
        state: hit?.state,
        pincode: hit?.pincode,
        formatted: hit?.formatted,
      });
    } finally {
      setBusy(false);
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) return;
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => void commit({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => setBusy(false),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  return (
    <div className={`relative isolate h-64 overflow-hidden rounded-2xl border border-border/70 sm:h-56 ${className ?? ""}`}>
      <MapContainer
        center={[point.lat, point.lng]}
        zoom={lat != null && lng != null ? 16 : 12}
        zoomControl
        className="h-full w-full"
        scrollWheelZoom={false}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <Circle
          center={[COVERAGE_CENTER.lat, COVERAGE_CENTER.lng]}
          radius={COVERAGE_RADIUS_KM * 1000}
          pathOptions={{ color: "#15803d", weight: 2, dashArray: "7 7", fillColor: "#16a34a", fillOpacity: 0.06 }}
        />
        {mappedZones.map((zone) => (
              <Circle
                key={zone.id}
                center={[Number(zone.latitude), Number(zone.longitude)]}
                radius={Number(zone.radius_km ?? 3) * 1000}
                pathOptions={{ color: "#16a34a", weight: 2, fillColor: "#16a34a", fillOpacity: 0.1 }}
              />
             ))}
        <MapInteraction point={point} onCommit={(next) => void commit(next)} />
      </MapContainer>

      <button
        type="button"
        onClick={useMyLocation}
        disabled={busy}
        aria-label="Use my current location"
        className="absolute bottom-3 right-3 z-[500] inline-flex items-center gap-1.5 rounded-full bg-card/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-lg disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Crosshair className="size-3.5" />}
        Use my location
      </button>
      <div className="pointer-events-none absolute left-3 top-3 z-[500] rounded-xl border border-border/60 bg-card/95 px-2.5 py-2 text-[10px] leading-tight text-muted-foreground shadow-sm">
        <p className="mb-1 font-semibold uppercase tracking-widest text-foreground/70">Coverage</p>
        <p><span className="mr-1.5 inline-block size-2 rounded-full bg-primary/60" />Delivery area</p>
        <p className="mt-1">Tap the map or drag the pin</p>
      </div>
      {lat != null && lng != null ? (
        <div className={`pointer-events-none absolute left-1/2 top-3 z-[500] inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold shadow-sm ${coverage.covered ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>
          {coverage.covered ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
          {coverage.covered ? "Inside delivery zone" : "Outside delivery zone"}
        </div>
      ) : null}
    </div>
  );
}