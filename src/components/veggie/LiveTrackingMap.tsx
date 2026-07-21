import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Navigation2, MapPin, Package } from "lucide-react";
import type { OrderStatus } from "@/lib/store";

/**
 * Progress fraction along the route per order stage (0 = warehouse, 1 = home).
 * The rider marker interpolates between these anchors so the map animates as
 * the order advances through statuses.
 */
const STAGE_PROGRESS: Record<OrderStatus, number> = {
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
};

/**
 * Illustrative live-tracking map. Uses an animated SVG street grid + a
 * cubic-bezier route so the rider glides between stages without external
 * map tiles (fast, offline-safe, matches brand tokens in dark mode).
 */
export function LiveTrackingMap({ status, etaMinutes, destinationLabel }: Props) {
  const target = STAGE_PROGRESS[status] ?? 0;
  const [t, setT] = useState(target);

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

  const rider = useMemo(() => bezierPoint(t), [t]);
  const kmLeft = Math.max(0, (1 - t) * 4.2).toFixed(1);
  const eta = status === "delivered" ? 0 : Math.max(1, Math.round((etaMinutes ?? 30) * (1 - t) + 2));

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[2rem] border border-border/70 bg-[color:var(--color-card)]" style={{ boxShadow: "var(--shadow-card)" }}>
      {/* Base map canvas */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-accent-warm/10" />

      {/* Soft street grid */}
      <svg className="absolute inset-0 h-full w-full text-primary/25" viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden>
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
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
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
            <animate attributeName="opacity" values="0.25;0;0.25" dur="2.4s" repeatCount="indefinite" />
          </circle>
          <circle r="6" fill="var(--color-primary)" />
        </g>

        {/* Rider marker */}
        <g transform={`translate(${rider.x} ${rider.y})`}>
          <circle r="14" fill="var(--color-primary)" opacity="0.18">
            <animate attributeName="r" values="12;20;12" dur="1.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.3;0;0.3" dur="1.6s" repeatCount="indefinite" />
          </circle>
          <g transform={`rotate(${rider.angle})`}>
            <circle r="9" fill="var(--color-primary)" />
            <path d="M -3 0 L 4 -3 L 4 3 Z" fill="var(--color-primary-foreground, #fff)" />
          </g>
        </g>
      </svg>

      {/* Endpoint labels */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-background/85 px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
        <Package className="size-3.5 text-primary" /> VeggieDoor farm hub
      </div>
      <div className="pointer-events-none absolute right-3 bottom-3 flex max-w-[60%] items-center gap-2 rounded-full bg-background/85 px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
        <MapPin className="size-3.5 text-primary" />
        <span className="truncate">{destinationLabel}</span>
      </div>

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
          <p className="text-sm font-semibold tabular-nums">
            {status === "delivered" ? "—" : `${eta} min`}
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