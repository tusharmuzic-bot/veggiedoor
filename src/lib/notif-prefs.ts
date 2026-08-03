// Persisted toggles for admin notifications. Each background source
// (media variant jobs, scheduled CSV imports, generic system) can be
// silenced independently for toasts vs. the bell inbox.

import { useSyncExternalStore } from "react";
import type { AdminNotif } from "@/lib/admin-notifications";

export type NotifSource = AdminNotif["source"];
type Channel = "toast" | "bell";
type Prefs = Record<NotifSource, Record<Channel, boolean>>;

const KEY = "veggiedoor.admin.notif-prefs.v1";
const DEFAULT: Prefs = {
  "media-job": { toast: true, bell: true },
  "scheduled-import": { toast: true, bell: true },
  system: { toast: true, bell: true },
};

function load(): Prefs {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      "media-job": { ...DEFAULT["media-job"], ...(parsed["media-job"] ?? {}) },
      "scheduled-import": { ...DEFAULT["scheduled-import"], ...(parsed["scheduled-import"] ?? {}) },
      system: { ...DEFAULT["system"], ...(parsed["system"] ?? {}) },
    };
  } catch {
    return DEFAULT;
  }
}

let prefs: Prefs = load();
const listeners = new Set<() => void>();
function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* quota */
  }
}
function emit(): void {
  prefs = { ...prefs };
  persist();
  listeners.forEach((l) => l());
}

export function getNotifPrefs(): Prefs {
  return prefs;
}
export function isChannelEnabled(source: NotifSource, channel: Channel): boolean {
  return prefs[source][channel];
}
export function setChannelEnabled(source: NotifSource, channel: Channel, enabled: boolean): void {
  prefs = { ...prefs, [source]: { ...prefs[source], [channel]: enabled } };
  emit();
}

export function useNotifPrefs(): Prefs {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => prefs,
    () => prefs,
  );
}

export const SOURCE_LABELS: Record<NotifSource, string> = {
  "media-job": "Media variant jobs",
  "scheduled-import": "Scheduled CSV imports",
  system: "System messages",
};
