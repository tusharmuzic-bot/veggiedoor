/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin } from "lucide-react";

type LatLng = { lat: number; lng: number };

export type MapPickerResult = {
  latitude: number;
  longitude: number;
  line1?: string;
  city?: string;
  state?: string;
  pincode?: string;
};

// Jammu default center
const DEFAULT_CENTER: LatLng = { lat: 32.7266, lng: 74.857 };

const CALLBACK_NAME = "__veggiedoor_gmaps_init";
let mapsPromise: Promise<typeof google> | null = null;

function loadMaps(): Promise<typeof google> {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  const w = window as unknown as { google?: typeof google };
  if (w.google?.maps) return Promise.resolve(w.google);
  if (mapsPromise) return mapsPromise;
  const key = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY;
  const channel = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID;
  if (!key) return Promise.reject(new Error("Maps key missing"));
  mapsPromise = new Promise((resolve, reject) => {
    (window as unknown as Record<string, unknown>)[CALLBACK_NAME] = () => resolve((window as unknown as { google: typeof google }).google);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&libraries=places&callback=${CALLBACK_NAME}${channel ? `&channel=${channel}` : ""}`;
    s.async = true;
    s.onerror = () => reject(new Error("Failed to load Google Maps"));
    document.head.appendChild(s);
  });
  return mapsPromise;
}

export function AddressMapPicker({
  initial,
  onChange,
}: {
  initial?: Partial<LatLng>;
  onChange: (r: MapPickerResult) => void;
}) {
  const mapEl = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let marker: google.maps.Marker | null = null;
    let map: google.maps.Map | null = null;
    let geocoder: google.maps.Geocoder | null = null;

    loadMaps()
      .then((g) => {
        if (!alive || !mapEl.current) return;
        const center = initial?.lat && initial?.lng ? { lat: initial.lat, lng: initial.lng } : DEFAULT_CENTER;
        map = new g.maps.Map(mapEl.current, {
          center,
          zoom: 14,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
        });
        marker = new g.maps.Marker({ position: center, map, draggable: true });
        geocoder = new g.maps.Geocoder();
        setLoading(false);

        const emit = (pos: LatLng) => {
          if (!geocoder) return;
          geocoder.geocode({ location: pos }, (results, status) => {
            const base: MapPickerResult = { latitude: pos.lat, longitude: pos.lng };
            if (status === "OK" && results && results[0]) {
              const r = results[0];
              const get = (t: string) => r.address_components.find((c) => c.types.includes(t))?.long_name;
              base.line1 = r.formatted_address;
              base.city = get("locality") ?? get("administrative_area_level_2");
              base.state = get("administrative_area_level_1");
              base.pincode = get("postal_code");
            }
            onChange(base);
          });
        };

        marker.addListener("dragend", () => {
          const p = marker!.getPosition();
          if (p) emit({ lat: p.lat(), lng: p.lng() });
        });
        map.addListener("click", (e: google.maps.MapMouseEvent) => {
          if (!e.latLng) return;
          marker!.setPosition(e.latLng);
          emit({ lat: e.latLng.lat(), lng: e.latLng.lng() });
        });
      })
      .catch((e) => {
        if (!alive) return;
        setErr(e.message ?? "Maps failed to load");
        setLoading(false);
      });

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-border/60 bg-muted">
      <div ref={mapEl} className="h-full w-full" />
      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-background/60 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
      {err && (
        <div className="absolute inset-0 grid place-items-center bg-background/80 p-4 text-center text-sm text-destructive">
          <div>
            <MapPin className="mx-auto mb-2 size-5" /> {err}
          </div>
        </div>
      )}
    </div>
  );
}