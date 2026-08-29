// Client-side runtime error reporter. Captures window errors, unhandled
// promise rejections and React error-boundary failures, then forwards them to
// the server sink (public.error_events) for triage in /admin/errors.
//
// Guardrails: install-once, per-session dedupe by fingerprint, hard cap on
// events per session, and total silence on its own failures.

import { reportClientError } from "./error-reporting.functions";

const MAX_EVENTS_PER_SESSION = 20;
const seen = new Set<string>();
let sent = 0;
let installed = false;

export const RELEASE =
  (import.meta.env?.VITE_APP_RELEASE as string | undefined) ?? import.meta.env?.MODE ?? "unknown";

function key(message: string, stack?: string) {
  return `${message}::${(stack ?? "").split("\n").slice(0, 2).join("|")}`;
}

function isIgnorable(message: string): boolean {
  return (
    // Chunk churn after a deploy — the PWA update prompt already handles it.
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message) ||
    // Benign layout observer noise fired by some browsers.
    /ResizeObserver loop/i.test(message) ||
    // Extension / cross-origin scripts we cannot act on.
    message === "Script error."
  );
}

async function currentUserId(): Promise<string | undefined> {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id;
  } catch {
    return undefined;
  }
}

export async function captureClientError(
  error: unknown,
  options: { mechanism?: string; context?: Record<string, unknown> } = {},
): Promise<void> {
  if (typeof window === "undefined") return;
  const err = error instanceof Error ? error : new Error(String(error));
  const message = err.message || String(error);
  if (!message || isIgnorable(message)) return;

  const k = key(message, err.stack);
  if (seen.has(k) || sent >= MAX_EVENTS_PER_SESSION) return;
  seen.add(k);
  sent++;

  try {
    // Upload the rolling replay buffer first so the error row can point at it.
    let replayId: string | undefined;
    let vitals: Record<string, number> = {};
    try {
      const [{ flushReplayForError }, { currentVitalsSnapshot }] = await Promise.all([
        import("./session-replay"),
        import("./web-vitals-client"),
      ]);
      vitals = currentVitalsSnapshot();
      replayId = await flushReplayForError();
    } catch {
      // Replay/vitals are optional context, never a reason to drop the report.
    }

    await reportClientError({
      data: {
        message,
        stack: err.stack,
        route: window.location.pathname + window.location.search,
        mechanism: options.mechanism ?? "manual",
        release: RELEASE,
        userAgent: navigator.userAgent,
        userId: await currentUserId(),
        replayId,
        context: { ...(options.context ?? {}), vitals },
      },
    });
  } catch {
    // Reporting must never surface a second error to the user.
  }
}

export function installClientErrorReporting(): () => void {
  if (typeof window === "undefined" || installed) return () => {};
  installed = true;

  const onError = (event: ErrorEvent) => {
    void captureClientError(event.error ?? event.message, {
      mechanism: "onerror",
      context: { filename: event.filename, lineno: event.lineno, colno: event.colno },
    });
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    void captureClientError(event.reason, { mechanism: "unhandledrejection" });
  };

  // Resource errors (broken <img>) do not bubble, so they need the capture
  // phase. Every failed image is reported with the record it belongs to.
  const onResourceError = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (!target || target.tagName !== "IMG") return;
    const img = target as HTMLImageElement;
    // `data-image-silent` marks intentional fallback chains (SmartImage
    // re-signing) that report themselves once every attempt is exhausted.
    if (img.dataset.imageSilent === "true") return;
    void (async () => {
      const { reportImageFailure, contextFromElement } = await import("./image-health");
      reportImageFailure(img.currentSrc || img.src, contextFromElement(img));
    })();
  };

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  window.addEventListener("error", onResourceError, true);

  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    window.removeEventListener("error", onResourceError, true);
    installed = false;
  };
}
