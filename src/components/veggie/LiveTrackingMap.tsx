import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Navigation2, MapPin, Package, Info, Locate, Plus, Minus } from "lucide-react";
import type { OrderStatus } from "@/lib/store";
import { loadGoogleMaps, FARM_HUB, isGoogleMapsConfigured } from "@/lib/google-maps";
import { broadcastRiderProgress, subscribeRiderProgress } from "@/lib/order-realtime";

/**
 * Progress fraction along the route per order stage (0 = warehouse, 1 = home).
 * The rider marker interpolates between these anchors so the map animates as
 * the order advances through statuses.
 */
const STAGE_PROGRESS: Record<OrderStatus, number> = {
  pending: 0.0,
  confirmed: 0.0,
  packed: 0.1,
  out_for_delivery: 0.45,
  arriving: 0.85,
  delivered: 1.0,
  cancelled: 0.0,
};

// Cubic Bezier route from warehouse (left) to home (right) inside a 400x220 viewBox.
// P0=(40,170) C1=(140,20) C2=(260,220) P1=(360,60)
const ROUTE = { p0: [40, 170], c1: [140, 20], c2: [260, 220], p1: [360, 60] } as const;

function bezierPoint(t: number) {
  const mt = 1 - t;
  const [x0, y0] = ROUTE.p0;
  const [x1, y1] = ROUTE.c1;
  const [x2, y2] = ROUTE.c2;
  const [x3, y3] = ROUTE.p1;
  const x = mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
  const y = mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;
  const dx = 3 * mt * mt * (x1 - x0) + 6 * mt * t * (x2 - x1) + 3 * t * t * (x3 - x2);
  const dy = 3 * mt * mt * (y1 - y0) + 6 * mt * t * (y2 - y1) + 3 * t * t * (y3 - y2);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angle };
}

type Props = {
  status: OrderStatus;
  etaMinutes?: number;
  destinationLabel: string;
  destination?: { lat: number; lng: number } | null;
  /** Order creation timestamp (ms epoch). Enables continuous live progression. */
  createdAt?: number;
  /** Order id — enables cross-device rider position sync via realtime. */
  orderId?: string;
};

/**
 * Illustrative live-tracking map. Uses an animated SVG street grid + a
 * cubic-bezier route so the rider glides between stages without external
 * map tiles (fast, offline-safe, matches brand tokens in dark mode).
 */
export function LiveTrackingMap({
  status,
  etaMinutes,
  destinationLabel,
  destination,
  createdAt,
  orderId,
}: Props) {
  const target = STAGE_PROGRESS[status] ?? 0;
  const [t, setT] = useState(target);
  const [showLegend, setShowLegend] = useState(false);

  // Smoothly ease progress toward the current stage anchor so the marker
  // appears to move along the road rather than teleporting on status change.
  useEffect(() => {
    let raf = 0;
    let start: number | null = null;
    const from = t;
    const dur = 1400;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const k = Math.min(1, (ts - start) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      setT(from + (target - from) * eased);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  // Continuous live progression: while the rider is actively moving, gently
  // advance `t` toward the next stage anchor based on elapsed time. Uses
  // etaMinutes (or a sensible default) as the total on-road duration.
  useEffect(() => {
    if (status !== "out_for_delivery" && status !== "arriving") return;
    const stageFrom = STAGE_PROGRESS[status];
    const nextKey: OrderStatus = status === "out_for_delivery" ? "arriving" : "delivered";
    const stageTo = STAGE_PROGRESS[nextKey];
    if (stageTo <= stageFrom) return;
    const totalMs = Math.max(60_000, (etaMinutes ?? 30) * 60_000);
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const frac = Math.min(0.98, elapsed / totalMs);
      const projected = stageFrom + (stageTo - stageFrom) * frac;
      setT((prev) => (projected > prev ? projected : prev));
    }, 4000);
    return () => window.clearInterval(id);
  }, [status, etaMinutes]);
  void createdAt;

  // Cross-device rider sync via Supabase Realtime broadcast: peers apply
  // whichever `t` is furthest along, and periodically publish local progress.
  useEffect(() => {
    if (!orderId) return;
    return subscribeRiderProgress(orderId, (p) => {
      setT((prev) => (p.t > prev ? p.t : prev));
    });
  }, [orderId]);
  useEffect(() => {
    if (!orderId) return;
    if (status === "delivered" || status === "cancelled") return;
    const id = window.setInterval(() => {
      broadcastRiderProgress(orderId, t, etaMinutes);
    }, 5000);
    return () => window.clearInterval(id);
  }, [orderId, t, etaMinutes, status]);

  const rider = useMemo(() => bezierPoint(t), [t]);
  const kmLeft = useMemo(() => {
    if (destination) {
      const R = 6371;
      const dLat = ((destination.lat - FARM_HUB.lat) * Math.PI) / 180;
      const dLng = ((destination.lng - FARM_HUB.lng) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((FARM_HUB.lat * Math.PI) / 180) *
          Math.cos((destination.lat * Math.PI) / 180) *
          Math.sin(dLng / 2) ** 2;
      const dist = 2 * R * Math.asin(Math.sqrt(a));
      return (dist * (1 - t)).toFixed(1);
    }
    return Math.max(0, (1 - t) * 4.2).toFixed(1);
  }, [t, destination]);
  // Live ETA derived from remaining distance (if we have real coordinates)
  // and an assumed average city-rider speed of ~22 km/h. Falls back to the
  // stage-scaled etaMinutes for illustrative maps.
  const eta = useMemo(() => {
    if (status === "delivered") return 0;
    if (destination) {
      const remainingKm = Number(kmLeft);
      const minutes = Math.max(1, Math.round((remainingKm / 22) * 60) + 2);
      return minutes;
    }
    return Math.max(1, Math.round((etaMinutes ?? 30) * (1 - t) + 2));
  }, [status, destination, kmLeft, etaMinutes, t]);

  // Confidence range: widens when far from destination, tightens as the
  // rider approaches. Traffic/handoff variability shrinks with progress.
  const etaRange = useMemo(() => {
    if (status === "delivered" || eta <= 0) return null;
    const jitter = Math.max(1, Math.round(eta * 0.25 * (1 - t) + 1));
    return { low: Math.max(1, eta - jitter), high: eta + jitter };
  }, [status, eta, t]);

  // Real Google Map track when we have destination coordinates.
  const mapEl = useRef<HTMLDivElement | null>(null);
  const mapObjs = useRef<{
    map?: google.maps.Map;
    origin?: google.maps.Marker;
    dest?: google.maps.Marker;
    rider?: google.maps.Marker;
    line?: google.maps.Polyline;
    routePath?: google.maps.LatLng[];
    routeLen?: number;
    cumLens?: number[];
  }>({});
  const [mapReady, setMapReady] = useState(false);
  // "route" once DirectionsService returns a real path; "straight" when we
  // fall back to a great-circle line so the customer knows the ETA/distance
  // is estimated rather than road-accurate.
  const [routeMode, setRouteMode] = useState<"pending" | "route" | "straight">("pending");
  const useReal = !!destination && isGoogleMapsConfigured();

  useEffect(() => {
    if (!useReal || !destination) return;
    let cancelled = false;
    loadGoogleMaps().then((maps) => {
      if (cancelled || !maps || !mapEl.current) return;
      const bounds = new maps.LatLngBounds();
      bounds.extend(FARM_HUB);
      bounds.extend(destination);
      const map = new maps.Map(mapEl.current, {
        center: bounds.getCenter(),
        zoom: 12,
        disableDefaultUI: true,
        clickableIcons: false,
        gestureHandling: "cooperative",
        styles: [
          { featureType: "poi", stylers: [{ visibility: "off" }] },
          { featureType: "transit", stylers: [{ visibility: "off" }] },
        ],
      });
      map.fitBounds(bounds, 60);
      const origin = new maps.Marker({
        position: FARM_HUB,
        map,
        title: "VeggieDoor farm hub",
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: "#16a34a",
          fillOpacity: 1,
          strokeColor: "#fff",
          strokeWeight: 2,
        },
      });
      const dest = new maps.Marker({
        position: destination,
        map,
        title: destinationLabel,
      });
      const line = new maps.Polyline({
        path: [FARM_HUB, destination],
        map,
        strokeColor: "#16a34a",
        strokeOpacity: 0.85,
        strokeWeight: 4,
      });
      const rider = new maps.Marker({
        position: FARM_HUB,
        map,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: "#16a34a",
          fillOpacity: 1,
          strokeColor: "#fff",
          strokeWeight: 3,
        },
        zIndex: 999,
      });
      mapObjs.current = { map, origin, dest, rider, line };
      setMapReady(true);
      // Upgrade to a real driving route via DirectionsService with
      // traffic-aware duration; falls back silently to the straight line.
      try {
        const ds = new maps.DirectionsService();
        ds.route(
          {
            origin: FARM_HUB,
            destination,
            travelMode: maps.TravelMode.DRIVING,
            drivingOptions: {
              departureTime: new Date(),
              trafficModel: maps.TrafficModel.BEST_GUESS,
            },
          },
          (res, status) => {
            if (status !== "OK" || !res?.routes?.[0]) return;
            const path = res.routes[0].overview_path;
            if (!path?.length) return;
            line.setPath(path);
            const cum: number[] = [0];
            for (let i = 1; i < path.length; i++) {
              cum.push(
                cum[i - 1] + maps.geometry.spherical.computeDistanceBetween(path[i - 1], path[i]),
              );
            }
            mapObjs.current.routePath = path;
            mapObjs.current.cumLens = cum;
            mapObjs.current.routeLen = cum[cum.length - 1];
            setRouteMode("route");
          },
        );
      } catch {
        setRouteMode("straight");
      }
      // If Directions doesn't respond within 6s, commit to the straight-line
      // fallback so the UI stops showing "pending" indefinitely.
      window.setTimeout(() => setRouteMode((m) => (m === "pending" ? "straight" : m)), 6000);
    });
    return () => {
      cancelled = true;
    };
  }, [useReal, destination, destinationLabel]);

  // Interpolate rider marker along the real route (or straight line fallback)
  // as `t` progresses. Uses cumulative distances for even pacing along the
  // polyline so speed feels natural through turns.
  useEffect(() => {
    if (!mapReady || !destination) return;
    const { routePath, cumLens, routeLen, rider } = mapObjs.current;
    if (routePath && cumLens && routeLen && routeLen > 0) {
      const target = t * routeLen;
      let i = 1;
      while (i < cumLens.length && cumLens[i] < target) i++;
      const a = routePath[i - 1];
      const b = routePath[i] ?? routePath[i - 1];
      const segLen = (cumLens[i] ?? cumLens[i - 1]) - cumLens[i - 1];
      const localT = segLen > 0 ? (target - cumLens[i - 1]) / segLen : 0;
      const lat = a.lat() + (b.lat() - a.lat()) * localT;
      const lng = a.lng() + (b.lng() - a.lng()) * localT;
      rider?.setPosition({ lat, lng });
    } else {
      const lat = FARM_HUB.lat + (destination.lat - FARM_HUB.lat) * t;
      const lng = FARM_HUB.lng + (destination.lng - FARM_HUB.lng) * t;
      rider?.setPosition({ lat, lng });
    }
  }, [t, mapReady, destination]);

  return (
    <div
      role="region"
      aria-label={`Live delivery tracking. Status ${status.replace(/_/g, " ")}. ${status === "delivered" ? "Delivered." : `ETA ${eta} minutes, ${kmLeft} km remaining.`}`}
      className="relative aspect-[16/9] w-full overflow-hidden rounded-[2rem] border border-border/70 bg-[color:var(--color-card)]"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <span aria-live="polite" className="sr-only">
        {status === "delivered"
          ? "Order delivered."
          : `Rider ${Math.round(t * 100)} percent along the route. ETA ${eta} minutes.`}
      </span>
      {useReal ? (
        <div ref={mapEl} className="absolute inset-0" aria-label="Live order tracking map" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-accent-warm/10" />
      )}

      {/* Illustrative SVG fallback (hidden when a real map is rendered) */}
      {!useReal && (
        <svg
          className="absolute inset-0 h-full w-full text-primary/25"
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
          aria-hidden
        >
          <defs>
            <pattern id="streets" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="currentColor" strokeWidth="0.4" />
            </pattern>
            <linearGradient id="route" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.9" />
            </linearGradient>
            <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <rect width="400" height="220" fill="url(#streets)" />

          {/* A couple of larger "avenues" for visual richness */}
          <path d="M0 140 L400 90" stroke="currentColor" strokeWidth="1.2" opacity="0.45" />
          <path d="M80 0 L120 220" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
          <path d="M280 0 L320 220" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />

          {/* Full route (dim) */}
          <path
            d={`M ${ROUTE.p0[0]} ${ROUTE.p0[1]} C ${ROUTE.c1[0]} ${ROUTE.c1[1]}, ${ROUTE.c2[0]} ${ROUTE.c2[1]}, ${ROUTE.p1[0]} ${ROUTE.p1[1]}`}
            fill="none"
            stroke="var(--color-primary)"
            strokeOpacity="0.2"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="1 6"
          />

          {/* Traveled portion (bright) — uses stroke-dasharray on total length */}
          <path
            d={`M ${ROUTE.p0[0]} ${ROUTE.p0[1]} C ${ROUTE.c1[0]} ${ROUTE.c1[1]}, ${ROUTE.c2[0]} ${ROUTE.c2[1]}, ${ROUTE.p1[0]} ${ROUTE.p1[1]}`}
            fill="none"
            stroke="url(#route)"
            strokeWidth="3.5"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${t} 1`}
            filter="url(#glow)"
          />

          {/* Warehouse pin */}
          <g transform={`translate(${ROUTE.p0[0]} ${ROUTE.p0[1]})`}>
            <circle r="10" fill="var(--color-primary)" opacity="0.18" />
            <circle r="5" fill="var(--color-primary)" />
          </g>

          {/* Home pin with pulsing halo */}
          <g transform={`translate(${ROUTE.p1[0]} ${ROUTE.p1[1]})`}>
            <circle r="12" fill="var(--color-primary)" opacity="0.15">
              <animate attributeName="r" values="10;18;10" dur="2.4s" repeatCount="indefinite" />
              <animate
                attributeName="opacity"
                values="0.25;0;0.25"
                dur="2.4s"
                repeatCount="indefinite"
              />
            </circle>
            <circle r="6" fill="var(--color-primary)" />
          </g>

          {/* Rider marker */}
          <g transform={`translate(${rider.x} ${rider.y})`}>
            <circle r="14" fill="var(--color-primary)" opacity="0.18">
              <animate attributeName="r" values="12;20;12" dur="1.6s" repeatCount="indefinite" />
              <animate
                attributeName="opacity"
                values="0.3;0;0.3"
                dur="1.6s"
                repeatCount="indefinite"
              />
            </circle>
            <g transform={`rotate(${rider.angle})`}>
              <circle r="9" fill="var(--color-primary)" />
              <path d="M -3 0 L 4 -3 L 4 3 Z" fill="var(--color-primary-foreground, #fff)" />
            </g>
          </g>
        </svg>
      )}

      {/* Endpoint labels */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-background/85 px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
        <Package className="size-3.5 text-primary" /> VeggieDoor farm hub
      </div>
      <div className="pointer-events-none absolute right-3 bottom-3 flex max-w-[60%] items-center gap-2 rounded-full bg-background/85 px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
        <MapPin className="size-3.5 text-primary" />
        <span className="truncate">{destinationLabel}</span>
      </div>

      {useReal && mapReady && (
        <div className="absolute left-3 bottom-12 flex flex-col gap-1.5">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => {
              const m = mapObjs.current.map;
              if (m) m.setZoom((m.getZoom() ?? 12) + 1);
            }}
            className="grid size-8 place-items-center rounded-full bg-background/95 text-foreground shadow-sm hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Plus className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => {
              const m = mapObjs.current.map;
              if (m) m.setZoom((m.getZoom() ?? 12) - 1);
            }}
            className="grid size-8 place-items-center rounded-full bg-background/95 text-foreground shadow-sm hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Recenter map on route"
            onClick={() => {
              const m = mapObjs.current.map;
              if (!m || !destination) return;
              const bounds = new google.maps.LatLngBounds();
              bounds.extend(FARM_HUB);
              bounds.extend(destination);
              m.fitBounds(bounds, 60);
            }}
            className="grid size-8 place-items-center rounded-full bg-background/95 text-foreground shadow-sm hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Locate className="size-3.5" />
          </button>
        </div>
      )}

      <button
        type="button"
        aria-expanded={showLegend}
        aria-controls="tracking-legend"
        onClick={() => setShowLegend((v) => !v)}
        className="absolute right-3 top-16 inline-flex items-center gap-1.5 rounded-full bg-background/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Info className="size-3" /> Legend
      </button>
      {useReal && routeMode === "straight" && (
        <div className="absolute left-3 top-14 max-w-[70%] rounded-full bg-amber-500/95 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white shadow-sm">
          Estimated route · straight-line fallback
        </div>
      )}
      {showLegend && (
        <div
          id="tracking-legend"
          role="group"
          aria-label="Map legend"
          className="absolute right-3 top-28 w-52 rounded-2xl border border-border/70 bg-background/95 p-3 text-[11px] shadow-lg backdrop-blur"
        >
          <ul className="space-y-1.5">
            <li className="flex items-center gap-2">
              <span className="inline-block size-2.5 rounded-full bg-primary" /> Farm hub (origin)
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block size-2.5 rounded-full border-2 border-primary" />{" "}
              Delivery address
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-1 w-6 rounded-full bg-primary" /> Route
            </li>
            <li className="flex items-center gap-2">
              <span className="relative inline-flex size-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-70" />
                <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
              </span>
              Rider (live)
            </li>
          </ul>
        </div>
      )}

      {/* Live ETA chip */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute right-3 top-3 flex items-center gap-2 rounded-2xl bg-primary px-3.5 py-2 text-primary-foreground shadow-lg"
      >
        <span className="grid size-6 place-items-center rounded-full bg-primary-foreground/20">
          <Navigation2 className="size-3.5" />
        </span>
        <div className="leading-tight">
          <p className="text-[10px] uppercase tracking-widest opacity-80">
            {status === "delivered" ? "Delivered" : "ETA"}
          </p>
          <p className="text-sm font-semibold tabular-nums transition-all duration-700 ease-out">
            {status === "delivered"
              ? "—"
              : etaRange
                ? `${etaRange.low}–${etaRange.high} min`
                : `${eta} min`}
            <span className="ml-1.5 text-[11px] opacity-80">· {kmLeft} km</span>
          </p>
        </div>
      </motion.div>

      {/* Live pulse indicator */}
      <div className="pointer-events-none absolute left-3 bottom-3 flex items-center gap-1.5 rounded-full bg-background/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary backdrop-blur">
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-70" />
          <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
        </span>
        Live
      </div>
    </div>
  );
}
