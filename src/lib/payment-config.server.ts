/**
 * Payment configuration diagnostics: secret presence, gateway key validity,
 * webhook delivery freshness and a signed self-test of the webhook endpoint.
 *
 * Never returns secret VALUES — only presence, masked prefixes and results.
 */
import { createHmac } from "crypto";
import { getRequestHeader } from "@tanstack/react-start/server";

export type SecretStatus = {
  key: string;
  present: boolean;
  hint: string;
  required: boolean;
  source?: "cms" | "env" | "none";
};

export type WebhookAlertConfig = { enabled: boolean; window_minutes: number };
export const WEBHOOK_ALERT_DEFAULTS: WebhookAlertConfig = { enabled: true, window_minutes: 1440 };

export type PaymentConfigStatus = {
  secrets: SecretStatus[];
  keyMode: "test" | "live" | "unknown";
  keyIdMasked: string | null;
  gateway: { ok: boolean; message: string };
  lastDelivery: {
    at: string | null;
    status: string | null;
    event_type: string | null;
    signature_valid: boolean | null;
  };
  counts: { total: number; failed: number; signatureFailures: number; last24h: number };
  alerts: WebhookAlertConfig;
  stale: boolean;
  risks: string[];
  credentials: {
    keyIdMasked: string | null;
    keySecretMasked: string | null;
    webhookSecretMasked: string | null;
    source: {
      keyId: "cms" | "env" | "none";
      keySecret: "cms" | "env" | "none";
      webhookSecret: "cms" | "env" | "none";
    };
  };
};

function mask(value: string | undefined): string | null {
  if (!value) return null;
  return value.length <= 10 ? `${value.slice(0, 4)}…` : `${value.slice(0, 8)}…${value.slice(-3)}`;
}

async function loadAlertConfig(): Promise<WebhookAlertConfig> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", "webhook_alerts")
      .maybeSingle();
    const value = (data?.value ?? {}) as Partial<WebhookAlertConfig>;
    return { ...WEBHOOK_ALERT_DEFAULTS, ...value };
  } catch {
    return WEBHOOK_ALERT_DEFAULTS;
  }
}

export async function saveAlertConfig(cfg: WebhookAlertConfig): Promise<WebhookAlertConfig> {
  const value = {
    enabled: !!cfg.enabled,
    window_minutes: Math.min(43200, Math.max(5, Math.round(cfg.window_minutes))),
  };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("site_settings")
    .upsert({ key: "webhook_alerts", value: value as never, is_public: false } as never, {
      onConflict: "key",
    });
  return value;
}

/** Current alert configuration — used to capture "before" state for audit entries. */
export async function loadAlertConfigPublic(): Promise<WebhookAlertConfig> {
  return loadAlertConfig();
}

async function pingGateway(): Promise<{ ok: boolean; message: string }> {
  const { getRazorpayCredentials } = await import("@/lib/razorpay-credentials.server");
  const { keyId, keySecret } = await getRazorpayCredentials();
  if (!keyId || !keySecret) return { ok: false, message: "API keys are not configured" };
  try {
    const resp = await fetch("https://api.razorpay.com/v1/payments?count=1", {
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
    });
    if (resp.ok) return { ok: true, message: "Authenticated with Razorpay successfully" };
    const body = (await resp.json().catch(() => null)) as {
      error?: { description?: string };
    } | null;
    return { ok: false, message: body?.error?.description ?? `Razorpay returned ${resp.status}` };
  } catch (e) {
    return { ok: false, message: `Could not reach Razorpay: ${String(e)}` };
  }
}

export async function getConfigStatus(): Promise<PaymentConfigStatus> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { getRazorpayCredentials, maskSecret } = await import("@/lib/razorpay-credentials.server");
  const creds = await getRazorpayCredentials();
  const keyId = creds.keyId ?? undefined;

  const secrets: SecretStatus[] = [
    {
      key: "RAZORPAY_KEY_ID",
      present: !!keyId,
      hint: "Public gateway key used to open checkout",
      required: true,
      source: creds.source.keyId,
    },
    {
      key: "RAZORPAY_KEY_SECRET",
      present: !!creds.keySecret,
      hint: "Signs order creation and capture calls",
      required: true,
      source: creds.source.keySecret,
    },
    {
      key: "RAZORPAY_WEBHOOK_SECRET",
      present: !!creds.webhookSecret,
      hint: "Verifies the HMAC on every webhook delivery",
      required: true,
      source: creds.source.webhookSecret,
    },
    {
      key: "RECONCILE_CRON_SECRET",
      present: !!(process.env.RECONCILE_CRON_SECRET || process.env.CRON_SECRET),
      hint: "Authorizes the scheduled reconciliation endpoint (CRON_SECRET is accepted too)",
      required: false,
    },
  ];

  const [gateway, alerts, latest, recent] = await Promise.all([
    pingGateway(),
    loadAlertConfig(),
    supabaseAdmin
      .from("webhook_deliveries")
      .select("received_at, status, event_type, signature_valid")
      .order("received_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from("webhook_deliveries")
      .select("status, signature_valid, received_at")
      .order("received_at", { ascending: false })
      .limit(500),
  ]);

  const rows = (recent.data ?? []) as {
    status: string;
    signature_valid: boolean;
    received_at: string;
  }[];
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const last = (latest.data ?? null) as {
    received_at: string;
    status: string;
    event_type: string | null;
    signature_valid: boolean;
  } | null;

  const staleAfter = alerts.window_minutes * 60 * 1000;
  const stale =
    alerts.enabled && (!last || Date.now() - new Date(last.received_at).getTime() > staleAfter);

  const risks: string[] = [];
  for (const s of secrets)
    if (s.required && !s.present) risks.push(`${s.key} is missing — payments will fail.`);
  if (!gateway.ok) risks.push(`Gateway credentials rejected: ${gateway.message}`);
  if (keyId?.startsWith("rzp_test"))
    risks.push("Test-mode keys are active — real payments cannot be collected.");
  if (stale)
    risks.push(`No webhook delivery received in the last ${alerts.window_minutes} minutes.`);
  if (rows.some((r) => !r.signature_valid))
    risks.push("Signature failures recorded — the webhook secret may not match Razorpay.");
  if (!process.env.RECONCILE_CRON_SECRET && !process.env.CRON_SECRET)
    risks.push("No scheduler credential is set, so scheduled reconciliation cannot be authorized.");

  return {
    secrets,
    keyMode: keyId?.startsWith("rzp_live")
      ? "live"
      : keyId?.startsWith("rzp_test")
        ? "test"
        : "unknown",
    keyIdMasked: mask(keyId),
    gateway,
    lastDelivery: {
      at: last?.received_at ?? null,
      status: last?.status ?? null,
      event_type: last?.event_type ?? null,
      signature_valid: last?.signature_valid ?? null,
    },
    counts: {
      total: rows.length,
      failed: rows.filter((r) => r.status === "rejected" || r.status === "invalid_signature")
        .length,
      signatureFailures: rows.filter((r) => !r.signature_valid).length,
      last24h: rows.filter((r) => new Date(r.received_at).getTime() > dayAgo).length,
    },
    alerts,
    stale,
    risks,
    credentials: {
      keyIdMasked: maskSecret(creds.keyId),
      keySecretMasked: maskSecret(creds.keySecret),
      webhookSecretMasked: maskSecret(creds.webhookSecret),
      source: creds.source,
    },
  };
}

export type SelfTestResult = {
  ok: boolean;
  httpStatus: number;
  signatureVerified: boolean;
  deliveryStatus: string | null;
  reason: string | null;
  endpoint: string;
  eventId: string;
};

/** POST a correctly-signed synthetic event at our own webhook endpoint. */
export async function sendSignedTestDelivery(): Promise<SelfTestResult> {
  const { getRazorpayWebhookSecret } = await import("@/lib/razorpay-credentials.server");
  const secret = await getRazorpayWebhookSecret();
  const host = getRequestHeader("host") ?? "localhost:8080";
  const proto = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
  const endpoint = `${proto}://${host}/api/public/razorpay-webhook`;
  const eventId = `selftest_${Date.now().toString(36)}`;

  if (!secret) {
    return {
      ok: false,
      httpStatus: 0,
      signatureVerified: false,
      deliveryStatus: null,
      reason: "RAZORPAY_WEBHOOK_SECRET is not configured",
      endpoint,
      eventId,
    };
  }

  const raw = JSON.stringify({
    entity: "event",
    event: "payment.authorized",
    created_at: Math.floor(Date.now() / 1000),
    payload: {
      payment: {
        entity: {
          id: `pay_selftest_${eventId}`,
          order_id: `order_selftest_${eventId}`,
          amount: 100,
          currency: "INR",
          status: "authorized",
        },
      },
    },
  });
  const signature = createHmac("sha256", secret).update(raw).digest("hex");

  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-razorpay-signature": signature,
        "x-razorpay-event-id": eventId,
      },
      body: raw,
    });
    const body = (await resp.json().catch(() => ({}))) as {
      status?: string;
      reason?: string;
      error?: string;
    };
    // 401 is the only status the endpoint returns for a bad signature.
    const signatureVerified = resp.status !== 401;
    return {
      ok: signatureVerified,
      httpStatus: resp.status,
      signatureVerified,
      deliveryStatus: body.status ?? null,
      reason: body.reason ?? body.error ?? null,
      endpoint,
      eventId,
    };
  } catch (e) {
    return {
      ok: false,
      httpStatus: 0,
      signatureVerified: false,
      deliveryStatus: null,
      reason: String(e),
      endpoint,
      eventId,
    };
  }
}
