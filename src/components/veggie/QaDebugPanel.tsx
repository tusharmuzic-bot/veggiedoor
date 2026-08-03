import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  clearQaBuffers,
  getQaLogs,
  getQaNet,
  installQaDebug,
  isQaEnabled,
  setQaEnabled,
  subscribeQaDebug,
} from "@/lib/qa-debug";

/**
 * Floating QA panel: session state, recent API calls and console errors.
 * Renders only when QA mode is on (`?qa=1` or the vd:qa-debug flag), so it
 * never appears for real customers.
 */
export function QaDebugPanel() {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"session" | "network" | "console">("session");
  const [session, setSession] = useState<Session | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!isQaEnabled()) return;
    setEnabled(true);
    return installQaDebug();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [enabled]);

  const subscribe = useCallback((cb: () => void) => subscribeQaDebug(cb), []);
  const version = useSyncExternalStore(
    subscribe,
    () => getQaNet().length + getQaLogs().length,
    () => 0,
  );
  // `version`/`tick` are the change signals for these external stores; the
  // lint rule can't see that getQaNet()/getQaLogs() are mutable sources.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const net = useMemo(() => getQaNet().slice(0, 25), [version, tick]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const logs = useMemo(() => getQaLogs().slice(0, 25), [version, tick]);
  const errorCount = logs.filter((l) => l.level === "error").length;
  const failedCalls = net.filter((n) => n.ok === false).length;

  if (!enabled) return null;

  const expiresAt = session?.expires_at ? new Date(session.expires_at * 1000) : null;

  return (
    <div className="fixed bottom-4 left-4 z-[9999] font-mono text-[11px]">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full border border-border bg-background/90 px-3 py-2 shadow-lg backdrop-blur"
        >
          QA{" "}
          <span className={errorCount + failedCalls > 0 ? "text-destructive" : "text-primary"}>
            ({errorCount + failedCalls})
          </span>
        </button>
      ) : (
        <div className="flex h-[420px] w-[min(92vw,520px)] flex-col rounded-xl border border-border bg-background/95 shadow-2xl backdrop-blur">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <strong className="text-xs">QA debug</strong>
            <div className="ml-auto flex gap-1">
              {(["session", "network", "console"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded px-2 py-1 ${tab === t ? "bg-primary text-primary-foreground" : "bg-muted"}`}
                >
                  {t}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  clearQaBuffers();
                  setTick((n) => n + 1);
                }}
                className="rounded bg-muted px-2 py-1"
              >
                clear
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded bg-muted px-2 py-1"
              >
                ×
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-3">
            {tab === "session" && (
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 break-all">
                <dt className="text-muted-foreground">state</dt>
                <dd>{session ? "authenticated" : "signed out"}</dd>
                <dt className="text-muted-foreground">user id</dt>
                <dd>{session?.user?.id ?? "—"}</dd>
                <dt className="text-muted-foreground">email</dt>
                <dd>{session?.user?.email ?? "—"}</dd>
                <dt className="text-muted-foreground">provider</dt>
                <dd>{String(session?.user?.app_metadata?.provider ?? "—")}</dd>
                <dt className="text-muted-foreground">expires</dt>
                <dd>{expiresAt ? expiresAt.toLocaleString() : "—"}</dd>
                <dt className="text-muted-foreground">route</dt>
                <dd>{typeof window !== "undefined" ? window.location.pathname : "—"}</dd>
                <dt className="text-muted-foreground">failed calls</dt>
                <dd>{failedCalls}</dd>
                <dt className="text-muted-foreground">console errors</dt>
                <dd>{errorCount}</dd>
              </dl>
            )}

            {tab === "network" &&
              (net.length === 0 ? (
                <p className="text-muted-foreground">No requests captured yet.</p>
              ) : (
                <ul className="space-y-1">
                  {net.map((n) => (
                    <li key={n.id} className="rounded border border-border/60 p-2">
                      <div className="flex gap-2">
                        <span className={n.ok === false ? "text-destructive" : "text-primary"}>
                          {n.status ?? "ERR"}
                        </span>
                        <span>{n.method}</span>
                        <span className="truncate">{n.url}</span>
                        <span className="ml-auto text-muted-foreground">{n.ms}ms</span>
                      </div>
                      {(n.error || n.responsePreview) && (
                        <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap text-muted-foreground">
                          {n.error ?? n.responsePreview}
                        </pre>
                      )}
                    </li>
                  ))}
                </ul>
              ))}

            {tab === "console" &&
              (logs.length === 0 ? (
                <p className="text-muted-foreground">No console errors or warnings.</p>
              ) : (
                <ul className="space-y-1">
                  {logs.map((l) => (
                    <li
                      key={l.id}
                      className={`rounded border border-border/60 p-2 ${l.level === "error" ? "text-destructive" : ""}`}
                    >
                      <div className="text-muted-foreground">
                        {new Date(l.at).toLocaleTimeString()} · {l.level}
                      </div>
                      <pre className="whitespace-pre-wrap">{l.text}</pre>
                    </li>
                  ))}
                </ul>
              ))}
          </div>

          <div className="flex items-center gap-2 border-t border-border px-3 py-2">
            <a href="/qa/session" className="underline">
              session injector
            </a>
            <button
              type="button"
              className="ml-auto rounded bg-muted px-2 py-1"
              onClick={() => {
                setQaEnabled(false);
                setEnabled(false);
              }}
            >
              disable QA mode
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
