/**
 * Offline mutation queue for cart / address writes.
 *
 * Mutations that fail while offline (or that are enqueued while
 * `navigator.onLine === false`) are persisted to localStorage as opaque
 * envelopes. A single flusher listens for the `online` event and drains
 * the queue in insertion order, invoking a handler registered per `kind`.
 *
 * The store is intentionally dumb: it does not know how to talk to
 * Supabase directly. Callers register a handler with `registerSyncHandler`
 * and enqueue via `enqueueMutation`. This keeps auth and RLS scoping in
 * the calling code.
 */

export type QueuedMutation = {
  id: string;
  kind: string;
  payload: unknown;
  createdAt: number;
  attempts: number;
};

type Handler = (payload: unknown) => Promise<void>;

const STORAGE_KEY = "veggiedoor:sync-queue";
const MAX_ATTEMPTS = 8;
const handlers = new Map<string, Handler>();
let flushing = false;
let listenerBound = false;

function safeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readAll(): QueuedMutation[] {
  const s = safeStorage();
  if (!s) return [];
  try {
    const raw = s.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedMutation[]) : [];
  } catch {
    return [];
  }
}

function writeAll(items: QueuedMutation[]) {
  const s = safeStorage();
  if (!s) return;
  try {
    s.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* quota — silent */
  }
}

export function pendingSyncCount(): number {
  return readAll().length;
}

export function registerSyncHandler(kind: string, handler: Handler) {
  handlers.set(kind, handler);
  ensureOnlineListener();
  // Kick a flush immediately in case items are already queued when the
  // handler comes online (e.g. after a page reload).
  if (typeof navigator === "undefined" || navigator.onLine) {
    void flushQueue();
  }
}

export function unregisterSyncHandler(kind: string) {
  handlers.delete(kind);
}

export async function enqueueMutation(kind: string, payload: unknown): Promise<void> {
  const items = readAll();
  const entry: QueuedMutation = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    payload,
    createdAt: Date.now(),
    attempts: 0,
  };
  items.push(entry);
  writeAll(items);
  window.dispatchEvent(
    new CustomEvent("veggiedoor:sync-updated", { detail: { count: items.length } }),
  );
  if (typeof navigator !== "undefined" && navigator.onLine) await flushQueue();
}

export async function flushQueue(): Promise<void> {
  if (flushing) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  flushing = true;
  try {
    let items = readAll();
    const remaining: QueuedMutation[] = [];
    for (const item of items) {
      const handler = handlers.get(item.kind);
      if (!handler) {
        remaining.push(item); // no handler yet — keep for later
        continue;
      }
      try {
        await handler(item.payload);
      } catch (err) {
        item.attempts += 1;
        if (item.attempts < MAX_ATTEMPTS) {
          remaining.push(item);
        } else {
          // Drop after too many failures; surface via event for logging.
          window.dispatchEvent(
            new CustomEvent("veggiedoor:sync-failed", {
              detail: { kind: item.kind, error: (err as Error)?.message ?? "unknown" },
            }),
          );
        }
      }
    }
    items = remaining;
    writeAll(items);
    window.dispatchEvent(
      new CustomEvent("veggiedoor:sync-updated", { detail: { count: items.length } }),
    );
  } finally {
    flushing = false;
  }
}

function ensureOnlineListener() {
  if (listenerBound || typeof window === "undefined") return;
  listenerBound = true;
  window.addEventListener("online", () => {
    void flushQueue();
  });
  // Also flush when the tab becomes visible again — the `online` event is
  // fired inconsistently on mobile browsers after resume.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flushQueue();
  });
}
