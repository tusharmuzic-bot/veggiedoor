// Syncs the user's Sound & notification preferences to their Supabase
// auth `user_metadata` so choices persist across devices. Reads once on
// sign-in and pushes a debounced snapshot whenever local prefs change.
// user_metadata is a per-user JSON blob — no schema migration required.

import { supabase } from "@/integrations/supabase/client";
import { getSfxPrefs, mergeSfxPrefs } from "@/lib/sfx";
import { getNotifPrefs, setChannelEnabled } from "@/lib/notif-prefs";
import type { NotifSource } from "@/lib/notif-prefs";

const META_KEY = "veggiedoor_prefs";
const DEBOUNCE_MS = 900;

// Circuit breaker: if Supabase auth starts rate-limiting us (HTTP 429)
// we back off exponentially instead of hammering the endpoint. After
// MAX_FAILURES consecutive failures the breaker opens and blocks all
// pushes for BREAKER_COOLDOWN_MS. Any successful push resets the state.
const BASE_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 5 * 60_000;
const MAX_FAILURES = 5;
const BREAKER_COOLDOWN_MS = 15 * 60_000;

let failureCount = 0;
let nextAttemptAt = 0;
let breakerOpenUntil = 0;
let pendingWhileBackoff = false;

// --- Status observers ---
// External UI can subscribe to sync status so users see when their
// preference changes are delayed by the rate-limit circuit breaker,
// and can trigger a manual retry.
export type PrefsSyncStatus =
  | { state: "idle" }
  | { state: "backing_off"; retryAt: number; attempts: number }
  | { state: "breaker_open"; retryAt: number };

let currentStatus: PrefsSyncStatus = { state: "idle" };
const listeners = new Set<(s: PrefsSyncStatus) => void>();

function setStatus(next: PrefsSyncStatus) {
  currentStatus = next;
  listeners.forEach((l) => {
    try {
      l(next);
    } catch {
      /* noop */
    }
  });
}

export function getPrefsSyncStatus(): PrefsSyncStatus {
  return currentStatus;
}

export function subscribePrefsSyncStatus(fn: (s: PrefsSyncStatus) => void): () => void {
  listeners.add(fn);
  fn(currentStatus);
  return () => {
    listeners.delete(fn);
  };
}

/** User-initiated retry — resets the breaker/backoff and flushes now. */
export function retryPrefsSyncNow(): void {
  failureCount = 0;
  nextAttemptAt = 0;
  breakerOpenUntil = 0;
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = null;
  }
  setStatus({ state: "idle" });
  void push();
}

type Snapshot = {
  sfx?: ReturnType<typeof getSfxPrefs>;
  notif?: ReturnType<typeof getNotifPrefs>;
  updatedAt?: number;
};

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let lastPushed = "";
let applyingRemote = false;
let currentUserId: string | null = null;

function snapshot(): Snapshot {
  // Do NOT include a timestamp here — this snapshot is compared by
  // JSON equality to decide whether to push to Supabase. A per-call
  // Date.now() would change on every read and trigger an infinite
  // push loop (429 auth rate limit). Timestamp is added only at push.
  return { sfx: getSfxPrefs(), notif: getNotifPrefs() };
}

async function push(): Promise<void> {
  if (!currentUserId) return;
  const now = Date.now();
  if (breakerOpenUntil > now) return;
  if (nextAttemptAt > now) {
    // A backoff window is still open — remember there's pending work
    // and let the scheduled retry pick it up.
    pendingWhileBackoff = true;
    if (!pushTimer)
      pushTimer = setTimeout(() => {
        pushTimer = null;
        void push();
      }, nextAttemptAt - now);
    return;
  }
  const snap = snapshot();
  const serialized = JSON.stringify(snap);
  if (serialized === lastPushed) return;
  try {
    const { error } = await supabase.auth.updateUser({
      data: { [META_KEY]: { ...snap, updatedAt: Date.now() } },
    });
    if (error) throw error;
    lastPushed = serialized;
    failureCount = 0;
    nextAttemptAt = 0;
    setStatus({ state: "idle" });
  } catch (err) {
    const status = (err as { status?: number; code?: string } | null)?.status;
    const code = (err as { code?: string } | null)?.code;
    const rateLimited = status === 429 || code === "over_request_rate_limit";
    if (rateLimited) {
      failureCount += 1;
      if (failureCount >= MAX_FAILURES) {
        breakerOpenUntil = Date.now() + BREAKER_COOLDOWN_MS;
        failureCount = 0;
        nextAttemptAt = 0;
        setStatus({ state: "breaker_open", retryAt: breakerOpenUntil });
        return;
      }
      const wait = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** (failureCount - 1));
      nextAttemptAt = Date.now() + wait;
      pendingWhileBackoff = true;
      if (pushTimer) clearTimeout(pushTimer);
      pushTimer = setTimeout(() => {
        pushTimer = null;
        void push();
      }, wait);
      setStatus({ state: "backing_off", retryAt: nextAttemptAt, attempts: failureCount });
    }
    // Non-429 errors (offline/unauth) — silently drop; next real change reschedules.
  } finally {
    if (pendingWhileBackoff && Date.now() >= nextAttemptAt && breakerOpenUntil <= Date.now()) {
      pendingWhileBackoff = false;
    }
  }
}

function schedulePush(): void {
  if (applyingRemote || !currentUserId) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    void push();
  }, DEBOUNCE_MS);
}

function applyRemote(snap: Snapshot | undefined): void {
  if (!snap) return;
  applyingRemote = true;
  try {
    if (snap.sfx) mergeSfxPrefs(snap.sfx);
    if (snap.notif) {
      (Object.keys(snap.notif) as NotifSource[]).forEach((src) => {
        const row = snap.notif?.[src];
        if (!row) return;
        setChannelEnabled(src, "toast", row.toast);
        setChannelEnabled(src, "bell", row.bell);
      });
    }
    lastPushed = JSON.stringify(snapshot());
  } finally {
    applyingRemote = false;
  }
}

/** Wire prefs ↔ Supabase user_metadata. Returns an unsubscribe. */
export function initPrefsSync(): () => void {
  let mounted = true;
  const subs: Array<() => void> = [];

  // Subscribe to local store changes → debounced push.
  const sfxUnsub = subscribeStores(schedulePush);
  subs.push(sfxUnsub);

  void supabase.auth.getUser().then(({ data }) => {
    if (!mounted) return;
    currentUserId = data.user?.id ?? null;
    const remote = data.user?.user_metadata?.[META_KEY] as Snapshot | undefined;
    applyRemote(remote);
  });

  const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
      currentUserId = null;
      lastPushed = "";
      return;
    }
    if (event !== "SIGNED_IN" && event !== "USER_UPDATED" && event !== "INITIAL_SESSION") return;
    const nextId = session?.user?.id ?? null;
    if (nextId && nextId !== currentUserId) {
      currentUserId = nextId;
      const remote = session?.user?.user_metadata?.[META_KEY] as Snapshot | undefined;
      applyRemote(remote);
    }
  });

  return () => {
    mounted = false;
    if (pushTimer) clearTimeout(pushTimer);
    subs.forEach((u) => u());
    sub.subscription.unsubscribe();
  };
}

// Both stores use useSyncExternalStore-style listener sets, but they don't
// expose subscribe helpers directly. Poll their refs via micro-hooks by
// subscribing through their public `use*` selectors would require React —
// instead we listen via a lightweight shim that watches localStorage keys
// AND wraps a manual observer set on each setter call.
function subscribeStores(fn: () => void): () => void {
  // Listen to storage events (other tabs). In-tab changes rely on
  // explicit calls to the setters, which already dispatch a synthetic
  // storage event via the persist middleware. We intentionally do NOT
  // poll — a repeating snapshot compare would hammer Supabase auth
  // (HTTP 429) whenever the diff produced any noise.
  const onStorage = (e: StorageEvent) => {
    if (e.key === "veggiedoor.sfx.v1" || e.key === "veggiedoor.admin.notif-prefs.v1") fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
  };
}
