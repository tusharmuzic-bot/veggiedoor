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
const emit = () => {
  cachedSnapshot = { ...state, events: state.events.slice() };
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
  clear() {
    state.events = [];
    state.errorCount = 0;
    emit();
  },
};

import { useSyncExternalStore } from "react";

export function useSyncHealth() {
  return useSyncExternalStore(
    (cb) => syncHealth.subscribe(cb),
    () => syncHealth.snapshot(),
    () => syncHealth.snapshot(),
  );
}