/**
 * Structured logging, audit trail and metric counters for payment state
 * transitions. Every authoritative surface (checkout settlement, Razorpay
 * webhook, reconciliation) writes here so customers and admins can see
 * exactly how an order reached its current payment state.
 */

export type PaymentEventSource = "checkout" | "webhook" | "reconciliation" | "system";

export type PaymentEventInput = {
  orderId: string;
  event: string;
  paymentStatus?: string | null;
  orderStatus?: string | null;
  transactionId?: string | null;
  amount?: number | null;
  source: PaymentEventSource;
  reason?: string | null;
  metadata?: Record<string, unknown>;
};

/** Single-line JSON log so deliveries are greppable in server logs. */
export function paymentLog(event: string, fields: Record<string, unknown>): void {
  try {
    console.log(
      JSON.stringify({ scope: "payments", event, at: new Date().toISOString(), ...fields }),
    );
  } catch {
    console.log(`[payments] ${event}`);
  }
}

export async function recordPaymentEvent(input: PaymentEventInput): Promise<void> {
  paymentLog(input.event, {
    order_id: input.orderId,
    source: input.source,
    payment_status: input.paymentStatus ?? null,
    order_status: input.orderStatus ?? null,
    transaction_id: input.transactionId ?? null,
    reason: input.reason ?? null,
  });
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("payment_events").insert({
      order_id: input.orderId,
      event: input.event,
      payment_status: input.paymentStatus ?? null,
      order_status: input.orderStatus ?? null,
      transaction_id: input.transactionId ?? null,
      amount: input.amount ?? null,
      source: input.source,
      reason: input.reason ?? null,
      metadata: (input.metadata ?? {}) as never,
    } as never);
  } catch (e) {
    paymentLog("audit_write_failed", { order_id: input.orderId, error: String(e) });
  }
}

export const PAYMENT_METRICS = {
  webhookDelivered: "webhook.delivered",
  webhookSignatureFailed: "webhook.signature_failed",
  webhookSettled: "webhook.settled",
  webhookRejected: "webhook.rejected",
  reconciliationRun: "reconciliation.run",
  reconciliationMismatch: "reconciliation.mismatch",
} as const;

export async function incrementPaymentMetric(
  metric: string,
  orderId?: string | null,
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc(
      "increment_payment_metric" as never,
      {
        _metric: metric,
        _order_id: orderId ?? null,
        _delta: 1,
      } as never,
    );
  } catch (e) {
    paymentLog("metric_write_failed", { metric, order_id: orderId ?? null, error: String(e) });
  }
}
