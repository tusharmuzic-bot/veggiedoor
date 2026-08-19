// Client-side telemetry for the CMS realtime sync pipeline.
//
// realtime-cache.ts records channel status, invalidations, and errors
// into this tiny in-memory bus. The Sync Health dashboard subscribes.
// Nothing is persisted server-side — this reflects the current tab's
// live view of the sync pipeline.

export type SyncEventKind =
  | "channel-status"
  | "invalidation"
  | "broadcast"
  | "focus-refetch"
  | "error";

export type SyncEvent = {
  id: string;
  kind: SyncEventKind;
  at: number;
  table?: string;
  message: string;
  detail?: string;
};

export type ChannelStatus = "idle" | "connecting" | "subscribed" | "closed" | "errored";

type State = {
  status: ChannelStatus;
  lastEventAt: number | null;
  lastInvalidationAt: number | null;
  lastWriteAt: number | null;
  events: SyncEvent[];
  errorCount: number;
};

const MAX_EVENTS = 100;
const state: State = {
  status: "idle",
  lastEventAt: null,
  lastInvalidationAt: null,
  lastWriteAt: null,
  events: [],
  errorCount: 0,
};

const listeners = new Set<() => void>();
// Cached immutable snapshot returned by `snapshot()`. Must be a stable
// reference between mutations — otherwise `useSyncExternalStore` sees a
// new object on every render and loops (React error #185).
let cachedSnapshot: State = { ...state, events: state.events.slice() };

// --- Render-loop / snapshot-churn detector ---------------------------------
// If `emit()` fires more than LOOP_THRESHOLD times inside LOOP_WINDOW_MS we
// consider it a render loop (typically caused by an unstable snapshot
// reference or an accidental setState-in-render). We log to the console and
// record it via `recordError` so the Sync Health dashboard surfaces it.
const LOOP_WINDOW_MS = 1000;
const LOOP_THRESHOLD = 50;
let emitTimestamps: number[] = [];
let loopDetections = 0;
let lastLoopAt: number | null = null;
let peakEmitsPerSec = 0;
let loopReportedAt = 0;

function trackEmitForLoop() {
  const now = Date.now();
  emitTimestamps.push(now);
  const cutoff = now - LOOP_WINDOW_MS;
  while (emitTimestamps.length && emitTimestamps[0] < cutoff) emitTimestamps.shift();
  if (emitTimestamps.length > peakEmitsPerSec) peakEmitsPerSec = emitTimestamps.length;
  if (emitTimestamps.length >= LOOP_THRESHOLD && now - loopReportedAt > 5000) {
    loopReportedAt = now;
    loopDetections += 1;
    lastLoopAt = now;
    const rate = emitTimestamps.length;
    console.error(
      `[sync-health] Snapshot churn detected: ${rate} emits in ${LOOP_WINDOW_MS}ms (possible React #185 loop).`,
    );
    // Record without recursing through trackEmitForLoop.
    const entry: SyncEvent = {
      id: crypto.randomUUID(),
      at: now,
      kind: "error",
      message: "Sync-health widget snapshot churn detected",
      detail: `${rate} snapshot changes within ${LOOP_WINDOW_MS}ms (threshold ${LOOP_THRESHOLD}).`,
    };
    state.events.unshift(entry);
    if (state.events.length > MAX_EVENTS) state.events.length = MAX_EVENTS;
    state.errorCount += 1;
    state.lastEventAt = now;
  }
}

const emit = () => {
  cachedSnapshot = { ...state, events: state.events.slice() };
  trackEmitForLoop();
  listeners.forEach((l) => l());
};

function push(ev: Omit<SyncEvent, "id" | "at">) {
  const entry: SyncEvent = { ...ev, id: crypto.randomUUID(), at: Date.now() };
  state.events.unshift(entry);
  if (state.events.length > MAX_EVENTS) state.events.length = MAX_EVENTS;
  state.lastEventAt = entry.at;
  if (entry.kind === "invalidation" || entry.kind === "broadcast") {
    state.lastInvalidationAt = entry.at;
    if (entry.kind === "invalidation") state.lastWriteAt = entry.at;
  }
  if (entry.kind === "error") state.errorCount += 1;
  emit();
}

export const syncHealth = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  snapshot(): State {
    return cachedSnapshot;
  },
  setStatus(status: ChannelStatus, message?: string) {
    if (state.status === status) return;
    state.status = status;
    push({ kind: "channel-status", message: message ?? `Channel ${status}` });
  },
  recordInvalidation(table: string) {
    push({ kind: "invalidation", table, message: `Row change in ${table}` });
  },
  recordBroadcast(table: string) {
    push({ kind: "broadcast", table, message: `Broadcast: ${table}` });
  },
  recordFocusRefetch() {
    push({ kind: "focus-refetch", message: "Window refocus refetch" });
  },
  recordError(message: string, detail?: string) {
    push({ kind: "error", message, detail });
  },
  markWrite() {
    state.lastWriteAt = Date.now();
    emit();
  },
  recordDesync(message: string, detail: string) {
    push({ kind: "error", message, detail });
  },
  clear() {
    state.events = [];
    state.errorCount = 0;
    emit();
  },
};

export function getLoopMetrics() {
  return {
    loopDetections,
    lastLoopAt,
    peakEmitsPerSec,
    currentEmitsInWindow: emitTimestamps.length,
    windowMs: LOOP_WINDOW_MS,
    threshold: LOOP_THRESHOLD,
  };
}

// Test-only reset. Not exported through a barrel; safe no-op in prod.
export function __resetSyncHealthForTests() {
  state.status = "idle";
  state.lastEventAt = null;
  state.lastInvalidationAt = null;
  state.lastWriteAt = null;
  state.events = [];
  state.errorCount = 0;
  emitTimestamps = [];
  loopDetections = 0;
  lastLoopAt = null;
  peakEmitsPerSec = 0;
  loopReportedAt = 0;
  cachedSnapshot = { ...state, events: [] };
}

import { useSyncExternalStore } from "react";

export function useSyncHealth() {
  return useSyncExternalStore(
    (cb) => syncHealth.subscribe(cb),
    () => syncHealth.snapshot(),
    () => syncHealth.snapshot(),
  );
}
