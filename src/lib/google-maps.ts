// Singleton loader for the Google Maps JavaScript API.
// Uses the CMS-managed browser key (referrer-restricted to our domains).
// Callers await loadGoogleMaps(); returns null if loading fails so features
// can fall back gracefully to manual entry.

const BROWSER_KEY = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY as
  | string
  | undefined;
const TRACKING_ID = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID as
  | string
  | undefined;

type GMaps = typeof google.maps;

let loader: Promise<GMaps | null> | null = null;

declare global {
  interface Window {
    __veggiedoorInitMap?: () => void;
  }
}

export function isGoogleMapsConfigured(): boolean {
  return !!BROWSER_KEY;
}

export function loadGoogleMaps(): Promise<GMaps | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!BROWSER_KEY) return Promise.resolve(null);
  if (loader) return loader;

  loader = new Promise<GMaps | null>((resolve) => {
    // Reuse if the page already loaded it.
    if (window.google?.maps) {
      resolve(window.google.maps);
      return;
    }

    const done = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else resolve(null);
    };
    window.__veggiedoorInitMap = done;

    const script = document.createElement("script");
    const channel = TRACKING_ID ? `&channel=${encodeURIComponent(TRACKING_ID)}` : "";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      BROWSER_KEY,
    )}&v=weekly&libraries=places,marker&loading=async&callback=__veggiedoorInitMap${channel}`;
    script.async = true;
    script.defer = true;
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return loader;
}

// VeggieDoor farm hub coordinates (Jammu) — origin for delivery routes.
export const FARM_HUB = { lat: 32.7266, lng: 74.857 } as const;
