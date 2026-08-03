import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Play, ShieldCheck, ShieldAlert, MapPin, KeyRound } from "lucide-react";
import {
  loadGoogleMaps,
  isGoogleMapsConfigured,
  getGoogleMapsError,
  resetGoogleMapsLoader,
} from "@/lib/google-maps";
import { useServerFn } from "@tanstack/react-start";
import { geocodeAddress } from "@/lib/geocode.functions";

type Status = "pending" | "running" | "ok" | "fail";

type Step = {
  key: string;
  label: string;
  status: Status;
  detail?: string;
};

const INITIAL: Step[] = [
  { key: "key", label: "Browser API key configured", status: "pending" },
  { key: "load", label: "Maps JS API loads", status: "pending" },
  { key: "places", label: "Places library imports", status: "pending" },
  { key: "autocomplete", label: "Autocomplete returns suggestions", status: "pending" },
  { key: "map", label: "Map + marker render", status: "pending" },
  { key: "geocode", label: "Server-side geocode via gateway", status: "pending" },
];

/**
 * Live health check for Google Maps. Runs each capability end-to-end
 * with the actual browser key and surface-specific error details so an
 * admin can debug referrer / API / billing failures without leaving the
 * dashboard.
 */
export function MapsDiagnostics() {
  const [steps, setSteps] = useState<Step[]>(INITIAL);
  const [running, setRunning] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const geocode = useServerFn(geocodeAddress);
  // `useServerFn` returns a new function reference on every render. Keep it
  // in a ref so `run` stays stable and the mount-effect doesn't loop
  // (would otherwise trigger React error #185: max update depth exceeded).
  const geocodeRef = useRef(geocode);
  useEffect(() => {
    geocodeRef.current = geocode;
  }, [geocode]);

  const set = useCallback((key: string, status: Status, detail?: string) => {
    setSteps((prev) => prev.map((s) => (s.key === key ? { ...s, status, detail } : s)));
  }, []);

  const run = useCallback(async () => {
    setSteps(INITIAL);
    setFatal(null);
    setRunning(true);
    resetGoogleMapsLoader();

    // 1. Key present?
    set("key", "running");
    if (!isGoogleMapsConfigured()) {
      const detail =
        "Google Maps browser key is not configured for this environment. Reconnect the Google Maps Platform integration, then reload this page.";
      set("key", "fail", detail);
      setFatal("missing-key");
      console.warn("[maps-diagnostics] browser key missing");
      setRunning(false);
      return;
    }
    set("key", "ok", "Key found in client env.");

    // 2. Maps JS loads
    set("load", "running");
    const maps = await loadGoogleMaps();
    if (!maps) {
      set("load", "fail", getGoogleMapsError() ?? "Maps failed to initialise.");
      setRunning(false);
      return;
    }
    set("load", "ok", "google.maps ready.");

    // 3. Places library
    set("places", "running");
    let places: google.maps.PlacesLibrary | null = null;
    try {
      places = (await maps.importLibrary("places")) as google.maps.PlacesLibrary;
      set("places", "ok", "AutocompleteSuggestion available.");
    } catch (err) {
      set("places", "fail", err instanceof Error ? err.message : "importLibrary('places') failed.");
      setRunning(false);
      return;
    }

    // 4. Autocomplete call
    set("autocomplete", "running");
    try {
      const token = new places.AutocompleteSessionToken();
      const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: "Connaught Place, New Delhi",
        sessionToken: token,
        includedRegionCodes: ["in"],
      });
      const count = suggestions?.length ?? 0;
      if (count === 0) {
        set(
          "autocomplete",
          "fail",
          "API responded but returned 0 suggestions — check that Places API (New) is enabled.",
        );
      } else {
        set("autocomplete", "ok", `${count} suggestion${count === 1 ? "" : "s"} returned.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set(
        "autocomplete",
        "fail",
        msg.includes("REQUEST_DENIED")
          ? "REQUEST_DENIED — enable Places API (New) and confirm HTTP-referrer restrictions include this domain."
          : msg,
      );
    }

    // 5. Map + marker render
    set("map", "running");
    try {
      if (!mapDivRef.current) throw new Error("Map container missing.");
      const map = new maps.Map(mapDivRef.current, {
        center: { lat: 28.6139, lng: 77.209 },
        zoom: 12,
        disableDefaultUI: true,
      });
      new maps.Marker({ map, position: { lat: 28.6139, lng: 77.209 } });
      set("map", "ok", "Interactive map rendered.");
    } catch (err) {
      set("map", "fail", err instanceof Error ? err.message : "Map render failed.");
    }

    // 6. Server-side geocode
    set("geocode", "running");
    const t0 = performance.now();
    console.info("[maps-diagnostics] geocode: calling server fn");
    try {
      const hit = await geocodeRef.current({ data: { query: "Connaught Place, New Delhi" } });
      const ms = Math.round(performance.now() - t0);
      if (!hit) {
        console.warn("[maps-diagnostics] geocode returned null", { ms });
        set(
          "geocode",
          "fail",
          "Server responded but returned no result. The server-side Google Maps key may be missing, restricted, or the gateway connection is inactive.",
        );
      } else {
        console.info("[maps-diagnostics] geocode ok", { ms, formatted: hit.formatted });
        set("geocode", "ok", `Resolved → ${hit.formatted} (${ms}ms)`);
      }
    } catch (err) {
      const ms = Math.round(performance.now() - t0);
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[maps-diagnostics] geocode threw", { ms, error: msg });
      set(
        "geocode",
        "fail",
        msg.includes("Unauthorized") || msg.includes("401")
          ? "Server rejected the request as unauthorized. Sign out and back in to refresh your admin session."
          : msg,
      );
    }

    setRunning(false);
  }, [set]);

  // Run once on mount so admins see the current state without clicking.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    run();
  }, []);

  const overall = steps.every((s) => s.status === "ok")
    ? "ok"
    : steps.some((s) => s.status === "fail")
      ? "fail"
      : "running";

  if (fatal === "missing-key") {
    return (
      <section
        data-testid="maps-diagnostics"
        className="rounded-3xl border border-amber-500/30 bg-amber-500/5 p-5"
      >
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 size-5 text-amber-600" />
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-2xl">Google Maps isn&apos;t configured</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The browser API key for Google Maps Platform hasn&apos;t been supplied to this
              environment, so autocomplete, map previews, and geocoding are all inactive. This
              won&apos;t affect the rest of the admin panel.
            </p>
            <ol className="mt-3 list-inside list-decimal space-y-1 text-xs text-muted-foreground">
              <li>Open Lovable Cloud → Integrations and connect Google Maps Platform.</li>
              <li>Wait for the deploy to finish, then reload this page.</li>
              <li>Re-run these checks — the six steps should turn green.</li>
            </ol>
            <button
              onClick={run}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <Play className="size-4" /> Re-check
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="maps-diagnostics"
      className="rounded-3xl border border-border/60 bg-card p-5"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {overall === "ok" ? (
              <ShieldCheck className="size-5 text-primary" />
            ) : overall === "fail" ? (
              <ShieldAlert className="size-5 text-destructive" />
            ) : (
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            )}
            <h2 className="font-serif text-2xl">Google Maps diagnostics</h2>
            <span
              data-testid="maps-diagnostics-status"
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                overall === "ok"
                  ? "bg-primary/10 text-primary"
                  : overall === "fail"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {overall === "ok" ? "healthy" : overall === "fail" ? "issue" : "checking"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Runs the browser key, Places autocomplete, map render, and gateway geocode end-to-end.
          </p>
        </div>
        <button
          onClick={run}
          disabled={running}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} Run
          checks
        </button>
      </div>

      <ul className="mb-4 divide-y divide-border/40 rounded-2xl border border-border/40 bg-background/40">
        {steps.map((s) => (
          <li key={s.key} className="flex items-start gap-3 px-4 py-3">
            <span className="mt-0.5">
              {s.status === "ok" ? (
                <ShieldCheck className="size-4 text-primary" />
              ) : s.status === "fail" ? (
                <ShieldAlert className="size-4 text-destructive" />
              ) : s.status === "running" ? (
                <Loader2 className="size-4 animate-spin text-muted-foreground" />
              ) : (
                <KeyRound className="size-4 text-muted-foreground/50" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{s.label}</p>
              {s.detail && (
                <p
                  data-testid={`maps-diagnostics-${s.key}-detail`}
                  className={`mt-0.5 break-words text-xs ${s.status === "fail" ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {s.detail}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="rounded-2xl border border-border/40 bg-muted/20 p-3">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          <MapPin className="size-3" /> Live map preview
        </p>
        <div
          ref={mapDivRef}
          data-testid="maps-diagnostics-map"
          className="h-56 w-full overflow-hidden rounded-xl border border-border/40 bg-muted"
        />
      </div>
    </section>
  );
}
