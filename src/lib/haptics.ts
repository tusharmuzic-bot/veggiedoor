// Thin wrapper around navigator.vibrate that respects the user's SFX
// haptics toggle AND global admin-controlled haptic policy (per-scope
// toggles + intensity multiplier). Non-essential taps are suppressed
// under reduced-motion mode; critical alerts still fire.
import { useSyncExternalStore } from "react";
import { getSfxPrefs } from "@/lib/sfx";
import { supabase } from "@/integrations/supabase/client";

export type HapticKind = "tap" | "success" | "warning" | "error" | "notify" | "celebrate";
export type HapticScope = "ui" | "bell" | "order";

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  success: [15, 40, 15],
  warning: [25, 60, 25],
  error: [40, 60, 40, 60, 40],
  notify: [12, 40, 12],
  celebrate: [20, 40, 20, 40, 60],
};

const ESSENTIAL: Record<HapticKind, boolean> = {
  tap: false,
  notify: false,
  success: true,
  warning: true,
  error: true,
  celebrate: true,
};

// Admin-controlled global policy. Individual users cannot change this
// from the storefront; it is set from /admin/settings and persisted in
// the `site_settings` table under the key `haptics`.
export type HapticSettings = {
  /** 0 = off, 1 = normal, 2 = strong. Multiplies each pulse duration. */
  intensity: number;
  /** Fire vibration for admin notification-bell alerts. */
  bell: boolean;
  /** Fire vibration for the order confirmation celebration. */
  order: boolean;
};

export const DEFAULT_HAPTIC_SETTINGS: HapticSettings = { intensity: 1, bell: true, order: true };
const SETTINGS_KEY = "haptics";

let settings: HapticSettings = DEFAULT_HAPTIC_SETTINGS;
const listeners = new Set<() => void>();
function emit(): void {
  settings = { ...settings };
  listeners.forEach((l) => l());
}

export function getHapticSettings(): HapticSettings {
  return settings;
}
export function useHapticSettings(): HapticSettings {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => settings,
    () => settings,
  );
}

let loaded = false;
export async function loadHapticSettings(): Promise<void> {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const { data } = await supabase
      .from("site_settings" as never)
      .select("value")
      .eq("key", SETTINGS_KEY)
      .maybeSingle();
    const row = data as unknown as { value?: Partial<HapticSettings> } | null;
    if (row?.value) {
      settings = { ...DEFAULT_HAPTIC_SETTINGS, ...row.value };
      emit();
    }
  } catch {
    /* ignore — fall back to defaults */
  }
}

export async function saveHapticSettings(next: HapticSettings): Promise<void> {
  settings = { ...DEFAULT_HAPTIC_SETTINGS, ...next };
  emit();
  const { error } = await supabase
    .from("site_settings" as never)
    .upsert({ key: SETTINGS_KEY, value: settings as never, is_public: true as never } as never, {
      onConflict: "key",
    });
  if (error) throw error;
}

function scaledPattern(kind: HapticKind, intensity: number): number | number[] {
  const base = PATTERNS[kind];
  const mul = Math.max(0, intensity);
  if (mul === 0) return 0;
  if (typeof base === "number") return Math.round(base * mul);
  return base.map((n, i) => (i % 2 === 0 ? Math.round(n * mul) : n));
}

export function vibrate(kind: HapticKind, scope: HapticScope = "ui"): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  const prefs = getSfxPrefs();
  if (!prefs.haptics) return;
  if (prefs.reducedMotion && !ESSENTIAL[kind]) return;
  if (scope === "bell" && !settings.bell) return;
  if (scope === "order" && !settings.order) return;
  if (settings.intensity <= 0) return;
  try {
    navigator.vibrate(scaledPattern(kind, settings.intensity));
  } catch {
    /* unsupported */
  }
}
