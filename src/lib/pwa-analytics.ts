/**
 * Lightweight analytics + error logging for the PWA update lifecycle.
 *
 * Events are stored in a bounded ring buffer in localStorage so support
 * can grep them in the browser. When `window.gtag` (or a compatible
 * `plausible`/`umami` global) is present, events are also forwarded.
 *
 * This file intentionally avoids depending on any analytics SDK — the
 * project may add one later, and until then the localStorage log is the
 * source of truth for triaging mobile update failures.
 */

export type PwaEvent =
  | "pwa_register_start"
  | "pwa_register_success"
  | "pwa_register_failed"
  | "pwa_update_available"
  | "pwa_update_dismissed"
  | "pwa_update_accepted"
  | "pwa_update_reload_failed"
  | "pwa_offline_ready"
  | "pwa_sync_failed";

type LogRow = { ts: number; event: PwaEvent; data?: Record<string, unknown> };

const KEY = "veggiedoor:pwa-log";
const MAX_ROWS = 40;

type GtagFn = (...args: unknown[]) => void;

function push(row: LogRow) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(KEY);
    const arr = raw ? (JSON.parse(raw) as LogRow[]) : [];
    arr.push(row);
    while (arr.length > MAX_ROWS) arr.shift();
    window.localStorage.setItem(KEY, JSON.stringify(arr));
  } catch {
    /* quota — silent */
  }
}

export function trackPwa(event: PwaEvent, data?: Record<string, unknown>) {
  const row: LogRow = { ts: Date.now(), event, data };
  push(row);
  // Console breadcrumb aids remote debugging on mobile Safari.
  // eslint-disable-next-line no-console
  console.info("[pwa]", event, data ?? {});
  try {
    const w = window as unknown as { gtag?: GtagFn };
    w.gtag?.("event", event, { event_category: "pwa", ...data });
  } catch {
    /* silent */
  }
}

export function readPwaLog(): LogRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LogRow[]) : [];
  } catch {
    return [];
  }
}