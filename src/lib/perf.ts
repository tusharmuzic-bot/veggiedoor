/**
 * Lightweight performance monitoring.
 *
 * Captures navigation timing, first-render hydration, and long tasks using
 * the standard PerformanceObserver APIs. Zero external dependencies. Metrics
 * are logged to `console.info` under the `[perf]` tag and mirrored to
 * `window.__veggiePerf` for programmatic inspection (used by E2E tests).
 *
 * Runtime cost: one PerformanceObserver + one `requestAnimationFrame` on the
 * first client render. No polling, no re-renders.
 */

type PerfEntry = { name: string; value: number; at: number; detail?: unknown };

declare global {
  interface Window {
    __veggiePerf?: {
      entries: PerfEntry[];
      mark: (name: string, value?: number, detail?: unknown) => void;
    };
  }
}

const SLOW_TASK_MS = 100;
const SLOW_QUERY_MS = 40;

function record(name: string, value: number, detail?: unknown) {
  const entry: PerfEntry = { name, value: Math.round(value * 100) / 100, at: Date.now(), detail };
  const bag = (window.__veggiePerf ??= { entries: [], mark: () => {} });
  bag.entries.push(entry);
  // Keep the buffer bounded so long sessions don't leak memory.
  if (bag.entries.length > 200) bag.entries.splice(0, bag.entries.length - 200);
  // eslint-disable-next-line no-console
  console.info(`[perf] ${name}`, `${entry.value}ms`, detail ?? "");
}

let started = false;

export function initPerfMonitoring(): void {
  if (typeof window === "undefined" || started) return;
  started = true;

  const bag = (window.__veggiePerf = { entries: [], mark: (n, v = performance.now(), d) => record(n, v, d) });

  // Navigation + hydration timing — reported once on load.
  const reportNav = () => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav) {
      record("route.ttfb", nav.responseStart - nav.startTime);
      record("route.domContentLoaded", nav.domContentLoadedEventEnd - nav.startTime);
      record("route.load", nav.loadEventEnd - nav.startTime);
    }
    // First frame after script eval is a good proxy for hydration completion.
    requestAnimationFrame(() => record("hydration.firstFrame", performance.now()));
  };
  if (document.readyState === "complete") reportNav();
  else window.addEventListener("load", reportNav, { once: true });

  // Long tasks — flag anything blocking the main thread beyond a frame budget.
  try {
    const po = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.duration >= SLOW_TASK_MS) record("longtask", e.duration, { name: e.name });
      }
    });
    po.observe({ type: "longtask", buffered: true });
  } catch {
    /* longtask API unsupported (Safari) — silently degrade. */
  }

  // Expose the marker after listeners are wired so callers can time work.
  void bag;
}

/**
 * Time a synchronous or async unit of work. If it exceeds the slow-query
 * threshold it's logged as a `slow.<name>` entry.
 */
export function timed<T>(name: string, fn: () => T): T {
  if (typeof performance === "undefined") return fn();
  const start = performance.now();
  const out = fn();
  const done = (val: T) => {
    const dur = performance.now() - start;
    if (dur >= SLOW_QUERY_MS) record(`slow.${name}`, dur);
    return val;
  };
  if (out && typeof (out as unknown as Promise<T>).then === "function") {
    return (out as unknown as Promise<T>).then(done) as unknown as T;
  }
  return done(out);
}