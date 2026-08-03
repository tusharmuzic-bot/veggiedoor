/**
 * Razorpay webhook processing + delivery log.
 *
 * Every delivery is persisted in `webhook_deliveries` with its signature
 * verification result, resolved order, outcome and raw payload, so the admin
 * "Webhook Status" page can show exactly what arrived and replay failures.
 */
import { settlementForPayment } from "@/lib/razorpay-settlement";
import {
  PAYMENT_METRICS,
  incrementPaymentMetric,
  paymentLog,
  recordPaymentEvent,
} from "@/lib/payment-audit.server";
import { claimCapture } from "@/lib/payment-idempotency.server";

export type RazorpayPayment = {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string;
};

export type WebhookOutcome = {
  ok: boolean;
  status: "processed" | "rejected" | "ignored" | "duplicate" | "invalid_signature";
  reason?: string | null;
  orderId?: string | null;
};

async function razorpayOrderReceipt(razorpayOrderId: string): Promise<string | null> {
  const { getRazorpayCredentials } = await import("@/lib/razorpay-credentials.server");
  const { keyId, keySecret } = await getRazorpayCredentials();
  if (!keyId || !keySecret) return null;
  const resp = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpayOrderId)}`,
    {
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
    },
  );
  if (!resp.ok) return null;
  const order = (await resp.json()) as { receipt?: string };
  return order.receipt ?? null;
}

export async function settlePaymentEntity(payment: RazorpayPayment): Promise<WebhookOutcome> {
  if (!payment.order_id)
    return { ok: false, status: "rejected", reason: "payment has no order_id" };
  const orderId = await razorpayOrderReceipt(payment.order_id);
  if (!orderId)
    return { ok: false, status: "rejected", reason: "could not resolve internal order" };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, total, status, payment_status, transaction_id")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !order)
    return { ok: false, status: "rejected", reason: "order not found", orderId: null };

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
    return { ok: false, status: "rejected", reason: "amount mismatch", orderId: order.id };
  }

  const patch = settlementForPayment(payment.status, payment.id);
  if (!patch) return { ok: true, status: "ignored", reason: "no-op event", orderId: order.id };

  // Never downgrade an already-paid order from a late/duplicate event.
  if (order.payment_status === "paid" && patch.payment_status !== "refunded") {
    return { ok: true, status: "duplicate", reason: "already paid", orderId: order.id };
  }

  if (payment.status === "captured") {
    const claim = await claimCapture({
      orderId: order.id as string,
      paymentId: payment.id,
      razorpayOrderId: payment.order_id,
      amountPaise: payment.amount,
      status: payment.status,
      source: "webhook",
    });
    if (claim.duplicate && claim.conflictOrderId && claim.conflictOrderId !== order.id) {
      return {
        ok: false,
        status: "rejected",
        reason: "payment already claimed by another order",
        orderId: order.id,
      };
    }
  }

  const { error: upErr } = await supabaseAdmin
    .from("orders")
    .update(patch as never)
    .eq("id", order.id);
  if (upErr) {
    await incrementPaymentMetric(PAYMENT_METRICS.webhookRejected, order.id);
    return { ok: false, status: "rejected", reason: upErr.message, orderId: order.id };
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
  return { ok: true, status: "processed", orderId: order.id };
}

/** Handles one raw delivery: dedupe, log, settle, log outcome. */
export async function handleRazorpayDelivery(input: {
  raw: string;
  eventId: string | null;
  signatureValid: boolean;
}): Promise<{ httpStatus: number; body: Record<string, unknown> }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await incrementPaymentMetric(PAYMENT_METRICS.webhookDelivered, null);

  let parsed: { event?: string; payload?: { payment?: { entity?: RazorpayPayment } } } = {};
  try {
    parsed = JSON.parse(input.raw);
  } catch {
    /* logged below as invalid payload */
  }
  const entity = parsed.payload?.payment?.entity ?? null;
  const eventType = parsed.event ?? "unknown";

  if (!input.signatureValid) {
    await incrementPaymentMetric(PAYMENT_METRICS.webhookSignatureFailed, null);
    paymentLog("webhook.signature_failed", { bytes: input.raw.length, event: eventType });
    await logDelivery({
      eventId: input.eventId,
      eventType,
      paymentId: entity?.id ?? null,
      orderId: null,
      signatureValid: false,
      status: "invalid_signature",
      reason: "Signature verification failed",
      payload: parsed,
    });
    return { httpStatus: 401, body: { ok: false, reason: "invalid signature" } };
  }

  // Duplicate delivery of the same Razorpay event id.
  if (input.eventId) {
    const { data: prior } = await supabaseAdmin
      .from("webhook_deliveries")
      .select("id, status, attempts, order_id")
      .eq("provider", "razorpay")
      .eq("event_id", input.eventId)
      .maybeSingle();
    if (prior) {
      await supabaseAdmin
        .from("webhook_deliveries")
        .update({ attempts: Number(prior.attempts ?? 1) + 1 } as never)
        .eq("id", prior.id as string);
      if (
        prior.status === "processed" ||
        prior.status === "ignored" ||
        prior.status === "duplicate"
      ) {
        paymentLog("webhook.duplicate", { event_id: input.eventId, event: eventType });
        return { httpStatus: 200, body: { ok: true, reason: "duplicate event ignored" } };
      }
    }
  }

  paymentLog("webhook.received", {
    event: eventType,
    payment_id: entity?.id ?? null,
    event_id: input.eventId,
  });

  if (!entity?.id) {
    await logDelivery({
      eventId: input.eventId,
      eventType,
      paymentId: null,
      orderId: null,
      signatureValid: true,
      status: "ignored",
      reason: "No payment entity on event",
      payload: parsed,
    });
    return { httpStatus: 200, body: { ok: true, ignored: eventType } };
  }

  const result = await settlePaymentEntity(entity);
  paymentLog("webhook.processed", {
    event: eventType,
    payment_id: entity.id,
    ok: result.ok,
    reason: result.reason ?? null,
  });
  await logDelivery({
    eventId: input.eventId,
    eventType,
    paymentId: entity.id,
    orderId: result.orderId ?? null,
    signatureValid: true,
    status: result.status,
    reason: result.reason ?? null,
    payload: parsed,
  });
  return {
    httpStatus: result.ok ? 200 : 422,
    body: { ok: result.ok, reason: result.reason ?? null },
  };
}

async function logDelivery(input: {
  eventId: string | null;
  eventType: string;
  paymentId: string | null;
  orderId: string | null;
  signatureValid: boolean;
  status: string;
  reason: string | null;
  payload: unknown;
}): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = {
      provider: "razorpay",
      event_id: input.eventId,
      event_type: input.eventType,
      order_id: input.orderId,
      payment_id: input.paymentId,
      signature_valid: input.signatureValid,
      status: input.status,
      reason: input.reason,
      payload: input.payload ?? {},
      processed_at: new Date().toISOString(),
    };
    if (input.eventId) {
      const { data: prior } = await supabaseAdmin
        .from("webhook_deliveries")
        .select("id")
        .eq("provider", "razorpay")
        .eq("event_id", input.eventId)
        .maybeSingle();
      if (prior) {
        await supabaseAdmin
          .from("webhook_deliveries")
          .update(row as never)
          .eq("id", prior.id as string);
        return;
      }
    }
    await supabaseAdmin.from("webhook_deliveries").insert(row as never);
  } catch (e) {
    paymentLog("webhook.log_failed", { error: String(e) });
  }
}

/** Admin retry: re-processes a stored delivery payload (signature already verified once). */
export async function replayDelivery(deliveryId: string): Promise<WebhookOutcome> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin
    .from("webhook_deliveries")
    .select("id, payload, signature_valid, attempts, event_type")
    .eq("id", deliveryId)
    .maybeSingle();
  if (error || !row) return { ok: false, status: "rejected", reason: "Delivery not found" };
  if (!row.signature_valid) {
    return {
      ok: false,
      status: "invalid_signature",
      reason: "Cannot replay an unverified delivery",
    };
  }
  const payload = row.payload as { payload?: { payment?: { entity?: RazorpayPayment } } } | null;
  const entity = payload?.payload?.payment?.entity ?? null;
  if (!entity?.id)
    return { ok: false, status: "rejected", reason: "Stored payload has no payment entity" };

  const result = await settlePaymentEntity(entity);
  await supabaseAdmin
    .from("webhook_deliveries")
    .update({
      status: result.status,
      reason: result.reason ?? null,
      order_id: result.orderId ?? null,
      attempts: Number(row.attempts ?? 1) + 1,
      processed_at: new Date().toISOString(),
    } as never)
    .eq("id", deliveryId);
  paymentLog("webhook.replayed", { delivery_id: deliveryId, ok: result.ok, status: result.status });
  return result;
}
