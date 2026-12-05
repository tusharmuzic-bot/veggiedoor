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

export type RazorpayEntity = {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string;
  // Payout/Refund specific fields
  payout_id?: string;
  payment_id?: string;
  refund_id?: string;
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

export async function settlePaymentEntity(entity: RazorpayEntity, eventType: string): Promise<WebhookOutcome> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  
  // Resolve Razorpay Order ID (either direct or via payment link)
  const rzpOrderId = entity.order_id || null;
  
  let orderId: string | null = null;
  if (rzpOrderId) {
    orderId = await razorpayOrderReceipt(rzpOrderId);
  }

  // Handle refunds (refund.processed)
  let refundCaptureAmountPaise: number | null = null;
  if (eventType === "refund.processed" && entity.payment_id) {
    const { data: capture } = await supabaseAdmin
      .from("payment_captures")
      .select("order_id, amount_paise")
      .eq("razorpay_payment_id", entity.payment_id)
      .maybeSingle();
    if (capture?.order_id) {
      orderId = capture.order_id as string;
      refundCaptureAmountPaise = Number(capture.amount_paise);
    }
  }

  // Handle payouts (payout.processed, payout.failed)
  if (eventType.startsWith("payout.") && entity.id) {
    // Payouts are usually system-level, but if we track them per order in metadata:
    // This requires specific implementation based on how payouts are initiated.
    // For now, we log them.
    return { ok: true, status: "ignored", reason: `Payout event ${eventType} logged` };
  }

  if (!orderId) {
    return { ok: false, status: "rejected", reason: "could not resolve internal order", orderId: null };
  }

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, total, status, payment_status, transaction_id")
    .eq("id", orderId)
    .maybeSingle();

  if (error || !order)
    return { ok: false, status: "rejected", reason: "order not found", orderId: null };

  // A signed refund event can be partial. This model only represents full
  // refunds, so never label the whole order refunded for a smaller amount.
  if (eventType === "refund.processed") {
    if (entity.currency !== "INR" || !Number.isSafeInteger(entity.amount) || entity.amount <= 0) {
      return { ok: false, status: "rejected", reason: "invalid refund amount or currency", orderId: order.id };
    }
    if (refundCaptureAmountPaise == null) {
      return { ok: false, status: "rejected", reason: "refund has no verified capture", orderId: order.id };
    }
    if (entity.amount !== refundCaptureAmountPaise) {
      return { ok: true, status: "ignored", reason: "partial refund requires manual review", orderId: order.id };
    }
  } else if (eventType.startsWith("payment.")) {
    const expectedAmountPaise = Math.round(Number(order.total) * 100);
    if (
      !Number.isSafeInteger(expectedAmountPaise) ||
      expectedAmountPaise <= 0 ||
      !Number.isSafeInteger(entity.amount) ||
      entity.currency !== "INR" ||
      entity.amount !== expectedAmountPaise
    ) {
      return { ok: false, status: "rejected", reason: "payment amount or currency does not match order", orderId: order.id };
    }
  }

  // Status mapping
  let rzpStatus = entity.status;
  if (eventType === "refund.processed") rzpStatus = "refunded";
  
  const patch = settlementForPayment(rzpStatus, entity.id);
  if (!patch) return { ok: true, status: "ignored", reason: "no-op event", orderId: order.id };

  // Never downgrade an already-paid order from a late/duplicate event.
  if (order.payment_status === "paid" && patch.payment_status !== "refunded") {
    return { ok: true, status: "duplicate", reason: "already paid", orderId: order.id };
  }

  if (rzpStatus === "captured") {
    const claim = await claimCapture({
      orderId: order.id as string,
      paymentId: entity.id,
      razorpayOrderId: rzpOrderId,
      amountPaise: entity.amount,
      status: rzpStatus,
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
    event: eventType,
    source: "webhook",
    paymentStatus: patch.payment_status,
    orderStatus: patch.status,
    transactionId: patch.transaction_id,
    amount: entity.amount / 100,
    reason: `Settled from Razorpay webhook (${eventType})`,
    metadata: {
      previous: { status: order.status, payment_status: order.payment_status },
      razorpay_order_id: rzpOrderId,
      entity_id: entity.id,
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

  let parsed: { 
    event?: string; 
    payload?: { 
      payment?: { entity?: RazorpayEntity };
      refund?: { entity?: RazorpayEntity };
      payout?: { entity?: RazorpayEntity };
    } 
  } = {};
  try {
    parsed = JSON.parse(input.raw);
  } catch {
    /* logged below as invalid payload */
  }
  const entity = parsed.payload?.payment?.entity || 
                 parsed.payload?.refund?.entity || 
                 parsed.payload?.payout?.entity || 
                 null;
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

  const result = await settlePaymentEntity(entity, eventType);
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
  const payload = row.payload as { 
    event?: string;
    payload?: { 
      payment?: { entity?: RazorpayEntity };
      refund?: { entity?: RazorpayEntity };
      payout?: { entity?: RazorpayEntity };
    } 
  } | null;
  const eventType = payload?.event ?? row.event_type ?? "unknown";
  const entity = payload?.payload?.payment?.entity || 
                 payload?.payload?.refund?.entity || 
                 payload?.payload?.payout?.entity || 
                 null;
                 
  if (!entity?.id)
    return { ok: false, status: "rejected", reason: "Stored payload has no entity" };

  const result = await settlePaymentEntity(entity, eventType);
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
