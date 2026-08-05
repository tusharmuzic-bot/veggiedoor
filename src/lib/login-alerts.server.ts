// Admin alerting for suspicious sign-in activity.
//
// Fires when the login guard escalates a caller to a CAPTCHA/challenge, a rate
// limit, or a hard lockout. Every alert:
//   1. writes an `admin_notifications` row (surfaces in the admin bell), and
//   2. optionally forwards to Slack / email using the same private
//      `error_alerts` site_settings config used by error alerting.
//
// Never throws — alerting must not break the sign-in request.
import type { LoginGuardStatus } from "./login-guard.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = { from: (t: string) => any };

export type LoginAlertKind = "challenge" | "rate_limited" | "locked";

export type LoginAlertInput = {
  identifier: string;
  ip: string;
  userAgent?: string | null;
  status: LoginGuardStatus;
};

/** Don't re-alert for the same email+ip+kind more than once per window. */
export const LOGIN_ALERT_WINDOW_MS = 30 * 60 * 1000;

/** Decide which escalation, if any, this guard status represents. */
export function alertKindFor(status: LoginGuardStatus): LoginAlertKind | null {
  if (status.reason === "locked") return "locked";
  if (status.reason === "rate_limited") return "rate_limited";
  if (status.requiresChallenge) return "challenge";
  return null;
}

function maskIdentifier(email: string): string {
  const [user = "", domain = ""] = email.split("@");
  const head = user.slice(0, 2);
  return domain ? `${head}${"*".repeat(Math.max(1, user.length - 2))}@${domain}` : email;
}

export function buildLoginAlertMessage(kind: LoginAlertKind, input: LoginAlertInput) {
  const label =
    kind === "locked"
      ? "Account temporarily locked"
      : kind === "rate_limited"
        ? "Sign-in rate limit hit"
        : "Sign-in challenge triggered";
  const title = `${label} — ${maskIdentifier(input.identifier)}`;
  const body = [
    `IP: ${input.ip}`,
    `Failures: ${input.status.failures ?? "?"}`,
    input.status.retryAfter ? `Retry after: ${input.status.retryAfter}s` : null,
    input.userAgent ? `User agent: ${input.userAgent.slice(0, 160)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return { title, body };
}

async function recentlyAlerted(
  admin: AdminClient,
  kind: LoginAlertKind,
  input: LoginAlertInput,
): Promise<boolean> {
  const since = new Date(Date.now() - LOGIN_ALERT_WINDOW_MS).toISOString();
  const { data } = await admin
    .from("admin_notifications")
    .select("id")
    .eq("kind", "security_login")
    .eq("entity", "auth_login_attempts")
    .eq("entity_id", `${kind}:${input.identifier}:${input.ip}`)
    .gte("created_at", since)
    .limit(1);
  return Array.isArray(data) && data.length > 0;
}

async function forward(admin: AdminClient, title: string, body: string): Promise<void> {
  const { data } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", "error_alerts")
    .maybeSingle();
  const cfg = (data?.value ?? {}) as {
    enabled?: boolean;
    slack_webhook_url?: string;
    email_to?: string;
  };
  if (!cfg.enabled) return;

  const text = `*SECURITY* — ${title}\n${body}\nReview: ${
    process.env.SITE_URL ?? "https://veggiedoor.com"
  }/admin/security-audit`;

  if (cfg.slack_webhook_url) {
    try {
      await fetch(cfg.slack_webhook_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
    } catch (e) {
      console.error("[login-alerts] slack failed", e);
    }
  }

  const apiKey = process.env.LOVABLE_API_KEY;
  if (cfg.email_to && apiKey) {
    try {
      const { sendLovableEmail } = await import("@lovable.dev/email-js");
      await sendLovableEmail(
        {
          to: cfg.email_to,
          from: "veggiedoor alerts <noreply@notify.veggiedoor.com>",
          sender_domain: "notify.veggiedoor.com",
          subject: `[SECURITY] ${title}`,
          text,
          html: `<pre style="font:13px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap">${text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string)}</pre>`,
          purpose: "transactional",
          label: "security-alert",
        },
        { apiKey, sendUrl: process.env.LOVABLE_SEND_URL },
      );
    } catch (e) {
      console.error("[login-alerts] email failed", e);
    }
  }
}

/**
 * Records + forwards an admin alert when the guard escalates.
 * Returns true when an alert was actually raised.
 */
export async function maybeAlertSuspiciousLogin(
  admin: AdminClient,
  input: LoginAlertInput,
): Promise<boolean> {
  try {
    const kind = alertKindFor(input.status);
    if (!kind) return false;
    if (await recentlyAlerted(admin, kind, input)) return false;

    const { title, body } = buildLoginAlertMessage(kind, input);
    await admin.from("admin_notifications").insert({
      kind: "security_login",
      title,
      body,
      entity: "auth_login_attempts",
      entity_id: `${kind}:${input.identifier}:${input.ip}`,
      metadata: {
        alert: kind,
        ip: input.ip,
        failures: input.status.failures ?? null,
        retry_after: input.status.retryAfter,
      },
    });

    await forward(admin, title, body);
    return true;
  } catch (e) {
    console.error("[login-alerts] dispatch failed", e);
    return false;
  }
}

/**
 * Monitors signup/verification patterns and alerts admins.
 */
export async function monitorSignupPatterns(
  admin: AdminClient,
  email: string,
  ip: string,
  userAgent?: string | null,
) {
  try {
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString(); // 1 hour lookback
    
    // Check for many attempts from same IP
    const { count: ipCount } = await admin
      .from("auth_audit_logs")
      .select("*", { count: "exact", head: true })
      .eq("ip_address", ip)
      .gte("created_at", since);

    if ((ipCount ?? 0) >= 10) {
      const title = `Suspicious signup activity from IP: ${ip}`;
      const body = `10+ signup/verification attempts detected in the last hour.\nUser Agent: ${userAgent}`;
      
      // Throttled alert (re-uses LOGIN_ALERT_WINDOW_MS)
      if (await recentlyAlerted(admin, "locked", { identifier: "signup_monitor", ip, status: { allowed: false, retryAfter: 0, remaining: 0, requiresChallenge: true } })) return;
      
      await admin.from("admin_notifications").insert({
        kind: "security_login",
        title,
        body,
        entity: "auth_audit_logs",
        entity_id: `signup_monitor:${ip}`,
      });
      
      await forward(admin, title, body);
    }
  } catch (e) {
    console.error("[signup-monitor] failed", e);
  }
}

