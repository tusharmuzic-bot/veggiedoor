/**
 * QA debug instrumentation.
 *
 * Records a rolling buffer of network requests (fetch + XHR), console errors
 * and unhandled rejections so the in-app QA panel can show what the page
 * actually did. Opt-in only: nothing is patched unless QA mode is enabled
 * (`?qa=1` in the URL, or the `vd:qa-debug` localStorage flag).
 */

export type QaNetEntry = {
  id: number;
  method: string;
  url: string;
  status: number | null;
  ok: boolean | null;
  ms: number;
  startedAt: number;
  error?: string;
  responsePreview?: string;
  requestPreview?: string;
};

export type QaLogEntry = {
  id: number;
  level: "error" | "warn";
  text: string;
  at: number;
};

const MAX = 60;
const FLAG_KEY = "vd:qa-debug";

let installed = false;
let seq = 0;
const net: QaNetEntry[] = [];
const logs: QaLogEntry[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function subscribeQaDebug(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getQaNet(): QaNetEntry[] {
  return net;
}

export function getQaLogs(): QaLogEntry[] {
  return logs;
}

export function clearQaBuffers() {
  net.length = 0;
  logs.length = 0;
  emit();
}

function pushNet(entry: QaNetEntry) {
  net.unshift(entry);
  if (net.length > MAX) net.length = MAX;
  emit();
}

function pushLog(level: QaLogEntry["level"], text: string) {
  logs.unshift({ id: ++seq, level, text: text.slice(0, 2000), at: Date.now() });
  if (logs.length > MAX) logs.length = MAX;
  emit();
}

export function isQaEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("qa") === "1") {
      window.localStorage.setItem(FLAG_KEY, "1");
      return true;
    }
    if (params.get("qa") === "0") {
      window.localStorage.removeItem(FLAG_KEY);
      return false;
    }
    return window.localStorage.getItem(FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

export function setQaEnabled(on: boolean) {
  try {
    if (on) window.localStorage.setItem(FLAG_KEY, "1");
    else window.localStorage.removeItem(FLAG_KEY);
  } catch {
    /* storage unavailable */
  }
}

function preview(value: unknown): string | undefined {
  if (value == null) return undefined;
  try {
    const text = typeof value === "string" ? value : JSON.stringify(value);
    return text.slice(0, 600);
  } catch {
    return undefined;
  }
}

/** Patch fetch + console. Idempotent; returns a no-op teardown. */
export function installQaDebug(): () => void {
  if (installed || typeof window === "undefined") return () => {};
  installed = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const started = performance.now();
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = (
      init?.method ?? (input instanceof Request ? input.method : "GET")
    ).toUpperCase();
    const id = ++seq;
    try {
      const res = await originalFetch(input as RequestInfo, init);
      let responsePreview: string | undefined;
      try {
        const type = res.headers.get("content-type") ?? "";
        if (type.includes("json") || type.includes("text")) {
          responsePreview = preview(await res.clone().text());
        }
      } catch {
        /* body already consumed / opaque */
      }
      pushNet({
        id,
        method,
        url,
        status: res.status,
        ok: res.ok,
        ms: Math.round(performance.now() - started),
        startedAt: Date.now(),
        requestPreview: preview(init?.body as unknown),
        responsePreview,
      });
      return res;
    } catch (err) {
      pushNet({
        id,
        method,
        url,
        status: null,
        ok: false,
        ms: Math.round(performance.now() - started),
        startedAt: Date.now(),
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  };

  const originalError = console.error;
  const originalWarn = console.warn;
  console.error = (...args: unknown[]) => {
    pushLog("error", args.map((a) => (a instanceof Error ? a.message : String(a))).join(" "));
    originalError(...(args as []));
  };
  console.warn = (...args: unknown[]) => {
    pushLog("warn", args.map((a) => String(a)).join(" "));
    originalWarn(...(args as []));
  };

  const onError = (e: ErrorEvent) => pushLog("error", e.message);
  const onRejection = (e: PromiseRejectionEvent) =>
    pushLog("error", `Unhandled rejection: ${String(e.reason)}`);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  return () => {
    window.fetch = originalFetch;
    console.error = originalError;
    console.warn = originalWarn;
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    installed = false;
  };
}
