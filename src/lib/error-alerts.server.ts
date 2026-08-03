// Alerting for new high-severity error groups. Runs inside the error sink, so
// it must never throw: a failing alert can't be allowed to break the request
// that was already failing.
//
// Configuration lives in site_settings under the private `error_alerts` key so
// admins can change the Slack webhook / recipient from the CMS without a
// deploy. Nothing here is readable by the browser.

export type Severity = "info" | "warning" | "error" | "critical";

const SEVERITY_ORDER: Record<Severity, number> = { info: 0, warning: 1, error: 2, critical: 3 };

export type AlertConfig = {
  enabled: boolean;
  slack_webhook_url: string;
  email_to: string;
  min_severity: Severity;
};

const DEFAULTS: AlertConfig = {
  enabled: false,
  slack_webhook_url: "",
  email_to: "",
  min_severity: "critical",
};

/** Re-alert an already-known group at most once every 6 hours. */
const REALERT_WINDOW_MS = 6 * 60 * 60 * 1000;

/** Map a report's mechanism + message to a triage severity. */
export function classifySeverity(mechanism: string | undefined, message: string): Severity {
  const m = (mechanism ?? "").toLowerCase();
  if (
    m === "server_exception" ||
    m === "ssr" ||
    m === "server_fn" ||
    m === "react_error_boundary"
  ) {
    return "critical";
  }
  if (
    /chunkloaderror|out of memory|maximum update depth|minified react error #185/i.test(message)
  ) {
    return "critical";
  }
  if (m === "onerror" || m === "unhandledrejection") return "error";
  if (m === "web_vitals_regression") return "warning";
  return "error";
}

export function meetsThreshold(severity: Severity, min: Severity): boolean {
  return SEVERITY_ORDER[severity] >= SEVERITY_ORDER[min];
}

// The admin client is a Supabase query builder; typing it fully here would
// pull the generated Database types into a server-only module for no gain.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = { from: (t: string) => any };

async function loadConfig(supabaseAdmin: AdminClient): Promise<AlertConfig> {
  const { data } = await supabaseAdmin
    .from("site_settings")
    .select("value")
    .eq("key", "error_alerts")
    .maybeSingle();
  const value = (data?.value ?? {}) as Partial<AlertConfig>;
  return { ...DEFAULTS, ...value };
}

async function sendSlack(url: string, payload: AlertPayload): Promise<void> {
  const lines = [
    `*${payload.severity.toUpperCase()}* — new error group on VeggieDoor`,
    `> ${payload.message}`,
    `*Route:* ${payload.route ?? "unknown"}  •  *Source:* ${payload.source}  •  *Mechanism:* ${payload.mechanism ?? "—"}`,
    `*Fingerprint:* \`${payload.fingerprint}\`  •  *Release:* ${payload.release ?? "—"}`,
    payload.stack ? "```" + payload.stack.split("\n").slice(0, 6).join("\n") + "```" : "",
    `<${payload.triageUrl}|Open in admin triage>`,
  ].filter(Boolean);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: lines.join("\n") }),
  });
  if (!res.ok) {
    console.error(`[error-alerts] slack webhook failed [${res.status}]: ${await res.text()}`);
  }
}

async function sendEmail(to: string, payload: AlertPayload): Promise<void> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    console.error("[error-alerts] LOVABLE_API_KEY missing — cannot send email alert");
    return;
  }
  const { sendLovableEmail } = await import("@lovable.dev/email-js");
  const subject = `[${payload.severity.toUpperCase()}] VeggieDoor error: ${payload.message.slice(0, 90)}`;
  const text = [
    payload.message,
    "",
    `Severity:    ${payload.severity}`,
    `Source:      ${payload.source}`,
    `Mechanism:   ${payload.mechanism ?? "—"}`,
    `Route:       ${payload.route ?? "—"}`,
    `Release:     ${payload.release ?? "—"}`,
    `Fingerprint: ${payload.fingerprint}`,
    "",
    payload.stack ?? "",
    "",
    `Triage: ${payload.triageUrl}`,
  ].join("\n");

  try {
    await sendLovableEmail(
      {
        to,
        from: "veggiedoor alerts <noreply@notify.veggiedoor.com>",
        sender_domain: "notify.veggiedoor.com",
        subject,
        text,
        html: `<pre style="font:13px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap">${escapeHtml(text)}</pre>`,
        purpose: "transactional",
        label: "error-alert",
        idempotency_key: `err-${payload.fingerprint}-${Math.floor(Date.now() / REALERT_WINDOW_MS)}`,
      },
      { apiKey, sendUrl: process.env.LOVABLE_SEND_URL },
    );
  } catch (e) {
    console.error("[error-alerts] email send failed", e);
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);
}

export type AlertPayload = {
  fingerprint: string;
  severity: Severity;
  message: string;
  stack?: string;
  route?: string;
  release?: string;
  source: string;
  mechanism?: string;
  triageUrl: string;
};

/**
 * Fires Slack + email alerts for a group that is either brand new or has not
 * been alerted on within the re-alert window. Returns whether an alert was sent.
 */
export async function maybeAlert(
  supabaseAdmin: AdminClient,
  payload: Omit<AlertPayload, "triageUrl">,
): Promise<boolean> {
  try {
    const config = await loadConfig(supabaseAdmin);
    if (!config.enabled) return false;
    if (!meetsThreshold(payload.severity, config.min_severity)) return false;
    if (!config.slack_webhook_url && !config.email_to) return false;

    // Only alert when this group is new, or hasn't been alerted on recently.
    const { data: previous } = await supabaseAdmin
      .from("error_events")
      .select("alerted_at")
      .eq("fingerprint", payload.fingerprint)
      .not("alerted_at", "is", null)
      .order("alerted_at", { ascending: false })
      .limit(1);
    const lastAlert = (previous as Array<{ alerted_at: string }> | null)?.[0]?.alerted_at;
    if (lastAlert && Date.now() - new Date(lastAlert).getTime() < REALERT_WINDOW_MS) return false;

    const base = process.env.SITE_URL ?? "https://veggiedoor.com";
    const full: AlertPayload = { ...payload, triageUrl: `${base}/admin/errors` };

    await Promise.allSettled([
      config.slack_webhook_url ? sendSlack(config.slack_webhook_url, full) : Promise.resolve(),
      config.email_to ? sendEmail(config.email_to, full) : Promise.resolve(),
    ]);
    return true;
  } catch (e) {
    console.error("[error-alerts] dispatch failed", e);
    return false;
  }
}
