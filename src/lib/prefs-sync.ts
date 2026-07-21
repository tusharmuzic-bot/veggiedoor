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
  return { sfx: getSfxPrefs(), notif: getNotifPrefs(), updatedAt: Date.now() };
}

async function push(): Promise<void> {
  if (!currentUserId) return;
  const snap = snapshot();
  const serialized = JSON.stringify(snap);
  if (serialized === lastPushed) return;
  lastPushed = serialized;
  try { await supabase.auth.updateUser({ data: { [META_KEY]: snap } }); }
  catch { /* offline / unauth — retry on next change */ }
}

function schedulePush(): void {
  if (applyingRemote || !currentUserId) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { void push(); }, DEBOUNCE_MS);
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
    if (event === "SIGNED_OUT") { currentUserId = null; lastPushed = ""; return; }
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
  // Fallback: listen to storage events (other tabs) + poll every 1.5s for
  // in-tab changes. Cheap and avoids adding a subscribe API to each store.
  const onStorage = (e: StorageEvent) => {
    if (e.key === "veggiedoor.sfx.v1" || e.key === "veggiedoor.admin.notif-prefs.v1") fn();
  };
  window.addEventListener("storage", onStorage);
  let last = JSON.stringify(snapshot());
  const iv = setInterval(() => {
    const cur = JSON.stringify(snapshot());
    if (cur !== last) { last = cur; fn(); }
  }, 1500);
  return () => { window.removeEventListener("storage", onStorage); clearInterval(iv); };
}