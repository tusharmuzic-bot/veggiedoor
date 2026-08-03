/**
 * Idempotency + duplicate guards for the Razorpay flow.
 *
 * create-order: an order+amount pair maps to exactly one Razorpay order.
 *   Retries (double click, network retry, refresh) reuse the stored
 *   razorpay_order_id instead of creating a second gateway order.
 *
 * payment-verify: every capture is written once, keyed on the Razorpay
 *   payment id. A second verify for the same payment is a no-op replay.
 */
import { createRazorpayPaymentOrder } from "@/lib/order-confirm.server";
import { paymentLog } from "@/lib/payment-audit.server";

export type IntentResult = {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  reused: boolean;
};

export function intentKey(orderId: string, amountPaise: number): string {
  return `rzp:order:${orderId}:${amountPaise}`;
}

export async function getOrCreateRazorpayOrder(
  internalOrderId: string,
  amountPaise: number,
): Promise<IntentResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const key = intentKey(internalOrderId, amountPaise);

  const { data: existing } = await supabaseAdmin
    .from("payment_intents")
    .select("razorpay_order_id, amount_paise, currency")
    .eq("idempotency_key", key)
    .maybeSingle();

  const { getRazorpayCredentials } = await import("@/lib/razorpay-credentials.server");
  const keyId = (await getRazorpayCredentials()).keyId ?? "";
  if (existing?.razorpay_order_id && Number(existing.amount_paise) === amountPaise) {
    paymentLog("intent.reused", {
      order_id: internalOrderId,
      razorpay_order_id: existing.razorpay_order_id,
    });
    return {
      orderId: existing.razorpay_order_id as string,
      amount: amountPaise,
      currency: (existing.currency as string) ?? "INR",
      keyId,
      reused: true,
    };
  }

  const created = await createRazorpayPaymentOrder(amountPaise, internalOrderId);

  // Unique index on idempotency_key: a racing request wins, we adopt its row.
  const { error } = await supabaseAdmin.from("payment_intents").insert({
    order_id: internalOrderId,
    idempotency_key: key,
    razorpay_order_id: created.orderId,
    amount_paise: amountPaise,
    currency: created.currency,
  } as never);
  if (error) {
    const { data: raced } = await supabaseAdmin
      .from("payment_intents")
      .select("razorpay_order_id, currency")
      .eq("idempotency_key", key)
      .maybeSingle();
    if (raced?.razorpay_order_id) {
      paymentLog("intent.race_resolved", {
        order_id: internalOrderId,
        razorpay_order_id: raced.razorpay_order_id,
      });
      return {
        orderId: raced.razorpay_order_id as string,
        amount: amountPaise,
        currency: (raced.currency as string) ?? "INR",
        keyId: created.keyId,
        reused: true,
      };
    }
    paymentLog("intent.persist_failed", { order_id: internalOrderId, error: error.message });
  }

  paymentLog("intent.created", { order_id: internalOrderId, razorpay_order_id: created.orderId });
  return { ...created, reused: false };
}

/**
 * Claims a Razorpay payment id for an order. Returns `duplicate: true` when
 * the same payment was already settled, so the caller must skip re-capture
 * and re-settlement side effects.
 */
export async function claimCapture(input: {
  orderId: string;
  paymentId: string;
  razorpayOrderId?: string | null;
  amountPaise: number;
  status: string;
  source: "checkout" | "webhook" | "reconciliation";
}): Promise<{ duplicate: boolean; conflictOrderId?: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: existing } = await supabaseAdmin
    .from("payment_captures")
    .select("order_id")
    .eq("razorpay_payment_id", input.paymentId)
    .maybeSingle();
  if (existing) {
    const conflictOrderId = existing.order_id as string;
    paymentLog("capture.duplicate", {
      order_id: input.orderId,
      payment_id: input.paymentId,
      claimed_by: conflictOrderId,
      source: input.source,
    });
    return { duplicate: true, conflictOrderId };
  }
  const { error } = await supabaseAdmin.from("payment_captures").insert({
    order_id: input.orderId,
    razorpay_payment_id: input.paymentId,
    razorpay_order_id: input.razorpayOrderId ?? null,
    amount_paise: input.amountPaise,
    status: input.status,
    source: input.source,
  } as never);
  if (error) {
    // Unique-violation race: another request captured it first.
    paymentLog("capture.race", {
      order_id: input.orderId,
      payment_id: input.paymentId,
      error: error.message,
    });
    return { duplicate: true };
  }
  return { duplicate: false };
}
