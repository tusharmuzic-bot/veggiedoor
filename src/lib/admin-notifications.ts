import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { isChannelEnabled } from "@/lib/notif-prefs";
import { playSfx } from "@/lib/sfx";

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
};

const KEY = "veggiedoor.admin.notifs.v1";
let items: AdminNotif[] = load();
const listeners = new Set<() => void>();

function load(): AdminNotif[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AdminNotif[]) : [];
  } catch { return []; }
}
function persist(): void {
  if (typeof window === "undefined") return;
  try { sessionStorage.setItem(KEY, JSON.stringify(items.slice(0, 50))); } catch { /* quota */ }
}
function emit(): void { items = [...items]; persist(); listeners.forEach((l) => l()); }

export function useAdminNotifications(): AdminNotif[] {
  return useSyncExternalStore(
    (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    () => items,
    () => items,
  );
}

export function notify(input: Omit<AdminNotif, "id" | "createdAt" | "read"> & { silent?: boolean }): void {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `n-${Date.now()}-${Math.random()}`;
  const n: AdminNotif = { id, createdAt: Date.now(), read: false, kind: input.kind, title: input.title, detail: input.detail, source: input.source };
  if (isChannelEnabled(n.source, "bell")) {
    items = [n, ...items].slice(0, 50);
    emit();
  }
  if (input.silent) return;
  if (!isChannelEnabled(n.source, "toast")) return;
  const msg = input.detail ? { description: input.detail } : undefined;
  if (input.kind === "success") { toast.success(input.title, msg); playSfx("success"); }
  else if (input.kind === "error") { toast.error(input.title, msg); playSfx("error"); }
  else if (input.kind === "warning") { toast.warning(input.title, msg); playSfx("notify"); }
  else { toast(input.title, msg); playSfx("notify"); }
}

export function markAllRead(): void {
  items = items.map((i) => (i.read ? i : { ...i, read: true }));
  emit();
}
export function clearNotifications(): void { items = []; emit(); }
export function dismissNotification(id: string): void { items = items.filter((i) => i.id !== id); emit(); }