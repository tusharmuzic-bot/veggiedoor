import { createFileRoute } from "@tanstack/react-router";
import { createHmac } from "crypto";

function timingSafeStrEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Require a shared secret so only pg_cron / the admin "Flush queue" button
 * (both of which know CRON_SECRET) can trigger dispatch. Accept the secret
 * from a header or ?token= for pg_cron convenience.
 */
function isAuthorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;
  const url = new URL(request.url);
  const header =
    request.headers.get("x-cron-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    url.searchParams.get("token") ||
    "";
  return timingSafeStrEq(header, expected);
}

/**
 * Dispatches queued notification webhook deliveries. Pulls up to `BATCH`
 * pending rows whose `next_retry_at` is due, signs each payload with the
 * endpoint's secret (HMAC-SHA256, header `X-VeggieDoor-Signature`), POSTs,
 * and records the response. Failures are re-queued with exponential backoff
 * up to `MAX_ATTEMPTS`. Public route so it can be triggered by pg_cron or
 * from the admin CMS "Flush queue" button.
 */

const BATCH = 25;
const MAX_ATTEMPTS = 6;
const TIMEOUT_MS = 8_000;

type Row = {
  id: string;
  webhook_id: string;
  event: string;
  payload: unknown;
  attempts: number;
  webhook: { url: string; secret: string; active: boolean } | null;
};

async function processBatch(): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from("notification_webhook_deliveries")
    .select(
      "id, webhook_id, event, payload, attempts, webhook:notification_webhooks!inner(url, secret, active)",
    )
    .is("delivered_at", null)
    .lte("next_retry_at", now)
    .lt("attempts", MAX_ATTEMPTS)
    .order("created_at", { ascending: true })
    .limit(BATCH);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return 0;

  await Promise.all(
    rows.map(async (r) => {
      const wh = r.webhook;
      if (!wh || !wh.active) {
        await supabaseAdmin
          .from("notification_webhook_deliveries")
          .update({ delivered_at: now, response_status: 0, response_body: "endpoint inactive" })
          .eq("id", r.id);
        return;
      }
      const body = JSON.stringify(r.payload);
      const sig = createHmac("sha256", wh.secret).update(body).digest("hex");
      const attemptNum = r.attempts + 1;
      const controller = new AbortController();
      const to = setTimeout(() => controller.abort(), TIMEOUT_MS);
      let status = 0;
      let text = "";
      try {
        const resp = await fetch(wh.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-VeggieDoor-Event": r.event,
            "X-VeggieDoor-Delivery": r.id,
            "X-VeggieDoor-Signature": `sha256=${sig}`,
          },
          body,
          signal: controller.signal,
        });
        status = resp.status;
        text = (await resp.text()).slice(0, 1024);
      } catch (e) {
        text = (e as Error).message.slice(0, 1024);
      } finally {
        clearTimeout(to);
      }

      const ok = status >= 200 && status < 300;
      if (ok) {
        await supabaseAdmin
          .from("notification_webhook_deliveries")
          .update({
            delivered_at: new Date().toISOString(),
            attempts: attemptNum,
            response_status: status,
            response_body: text,
          })
          .eq("id", r.id);
      } else {
        const backoffSec = Math.min(3600, Math.pow(2, attemptNum) * 15);
        await supabaseAdmin
          .from("notification_webhook_deliveries")
          .update({
            attempts: attemptNum,
            response_status: status || null,
            response_body: text,
            next_retry_at: new Date(Date.now() + backoffSec * 1000).toISOString(),
          })
          .eq("id", r.id);
      }
    }),
  );

  return rows.length;
}

export const Route = createFileRoute("/api/public/hooks/dispatch-webhooks")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => handle(request),
      GET: async ({ request }: { request: Request }) => handle(request),
    },
  },
});

async function handle(request: Request): Promise<Response> {
  if (!isAuthorized(request)) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    const processed = await processBatch();
    return Response.json({ ok: true, processed });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
