import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { isChannelEnabled } from "@/lib/notif-prefs";
import { playSfx } from "@/lib/sfx";
import { vibrate } from "@/lib/haptics";

/**
 * Lightweight in-memory notification center for admin background work
 * (media variant jobs, scheduled CSV imports). Each `notify()` call both
 * fires a Sonner toast AND pushes into an unread list that the header
 * bell surfaces. Persists to sessionStorage so a route change doesn't
 * lose recent history within the same tab.
 */
export type AdminNotifKind = "success" | "error" | "info" | "warning";
export type AdminNotif = {
  id: string;
  kind: AdminNotifKind;
  title: string;
  detail?: string;
  source: "media-job" | "scheduled-import" | "system";
  createdAt: number;
  read: boolean;
  /** Present when repeat entries within the throttle window are coalesced. */
  count?: number;
};

const KEY = "veggiedoor.admin.notifs.v1";
let items: AdminNotif[] = load();
const listeners = new Set<() => void>();

// Throttle repeated notifications from the same source+title so a
// retry loop (e.g. a media job flapping every second) can't spam the
// bell inbox or bury the toast stack. Coalesces into the most recent
// entry within the window and bumps a `count` badge instead.
const THROTTLE_MS = 4000;
const lastEmit = new Map<string, number>();
function throttleKey(source: string, title: string): string {
  return `${source}::${title}`;
}

function load(): AdminNotif[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AdminNotif[]) : [];
  } catch {
    return [];
  }
}
function persist(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    /* quota */
  }
}
function emit(): void {
  items = [...items];
  persist();
  listeners.forEach((l) => l());
}

export function useAdminNotifications(): AdminNotif[] {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => items,
    () => items,
  );
}

export function notify(
  input: Omit<AdminNotif, "id" | "createdAt" | "read"> & { silent?: boolean },
): void {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `n-${Date.now()}-${Math.random()}`;
  const now = Date.now();
  const key = throttleKey(input.source, input.title);
  const prev = lastEmit.get(key) ?? 0;
  const throttled = now - prev < THROTTLE_MS;
  lastEmit.set(key, now);

  const n: AdminNotif = {
    id,
    createdAt: now,
    read: false,
    kind: input.kind,
    title: input.title,
    detail: input.detail,
    source: input.source,
  };
  if (isChannelEnabled(n.source, "bell")) {
    if (throttled) {
      // Coalesce: bump the most recent matching entry with a repeat count.
      const idx = items.findIndex((i) => i.source === n.source && i.title === n.title);
      if (idx >= 0) {
        const existing = items[idx];
        const count = (existing.count ?? 1) + 1;
        items = [
          { ...existing, count, detail: n.detail ?? existing.detail, createdAt: now, read: false },
          ...items.filter((_, i) => i !== idx),
        ];
        emit();
      } else {
        items = [n, ...items].slice(0, 50);
        emit();
      }
    } else {
      items = [n, ...items].slice(0, 50);
      emit();
      // Only fire haptics on the leading edge, not on every throttled repeat.
      if (input.kind === "error") vibrate("error", "bell");
      else if (input.kind === "warning") vibrate("warning", "bell");
      else vibrate("notify", "bell");
    }
  }
  if (input.silent) return;
  if (throttled) return;
  if (!isChannelEnabled(n.source, "toast")) return;
  const msg = input.detail ? { description: input.detail } : undefined;
  if (input.kind === "success") {
    toast.success(input.title, msg);
    playSfx("success");
  } else if (input.kind === "error") {
    toast.error(input.title, msg);
    playSfx("error");
  } else if (input.kind === "warning") {
    toast.warning(input.title, msg);
    playSfx("notify");
  } else {
    toast(input.title, msg);
    playSfx("notify");
  }
}

export function markAllRead(): void {
  items = items.map((i) => (i.read ? i : { ...i, read: true }));
  emit();
}
export function clearNotifications(): void {
  items = [];
  emit();
}
export function dismissNotification(id: string): void {
  items = items.filter((i) => i.id !== id);
  emit();
}
export function markNotificationRead(id: string): void {
  items = items.map((i) => (i.id === id ? { ...i, read: true } : i));
  emit();
}
