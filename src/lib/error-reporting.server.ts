// Server-side sink for runtime error reports (client + server). Writes to
// public.error_events with the service-role client so unauthenticated
// browsers can report failures without any table grant to `anon`.

export type ErrorReport = {
  source: "client" | "server";
  mechanism?: string;
  message: string;
  stack?: string;
  route?: string;
  release?: string;
  userAgent?: string;
  userId?: string;
  replayId?: string;
  context?: Record<string, unknown>;
};

const MAX_MESSAGE = 2_000;
const MAX_STACK = 12_000;

function truncate(value: string | undefined, max: number): string | undefined {
  if (!value) return undefined;
  return value.length > max ? `${value.slice(0, max)}…[truncated]` : value;
}

/** Stable grouping key: message + first meaningful stack frame. */
export function fingerprintError(message: string, stack?: string): string {
  const frame =
    stack
      ?.split("\n")
      .map((l) => l.trim())
      .find((l) => l.startsWith("at ")) ?? "";
  // Strip volatile bits (hashes, line/col, query strings) so the same bug
  // groups across deploys.
  const normalisedFrame = frame
    .replace(/https?:\/\/[^\s)]+/g, (u) =>
      u.replace(/[?#].*$/, "").replace(/-[a-zA-Z0-9_]{6,}\./, "."),
    )
    .replace(/:\d+:\d+/g, "");
  const normalisedMessage = message
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, "<uuid>")
    .replace(/\d+/g, "<n>");
  const input = `${normalisedMessage}|${normalisedFrame}`;
  let hash = 5381;
  for (let i = 0; i < input.length; i++) hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export async function recordErrorEvent(report: ErrorReport): Promise<{ fingerprint: string }> {
  const message = truncate(report.message, MAX_MESSAGE) ?? "Unknown error";
  const stack = truncate(report.stack, MAX_STACK);
  const fingerprint = fingerprintError(message, stack);

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { classifySeverity, maybeAlert } = await import("./error-alerts.server");
    const severity = classifySeverity(report.mechanism, message);

    // A group is "new" when nothing with this fingerprint exists yet — decided
    // before the insert so the current event doesn't count as history.
    const { count: existing } = await supabaseAdmin
      .from("error_events")
      .select("id", { count: "exact", head: true })
      .eq("fingerprint", fingerprint);

    const alerted = await maybeAlert(supabaseAdmin, {
      fingerprint,
      severity,
      message,
      stack,
      route: report.route,
      release: report.release,
      source: report.source,
      mechanism: report.mechanism,
    });

    const { error } = await supabaseAdmin.from("error_events").insert({
      source: report.source,
      mechanism: report.mechanism ?? null,
      message,
      stack: stack ?? null,
      route: report.route ?? null,
      release: report.release ?? null,
      user_agent: truncate(report.userAgent, 500) ?? null,
      user_id: report.userId ?? null,
      fingerprint,
      severity,
      replay_id: report.replayId ?? null,
      alerted_at: alerted ? new Date().toISOString() : null,
      context: { ...(report.context ?? {}), is_new_group: (existing ?? 0) === 0 } as never,
    });
    if (error) console.error("[error-reporting] insert failed", error.message);
  } catch (e) {
    // Never let the reporter throw into the request path.
    console.error("[error-reporting] sink unavailable", e);
  }

  return { fingerprint };
}

/** Report an error raised inside server code (SSR, server fn, API route). */
export async function reportServerError(
  error: unknown,
  extra: Omit<Partial<ErrorReport>, "source" | "message" | "stack"> = {},
): Promise<void> {
  const err = error instanceof Error ? error : new Error(String(error));
  await recordErrorEvent({
    source: "server",
    mechanism: "server_exception",
    message: err.message || String(error),
    stack: err.stack,
    ...extra,
  });
}
