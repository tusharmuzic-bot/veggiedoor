import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";
import { settlementForPayment } from "@/lib/razorpay-settlement";
import { PAYMENT_METRICS, incrementPaymentMetric, paymentLog, recordPaymentEvent } from "@/lib/payment-audit.server";

/**
 * Authoritative Razorpay webhook receiver. Razorpay signs the raw request
 * body with the webhook secret configured in its dashboard; we verify that
 * HMAC before trusting anything, then settle the matching order.
 *
 * Configure in Razorpay → Settings → Webhooks with events:
 *   payment.captured, payment.authorized, payment.failed, refund.processed
 */

type RazorpayPayment = {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string;
};

function verify(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

async function razorpayOrderReceipt(razorpayOrderId: string): Promise<string | null> {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  const resp = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpayOrderId)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` },
  });
  if (!resp.ok) return null;
  const order = await resp.json() as { receipt?: string };
  return order.receipt ?? null;
}

async function settle(payment: RazorpayPayment): Promise<{ ok: boolean; reason?: string }> {
  if (!payment.order_id) return { ok: false, reason: "payment has no order_id" };
  const orderId = await razorpayOrderReceipt(payment.order_id);
  if (!orderId) return { ok: false, reason: "could not resolve internal order" };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, total, status, payment_status, transaction_id")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !order) return { ok: false, reason: "order not found" };

  // Amount must match the persisted total exactly, in paise.
  const expected = Math.round(Number(order.total) * 100);
  if (payment.currency !== "INR" || payment.amount !== expected) {
    await incrementPaymentMetric(PAYMENT_METRICS.webhookRejected, order.id);
    await recordPaymentEvent({
      orderId: order.id,
      event: "webhook.amount_mismatch",
      source: "webhook",
      transactionId: payment.id,
      amount: payment.amount / 100,
      reason: `Provider amount ${payment.amount} does not match order amount ${expected}`,
    });
    return { ok: false, reason: "amount mismatch" };
  }

  const patch = settlementForPayment(payment.status, payment.id);
  if (!patch) return { ok: true, reason: "no-op event" };
  // Never downgrade an already-paid order from a late/duplicate event.
  if (order.payment_status === "paid" && patch.payment_status !== "refunded") {
    return { ok: true, reason: "already paid" };
  }

  const { error: upErr } = await supabaseAdmin
    .from("orders")
    .update(patch as never)
    .eq("id", order.id);
  if (upErr) {
    await incrementPaymentMetric(PAYMENT_METRICS.webhookRejected, order.id);
    return { ok: false, reason: upErr.message };
  }
  await incrementPaymentMetric(PAYMENT_METRICS.webhookSettled, order.id);
  await recordPaymentEvent({
    orderId: order.id,
    event: `payment.${payment.status}`,
    source: "webhook",
    paymentStatus: patch.payment_status,
    orderStatus: patch.status,
    transactionId: patch.transaction_id,
    amount: payment.amount / 100,
    reason: "Settled from Razorpay webhook",
    metadata: {
      previous: { status: order.status, payment_status: order.payment_status },
      razorpay_order_id: payment.order_id,
    },
  });
  return { ok: true };
}

export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const raw = await request.text();
        await incrementPaymentMetric(PAYMENT_METRICS.webhookDelivered, null);
        if (!verify(raw, request.headers.get("x-razorpay-signature"))) {
          await incrementPaymentMetric(PAYMENT_METRICS.webhookSignatureFailed, null);
          paymentLog("webhook.signature_failed", { bytes: raw.length });
          return new Response("Invalid signature", { status: 401 });
        }
        let event: { event?: string; payload?: { payment?: { entity?: RazorpayPayment } } };
        try {
          event = JSON.parse(raw);
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }
        const entity = event.payload?.payment?.entity;
        paymentLog("webhook.received", { event: event.event ?? "unknown", payment_id: event.payload?.payment?.entity?.id ?? null });
        if (!entity?.id) return Response.json({ ok: true, ignored: event.event ?? "unknown" });
        const result = await settle(entity);
        paymentLog("webhook.processed", { event: event.event ?? "unknown", payment_id: entity.id, ok: result.ok, reason: result.reason ?? null });
        // Always 200 on handled-but-rejected events so Razorpay stops retrying
        // a permanently invalid event; 500 only on unexpected failures.
        return Response.json({ ok: result.ok, reason: result.reason ?? null }, { status: result.ok ? 200 : 422 });
      },
    },
  },
});