// Client-side Web Vitals collection. Metrics are buffered and flushed once on
// page hide (or hard unload) so a visit costs at most one request.

import { RELEASE } from "./client-error-reporting";
import { recordWebVitals } from "./web-vitals.functions";
import { getReplaySessionId } from "./session-replay";

type Pending = {
  metric: "LCP" | "CLS" | "INP" | "FCP" | "TTFB";
  value: number;
  rating: "good" | "needs-improvement" | "poor";
  route: string;
  release: string;
  sessionId: string;
  navigationType: string;
  userAgent: string;
};

const pending = new Map<string, Pending>();
let installed = false;

async function flush() {
  if (pending.size === 0) return;
  const metrics = Array.from(pending.values());
  pending.clear();
  try {
    await recordWebVitals({ data: { metrics } });
  } catch {
    // Telemetry must never surface to the user.
  }
}

export function installWebVitals(): () => void {
  if (typeof window === "undefined" || installed) return () => {};
  installed = true;

  let stop = () => {};

  void (async () => {
    try {
      const { onLCP, onCLS, onINP, onFCP, onTTFB } = await import("web-vitals");
      const handle = (m: {
        name: string;
        value: number;
        rating: string;
        navigationType: string;
      }) => {
        pending.set(m.name, {
          metric: m.name as Pending["metric"],
          // CLS is unitless; the rest are milliseconds. Round to keep rows small.
          value: m.name === "CLS" ? Number(m.value.toFixed(4)) : Math.round(m.value),
          rating: m.rating as Pending["rating"],
          route: window.location.pathname,
          release: RELEASE,
          sessionId: getReplaySessionId(),
          navigationType: m.navigationType,
          userAgent: navigator.userAgent,
        });
      };
      onLCP(handle);
      onCLS(handle);
      onINP(handle);
      onFCP(handle);
      onTTFB(handle);
    } catch {
      // web-vitals unavailable — collection is best-effort.
    }
  })();

  const onHide = () => {
    if (document.visibilityState === "hidden") void flush();
  };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", () => void flush());
  stop = () => {
    document.removeEventListener("visibilitychange", onHide);
    installed = false;
  };
  return stop;
}

/** Exposed so the error reporter can attach current vitals to a crash. */
export function currentVitalsSnapshot(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [name, m] of pending) out[name] = m.value;
  return out;
}
