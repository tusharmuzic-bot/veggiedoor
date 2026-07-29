// Lightweight session replay for client-side crashes.
//
// rrweb records the DOM into a rolling in-memory buffer (last ~60s / 800
// events). Nothing is uploaded during normal browsing — the buffer is only
// flushed to the server when an uncaught error is captured, so admins can
// replay the exact steps that led to a crash and nothing else.
//
// Privacy: all inputs are masked at record time (`maskAllInputs`), and
// elements marked with `data-no-replay` / `.rr-block` are blocked entirely.

import { RELEASE } from "./client-error-reporting";
import { saveSessionReplay } from "./session-replay.functions";

const MAX_EVENTS = 800;
const MAX_AGE_MS = 60_000;
const MAX_UPLOADS_PER_SESSION = 3;

type RRWebEvent = { timestamp: number; type: number } & Record<string, unknown>;

let buffer: RRWebEvent[] = [];
let stopRecording: (() => void) | undefined;
let uploads = 0;
let sessionId = "";

export function getReplaySessionId(): string {
  if (sessionId) return sessionId;
  if (typeof window === "undefined") return "ssr";
  const KEY = "vd.replay.session";
  sessionId =
    window.sessionStorage?.getItem(KEY) ??
    (globalThis.crypto?.randomUUID?.() ?? String(Date.now()));
  try {
    window.sessionStorage?.setItem(KEY, sessionId);
  } catch {
    // Private mode — an in-memory id is fine.
  }
  return sessionId;
}

function prune() {
  const cutoff = Date.now() - MAX_AGE_MS;
  // Always keep the most recent full-snapshot so the replay can be rebuilt.
  const lastSnapshot = buffer.map((e) => e.type).lastIndexOf(2);
  const keepFrom = Math.max(0, lastSnapshot);
  buffer = buffer.filter((e, i) => i >= keepFrom || e.timestamp >= cutoff);
  if (buffer.length > MAX_EVENTS) buffer = buffer.slice(-MAX_EVENTS);
}

export function installSessionReplay(): () => void {
  if (typeof window === "undefined" || stopRecording) return () => {};

  void (async () => {
    try {
      const { record } = await import("rrweb");
      stopRecording =
        record({
          emit(event) {
            buffer.push(event as unknown as RRWebEvent);
            prune();
          },
          maskAllInputs: true,
          blockClass: "rr-block",
          blockSelector: "[data-no-replay]",
          maskTextSelector: "[data-mask-replay]",
          sampling: { mousemove: 100, scroll: 200, media: 1000 },
          recordCanvas: false,
          collectFonts: false,
        }) ?? undefined;
    } catch {
      // Replay is best-effort; never block the app.
    }
  })();

  return () => {
    stopRecording?.();
    stopRecording = undefined;
    buffer = [];
  };
}

/**
 * Uploads the current buffer and returns the replay id to attach to the error
 * event, or undefined when replay is unavailable / capped.
 */
export async function flushReplayForError(fingerprintHint?: string): Promise<string | undefined> {
  if (typeof window === "undefined") return undefined;
  if (buffer.length < 2 || uploads >= MAX_UPLOADS_PER_SESSION) return undefined;
  uploads++;

  const events = buffer.slice();
  const duration = events[events.length - 1].timestamp - events[0].timestamp;
  try {
    const res = await saveSessionReplay({
      data: {
        sessionId: getReplaySessionId(),
        route: window.location.pathname + window.location.search,
        release: RELEASE,
        userAgent: navigator.userAgent,
        fingerprint: fingerprintHint,
        durationMs: Math.max(0, Math.round(duration)),
        events: events as unknown as Array<Record<string, unknown>>,
      },
    });
    return res?.id;
  } catch {
    return undefined;
  }
}