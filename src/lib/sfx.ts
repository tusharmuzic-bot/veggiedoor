// Lightweight WebAudio SFX engine — no assets, no network cost.
// Sounds are synthesized on demand from short oscillator envelopes so the
// site works offline and every click stays snappy. Volume + enabled state
// persist to localStorage so the user's choice sticks across sessions.

import { useSyncExternalStore } from "react";

export type SfxName =
  | "click" // any button tap
  | "add" // add-to-cart / add-to-wishlist
  | "success" // form save, order placed
  | "error" // failed action
  | "notify" // notification bell alert
  | "checkout"; // order confirmation (celebratory)

// `reducedMotion` silences non-essential ambient SFX (click, add, notify)
// while keeping critical alerts (error, success, checkout) audible so
// accessibility mode never hides confirmations. `haptics` opts into
// vibration on capable devices for the same critical alerts.
type Prefs = {
  enabled: boolean;
  volume: number;
  reducedMotion: boolean;
  haptics: boolean;
  /** Per-action enable — if false the sound is silenced even when master is on. */
  actions: Record<SfxName, boolean>;
  /** Optional custom sound URLs uploaded via the CMS. If set, the URL plays
   *  instead of the synthesized recipe. */
  customUrls: Partial<Record<SfxName, string>>;
};
const KEY = "veggiedoor.sfx.v1";
const DEFAULT_ACTIONS: Record<SfxName, boolean> = {
  click: true,
  add: true,
  success: true,
  error: true,
  notify: true,
  checkout: true,
};
const DEFAULT: Prefs = {
  enabled: true,
  volume: 0.4,
  reducedMotion: false,
  haptics: true,
  actions: { ...DEFAULT_ACTIONS },
  customUrls: {},
};

const ESSENTIAL: Record<SfxName, boolean> = {
  click: false,
  add: false,
  notify: false,
  success: true,
  error: true,
  checkout: true,
};

function load(): Prefs {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const p = JSON.parse(raw) as Partial<Prefs>;
    return {
      enabled: p.enabled ?? DEFAULT.enabled,
      volume: typeof p.volume === "number" ? p.volume : DEFAULT.volume,
      reducedMotion: p.reducedMotion ?? DEFAULT.reducedMotion,
      haptics: p.haptics ?? DEFAULT.haptics,
      actions: { ...DEFAULT_ACTIONS, ...(p.actions ?? {}) },
      customUrls: { ...(p.customUrls ?? {}) },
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
    /* ignore quota */
  }
}
function emit(): void {
  prefs = { ...prefs };
  persist();
  listeners.forEach((l) => l());
}

export function getSfxPrefs(): Prefs {
  return prefs;
}
export function setSfxEnabled(enabled: boolean): void {
  prefs = { ...prefs, enabled };
  emit();
}
export function setSfxVolume(v: number): void {
  prefs = { ...prefs, volume: Math.max(0, Math.min(1, v)) };
  emit();
}
export function setSfxReducedMotion(reducedMotion: boolean): void {
  prefs = { ...prefs, reducedMotion };
  emit();
}
export function setSfxHaptics(haptics: boolean): void {
  prefs = { ...prefs, haptics };
  emit();
}
export function setSfxAction(name: SfxName, on: boolean): void {
  prefs = { ...prefs, actions: { ...prefs.actions, [name]: on } };
  emit();
}
export function setSfxCustomUrl(name: SfxName, url: string | null): void {
  const next = { ...prefs.customUrls };
  if (url) next[name] = url;
  else delete next[name];
  prefs = { ...prefs, customUrls: next };
  emit();
}
/** Merge a remote prefs snapshot (e.g. from the user's cloud profile). */
export function mergeSfxPrefs(patch: Partial<Prefs>): void {
  prefs = {
    enabled: patch.enabled ?? prefs.enabled,
    volume:
      typeof patch.volume === "number" ? Math.max(0, Math.min(1, patch.volume)) : prefs.volume,
    reducedMotion: patch.reducedMotion ?? prefs.reducedMotion,
    haptics: patch.haptics ?? prefs.haptics,
    actions: { ...prefs.actions, ...(patch.actions ?? {}) },
    customUrls: { ...prefs.customUrls, ...(patch.customUrls ?? {}) },
  };
  emit();
}

export function useSfxPrefs(): Prefs {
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

let ctx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

type Blip = {
  freq: number;
  type?: OscillatorType;
  dur: number;
  gain?: number;
  delay?: number;
  slideTo?: number;
};

const RECIPES: Record<SfxName, Blip[]> = {
  click: [{ freq: 620, type: "triangle", dur: 0.05, gain: 0.35 }],
  add: [
    { freq: 520, type: "sine", dur: 0.07, gain: 0.5 },
    { freq: 780, type: "sine", dur: 0.09, gain: 0.5, delay: 0.05 },
  ],
  success: [
    { freq: 660, type: "sine", dur: 0.09, gain: 0.5 },
    { freq: 880, type: "sine", dur: 0.14, gain: 0.55, delay: 0.08 },
  ],
  error: [{ freq: 260, type: "sawtooth", dur: 0.16, gain: 0.35, slideTo: 180 }],
  notify: [
    { freq: 880, type: "triangle", dur: 0.08, gain: 0.4 },
    { freq: 1180, type: "triangle", dur: 0.1, gain: 0.4, delay: 0.09 },
  ],
  checkout: [
    { freq: 523.25, type: "triangle", dur: 0.12, gain: 0.5 }, // C5
    { freq: 659.25, type: "triangle", dur: 0.12, gain: 0.5, delay: 0.11 }, // E5
    { freq: 783.99, type: "triangle", dur: 0.14, gain: 0.55, delay: 0.22 }, // G5
    { freq: 1046.5, type: "triangle", dur: 0.22, gain: 0.6, delay: 0.35 }, // C6
  ],
};

function playBlip(ac: AudioContext, b: Blip, master: number, when: number): void {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = b.type ?? "sine";
  osc.frequency.setValueAtTime(b.freq, when);
  if (typeof b.slideTo === "number")
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, b.slideTo), when + b.dur);
  const peak = (b.gain ?? 0.5) * master;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(peak, when + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, when + b.dur);
  osc.connect(g).connect(ac.destination);
  osc.start(when);
  osc.stop(when + b.dur + 0.02);
}

/** Play a named SFX. Silent no-op when disabled, when reduced-motion mode
 * suppresses non-essential cues, or before the first user gesture. */
export function playSfx(name: SfxName): void {
  if (!prefs.enabled) return;
  if (prefs.actions[name] === false) return;
  if (prefs.reducedMotion && !ESSENTIAL[name]) return;
  // Custom uploaded sound wins over the synthesized recipe.
  const custom = prefs.customUrls[name];
  if (custom) {
    try {
      const audio = new Audio(custom);
      audio.volume = prefs.volume;
      void audio.play().catch(() => {});
    } catch {
      /* ignore */
    }
    return;
  }
  const ac = getCtx();
  if (!ac) return;
  // Some browsers keep the context suspended until a gesture; resume() lazily.
  if (ac.state === "suspended") {
    void ac.resume().catch(() => {});
  }
  const now = ac.currentTime + 0.001;
  RECIPES[name].forEach((b) => playBlip(ac, b, prefs.volume, now + (b.delay ?? 0)));
}

/** Convenience for buttons: `<button onClick={onClickSfx(() => ...)}>`. */
export function onClickSfx<T extends (...a: never[]) => unknown>(
  handler?: T,
  sound: SfxName = "click",
): (...a: Parameters<T>) => void {
  return (...a) => {
    playSfx(sound);
    handler?.(...a);
  };
}
