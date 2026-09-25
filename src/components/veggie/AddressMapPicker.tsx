import { useEffect, useRef, useState } from "react";
import { Crosshair, AlertCircle, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { loadGoogleMaps, FARM_HUB, getGoogleMapsError } from "@/lib/google-maps";
import { reverseGeocode } from "@/lib/geocode.functions";
import { COVERAGE_CENTER, COVERAGE_RADIUS_KM, isWithinCoverageRadius } from "@/lib/delivery-areas";
import { useQuery } from "@tanstack/react-query";
import { deliveryZonesQuery } from "@/lib/delivery-zones";
import { findCoveringZone } from "@/lib/coverage";
import type { AddressPick } from "./AddressAutocomplete";

type Props = {
  lat: number | null;
  lng: number | null;
  onChange: (pick: AddressPick & { lat: number; lng: number }) => void;
  className?: string;
};

/**
 * Interactive map with a draggable pin. Users can fine-tune the exact drop
 * spot (helpful for gated colonies / long streets). Reverse-geocodes drag
 * ends via the gateway so the address fields stay in sync.
 *
 * Graceful fallback: if Maps fails to load, renders a hint and does
 * nothing — the form keeps working with manual entry.
 */
export function AddressMapPicker({ lat, lng, onChange, className }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [busy, setBusy] = useState(false);
  const [inside, setInside] = useState<boolean | null>(
    lat != null && lng != null ? isWithinCoverageRadius({ lat, lng }) : null,
  );
  const reverse = useServerFn(reverseGeocode);
  const { data: zones } = useQuery(deliveryZonesQuery);

  const checkCoverage = (point: { lat: number; lng: number }, pincode?: string) => {
    if (zones?.some((zone) => zone.latitude != null && zone.longitude != null)) {
      return findCoveringZone(zones, point.lat, point.lng, pincode).covered;
    }
    return isWithinCoverageRadius(point);
  };

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps().then((maps) => {
      if (cancelled || !containerRef.current) return;
      if (!maps) {
        setStatus("failed");
        return;
      }
      const center = { lat: lat ?? FARM_HUB.lat, lng: lng ?? FARM_HUB.lng };
      const map = new maps.Map(containerRef.current, {
        center,
        zoom: lat && lng ? 16 : 12,
        disableDefaultUI: true,
        zoomControl: true,
        clickableIcons: false,
        gestureHandling: "greedy",
      });

      const mappedZones = (zones ?? []).filter(
        (zone) => zone.is_serviceable && zone.latitude != null && zone.longitude != null,
      );
      const circles = mappedZones.length > 0
        ? mappedZones.map((zone) => ({
            center: { lat: Number(zone.latitude), lng: Number(zone.longitude) },
            radius: Number(zone.radius_km ?? 3) * 1000,
          }))
        : [{ center: COVERAGE_CENTER, radius: COVERAGE_RADIUS_KM * 1000 }];
      circles.forEach((circle) => new maps.Circle({
        map,
        center: circle.center,
        radius: circle.radius,
        strokeColor: "#16a34a",
        strokeOpacity: 0.65,
        strokeWeight: 1.5,
        fillColor: "#16a34a",
        fillOpacity: 0.08,
        clickable: false,
      }));

      const marker = new maps.Marker({
        position: center,
        map,
        draggable: true,
        animation: maps.Animation.DROP,
      });
      mapRef.current = map;
      markerRef.current = marker;

      const commit = async (position: google.maps.LatLng) => {
        setBusy(true);
        const point = { lat: position.lat(), lng: position.lng() };
        try {
          const hit = await reverse({ data: { lat: position.lat(), lng: position.lng() } });
          setInside(checkCoverage(point, hit?.pincode));
          onChange({
            lat: position.lat(),
            lng: position.lng(),
            line1: hit?.line1,
            city: hit?.city,
            state: hit?.state,
            pincode: hit?.pincode,
            formatted: hit?.formatted,
          });
        } finally {
          setBusy(false);
        }
      };

      marker.addListener("dragend", () => {
        const pos = marker.getPosition();
        if (pos) void commit(pos);
      });
      map.addListener("click", (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        marker.setPosition(e.latLng);
        void commit(e.latLng);
      });
      setStatus("ready");
    });
    return () => {
      cancelled = true;
    };
    // Only run once — subsequent lat/lng updates flow through the sync below.
    // Map overlays are intentionally created once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync marker + centre when parent-controlled lat/lng change (e.g. after
  // an autocomplete selection).
  useEffect(() => {
    if (status !== "ready" || lat == null || lng == null) return;
    const pos = { lat, lng };
    markerRef.current?.setPosition(pos);
    mapRef.current?.panTo(pos);
    if ((mapRef.current?.getZoom() ?? 0) < 14) mapRef.current?.setZoom(16);
    setInside(checkCoverage(pos));
  }, [lat, lng, status, zones]);

  function useMyLocation() {
    if (!navigator.geolocation) return;
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        markerRef.current?.setPosition(coords);
        mapRef.current?.panTo(coords);
        mapRef.current?.setZoom(17);
        try {
          const hit = await reverse({ data: coords });
          setInside(checkCoverage(coords, hit?.pincode));
          onChange({
            ...coords,
            line1: hit?.line1,
            city: hit?.city,
            state: hit?.state,
            pincode: hit?.pincode,
            formatted: hit?.formatted,
          });
        } finally {
          setBusy(false);
        }
      },
      () => setBusy(false),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  if (status === "failed") {
    const detail = getGoogleMapsError();
    return (
      <div
        className={`flex items-start gap-2 rounded-2xl border border-border/60 bg-muted/40 p-3 text-xs text-muted-foreground ${className ?? ""}`}
      >
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
        <span>
          Map preview isn't loading right now — {detail ?? "please try again in a moment"}. Your
          address will still save from the fields below.
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-border/70 ${className ?? ""}`}
    >
      <div
        ref={containerRef}
        role="application"
        aria-label="Pick delivery location on map. Drag the pin or click to move it. Use the Use my location button below."
        className="h-64 sm:h-56 w-full bg-muted"
      />
      <span aria-live="polite" className="sr-only">
        {inside == null
          ? ""
          : inside
            ? "Selected location is inside the delivery zone."
            : "Selected location is outside the delivery zone."}
      </span>
      <button
        type="button"
        onClick={useMyLocation}
        disabled={status !== "ready" || busy}
        aria-label="Use my current location"
        className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-card/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-lg backdrop-blur hover:bg-card disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Crosshair className="size-3.5" />}
        Use my location
      </button>
      <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-card/95 px-2.5 py-1 text-[10px] font-semibold text-muted-foreground backdrop-blur">
        Drag the pin to fine-tune
      </p>
      {/* Legend */}
      <div
        role="group"
        aria-label="Map legend"
        className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-border/60 bg-card/95 px-2.5 py-2 text-[10px] leading-tight text-muted-foreground shadow-sm backdrop-blur"
      >
        <p className="mb-1 font-semibold uppercase tracking-widest text-foreground/70">Legend</p>
        <ul className="space-y-1">
          <li className="flex items-center gap-1.5">
            <span
              className="inline-block size-2 rounded-full"
              style={{ background: "rgba(22,163,74,0.55)" }}
            />{" "}
            Delivery zone
          </li>
          <li className="flex items-center gap-1.5">
            <span className="inline-block size-2 rounded-full bg-foreground" /> Your pin
          </li>
        </ul>
      </div>
      {inside != null && (
        <div
          className={`pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold shadow-sm backdrop-blur ${
            inside
              ? "bg-primary/90 text-primary-foreground"
              : "bg-destructive/90 text-destructive-foreground"
          }`}
        >
          {inside ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
          {inside ? "Inside delivery zone" : "Outside delivery zone"}
        </div>
      )}
    </div>
  );
}
