// Thin wrapper around navigator.vibrate that respects the user's SFX
// haptics toggle. Non-essential taps (e.g. plain button clicks) are
// suppressed under reduced-motion mode; critical alerts still fire.
import { getSfxPrefs } from "@/lib/sfx";

export type HapticKind = "tap" | "success" | "warning" | "error" | "notify" | "celebrate";

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  success: [15, 40, 15],
  warning: [25, 60, 25],
  error: [40, 60, 40, 60, 40],
  notify: [12, 40, 12],
  celebrate: [20, 40, 20, 40, 60],
};

const ESSENTIAL: Record<HapticKind, boolean> = {
  tap: false, notify: false,
  success: true, warning: true, error: true, celebrate: true,
};

export function vibrate(kind: HapticKind): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  const prefs = getSfxPrefs();
  if (!prefs.haptics) return;
  if (prefs.reducedMotion && !ESSENTIAL[kind]) return;
  try { navigator.vibrate(PATTERNS[kind]); } catch { /* unsupported */ }
}