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
let lastError: string | null = null;

export function getGoogleMapsError(): string | null {
  return lastError;
}

export function resetGoogleMapsLoader() {
  loader = null;
  lastError = null;
}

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
  if (!BROWSER_KEY) {
    lastError = "Google Maps browser key is not configured for this domain.";
    return Promise.resolve(null);
  }
  if (loader) return loader;

  loader = new Promise<GMaps | null>((resolve) => {
    // Reuse if the page already loaded it.
    if (window.google?.maps) {
      resolve(window.google.maps);
      return;
    }

    // Surface Google's own auth-failure callback (invalid key, referrer
    // block, quota) so callers can render a specific hint instead of a
    // generic failure.
    const originalAuthFailure = (window as unknown as { gm_authFailure?: () => void })
      .gm_authFailure;
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
      lastError =
        "Google Maps rejected this key for the current domain (referrer or billing restriction).";
      if (originalAuthFailure) originalAuthFailure();
    };

    let attempts = 0;
    const MAX = 3;

    const tryLoad = () => {
      attempts += 1;
      const done = () => {
        if (window.google?.maps) {
          lastError = null;
          resolve(window.google.maps);
        } else if (attempts < MAX) {
          window.setTimeout(tryLoad, 400 * attempts);
        } else {
          if (!lastError) lastError = "Google Maps failed to initialise.";
          resolve(null);
        }
      };
      window.__veggiedoorInitMap = done;

      const script = document.createElement("script");
      script.dataset.veggiedoorMaps = "1";
      const channel = TRACKING_ID ? `&channel=${encodeURIComponent(TRACKING_ID)}` : "";
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        BROWSER_KEY,
      )}&v=weekly&libraries=places,marker,geometry,routes&loading=async&callback=__veggiedoorInitMap${channel}`;
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        script.remove();
        if (attempts < MAX) {
          window.setTimeout(tryLoad, 400 * attempts);
        } else {
          lastError = "Couldn't reach Google Maps — please check your connection.";
          resolve(null);
        }
      };
      document.head.appendChild(script);
    };
    tryLoad();
  });

  return loader;
}

// VeggieDoor farm hub coordinates (Jammu) — origin for delivery routes.
export const FARM_HUB = { lat: 32.7266, lng: 74.857 } as const;
