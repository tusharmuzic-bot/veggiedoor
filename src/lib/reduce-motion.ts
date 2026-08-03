// User-facing "Reduce motion" override for both the storefront and admin.
// Overrides the OS-level prefers-reduced-motion so users (and admins doing
// accessibility QA) can force reduced-motion on/off without changing OS
// settings. Persisted in localStorage; broadcast to other tabs.

import { useSyncExternalStore } from "react";

const KEY = "veggiedoor:reduce-motion";
export type ReduceMotionSetting = "system" | "on" | "off";
const listeners = new Set<() => void>();

function read(): ReduceMotionSetting {
  if (typeof window === "undefined") return "system";
  const v = window.localStorage.getItem(KEY);
  return v === "on" || v === "off" ? v : "system";
}

export function getReduceMotion(): ReduceMotionSetting {
  return read();
}

export function setReduceMotion(v: ReduceMotionSetting) {
  if (typeof window === "undefined") return;
  if (v === "system") window.localStorage.removeItem(KEY);
  else window.localStorage.setItem(KEY, v);
  window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  const wrapped = () => cb();
  listeners.add(wrapped);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) cb();
  };
  window.addEventListener?.("storage", onStorage);
  return () => {
    listeners.delete(wrapped);
    window.removeEventListener?.("storage", onStorage);
  };
}

export function useReduceMotion(): ReduceMotionSetting {
  return useSyncExternalStore(subscribe, read, () => "system");
}

/** Effective reduce-motion boolean given user override + system preference. */
export function resolveReduceMotion(override: ReduceMotionSetting, systemReduce: boolean): boolean {
  if (override === "on") return true;
  if (override === "off") return false;
  return systemReduce;
}
