import { fetchRazorpayOrderPayments, fetchRazorpayPayment } from "@/lib/order-confirm.server";
import { settlementForPayment } from "@/lib/razorpay-settlement";
import {
  PAYMENT_METRICS,
  incrementPaymentMetric,
  recordPaymentEvent,
} from "@/lib/payment-audit.server";

export type ReconcileResult = {
  ok: boolean;
  changed: boolean;
  reason: string;
  status: string;
  payment_status: string | null;
  transaction_id: string | null;
};

/**
 * Re-reads the authoritative payment state from Razorpay using the stored
 * transaction_id and corrects the order row when it disagrees. Safe to call
 * repeatedly: it never downgrades a paid order except for refunds.
 */
export async function reconcileOrderPayment(orderId: string): Promise<ReconcileResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, total, status, payment_status, transaction_id, payment_method")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !order) {
    return {
      ok: false,
      changed: false,
      reason: "Order not found",
      status: "",
      payment_status: null,
      transaction_id: null,
    };
  }

  const current = {
    status: order.status as string,
    payment_status: (order.payment_status as string | null) ?? null,
    transaction_id: (order.transaction_id as string | null) ?? null,
  };

  await incrementPaymentMetric(PAYMENT_METRICS.reconciliationRun, orderId);

  const method = String(order.payment_method ?? "").toLowerCase();
  if (method.startsWith("cod")) {
    return {
      ok: true,
      changed: false,
      reason: "Cash on delivery order — nothing to reconcile",
      ...current,
    };
  }
  type GatewayPayment = {
    id: string;
    status: string;
    amount: number;
    currency: string;
    order_id?: string | null;
  };
  let payment: GatewayPayment;
  try {
    if (current.transaction_id) {
      payment = (await fetchRazorpayPayment(current.transaction_id)) as GatewayPayment;
    } else {
      // No payment reference stored yet: fall back to the gateway order we
      // created for this order and adopt the authoritative payment on it.
      const { data: intent } = await supabaseAdmin
        .from("payment_intents")
        .select("razorpay_order_id")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const gatewayOrderId = (intent?.razorpay_order_id as string | null) ?? null;
      if (!gatewayOrderId) {
        return {
          ok: true,
          changed: false,
          reason: "No payment reference recorded yet",
          ...current,
        };
      }
      const items = (await fetchRazorpayOrderPayments(gatewayOrderId)) as GatewayPayment[];
      const rank = (s: string) =>
        s === "captured" ? 3 : s === "authorized" ? 2 : s === "refunded" ? 1 : 0;
      const best = items.slice().sort((a, b) => rank(b.status) - rank(a.status))[0];
      if (!best) {
        return {
          ok: true,
          changed: false,
          reason: "No payment attempted at the provider yet",
          ...current,
        };
      }
      payment = best;
    }
  } catch (e) {
    await recordPaymentEvent({
      orderId,
      event: "reconciliation.error",
      source: "reconciliation",
      transactionId: current.transaction_id,
      reason: e instanceof Error ? e.message : "Razorpay lookup failed",
      paymentStatus: current.payment_status,
      orderStatus: current.status,
    });
    return {
      ok: false,
      changed: false,
      reason: "Could not reach the payment provider",
      ...current,
    };
  }

  const expected = Math.round(Number(order.total) * 100);
  if (payment.currency !== "INR" || payment.amount !== expected) {
    await incrementPaymentMetric(PAYMENT_METRICS.reconciliationMismatch, orderId);
    await recordPaymentEvent({
      orderId,
      event: "reconciliation.amount_mismatch",
      source: "reconciliation",
      transactionId: payment.id,
      amount: payment.amount / 100,
      reason: `Provider amount ${payment.amount} does not match order amount ${expected}`,
      paymentStatus: current.payment_status,
      orderStatus: current.status,
    });
    return {
      ok: false,
      changed: false,
      reason: "Payment amount does not match this order",
      ...current,
    };
  }

  const patch = settlementForPayment(payment.status, payment.id);
  if (!patch) {
    return {
      ok: true,
      changed: false,
      reason: `Payment is ${payment.status} at the provider`,
      ...current,
    };
  }
  if (current.payment_status === "paid" && patch.payment_status !== "refunded") {
    return { ok: true, changed: false, reason: "Payment already confirmed", ...current };
  }
  const same =
    patch.payment_status === current.payment_status &&
    patch.status === current.status &&
    patch.transaction_id === current.transaction_id;
  if (same) {
    return { ok: true, changed: false, reason: "Already up to date", ...current };
  }

  await incrementPaymentMetric(PAYMENT_METRICS.reconciliationMismatch, orderId);
  const { error: upErr } = await supabaseAdmin
    .from("orders")
    .update(patch as never)
    .eq("id", orderId);
  if (upErr) {
    return { ok: false, changed: false, reason: upErr.message, ...current };
  }

  await recordPaymentEvent({
    orderId,
    event: `payment.${payment.status}`,
    source: "reconciliation",
    paymentStatus: patch.payment_status,
    orderStatus: patch.status,
    transactionId: patch.transaction_id,
    amount: payment.amount / 100,
    reason: "Corrected by reconciliation",
    metadata: { previous: current },
  });

  return {
    ok: true,
    changed: true,
    reason: "Payment state corrected from the provider",
    status: patch.status,
    payment_status: patch.payment_status,
    transaction_id: patch.transaction_id,
  };
}
