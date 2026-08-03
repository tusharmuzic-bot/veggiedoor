import { createServerFn } from "@tanstack/react-start";
import { validateDeliveryId, validateOrderId } from "@/lib/payment-ops-input";

export type ReplayResult = { ok: boolean; status: string; reason: string | null };
export type SweepSummary = {
  ok: boolean;
  checked: number;
  changed: number;
  failed: number;
  duration_ms: number;
};
export type { RetryOutcome } from "@/lib/payment-retry.server";

export type { RepriceResult } from "@/lib/order-reprice.server";

/** Admin: recalculate an unpaid order's line prices and totals from the catalog. */
export const adminRecalculateOrder = createServerFn({ method: "POST" })
  .inputValidator(validateOrderId)
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { repriceOrder } = await import("@/lib/order-reprice.server");
    const result = await repriceOrder(data.orderId, actorId);
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "payments.recalculate_order",
      entity: "order",
      entityId: data.orderId,
      route: "/admin/orders",
      metadata: {
        ok: result.ok,
        changed: result.changed,
        previous_total: result.previousTotal,
        total: result.total,
        amount_paise: result.amountPaise,
        currency: "INR",
        lines: result.lines.map((l) => ({
          slug: l.slug,
          pricing_mode: l.pricingMode,
          weight_grams: l.weightGrams,
          quantity: l.qty,
          unit_price: l.unitPrice,
          line_total: l.lineTotal,
        })),
      },
    });
    return result;
  });

/** Admin: re-open Razorpay checkout for a failed or ₹0 order. */
export const adminRetryOrderPayment = createServerFn({ method: "POST" })
  .inputValidator(validateOrderId)
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { retryOrderPayment } = await import("@/lib/payment-retry.server");
    const result = await retryOrderPayment(data.orderId, actorId);
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "payments.retry_order",
      entity: "order",
      entityId: data.orderId,
      route: "/admin/orders",
      metadata: {
        ok: result.ok,
        paid: result.paid,
        reason: result.reason,
        amount: result.amount,
        repaired_total: result.repaired_total,
      },
    });
    return result;
  });

/** Admin: pull the authoritative payment state for one order from Razorpay. */
export const adminReconcileOrder = createServerFn({ method: "POST" })
  .inputValidator(validateOrderId)
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    await assertAdminRequest();
    const { reconcileOrderPayment } = await import("@/lib/payment-reconcile.server");
    const result = await reconcileOrderPayment(data.orderId);
    if (result.payment_status !== "paid") {
      const { syncRetryLinks } = await import("@/lib/payment-retry.server");
      const synced = await syncRetryLinks(data.orderId);
      if (synced.paid) {
        return {
          ...result,
          ok: true,
          changed: true,
          payment_status: "paid",
          status: "confirmed",
          transaction_id: synced.transaction_id,
          reason: "Paid via retry link — order updated",
        };
      }
    }
    return result;
  });

export const retryWebhookDelivery = createServerFn({ method: "POST" })
  .inputValidator(validateDeliveryId)
  .handler(async ({ data }): Promise<ReplayResult> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { replayDelivery } = await import("@/lib/razorpay-webhook.server");
    const result = await replayDelivery(data.id);
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "webhook.replay",
      entity: "webhook_status",
      entityId: data.id,
      route: "/admin/webhooks",
      metadata: { ok: result.ok, status: result.status, reason: result.reason ?? null },
    });
    return { ok: result.ok, status: result.status, reason: result.reason ?? null };
  });

export const runPaymentReconciliation = createServerFn({ method: "POST" }).handler(
  async (): Promise<SweepSummary> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    const actorId = await assertAdminRequest();
    const { runReconciliationSweep } = await import("@/lib/reconcile-job.server");
    const r = await runReconciliationSweep("admin");
    const { recordAdminAudit } = await import("@/lib/admin-audit.server");
    await recordAdminAudit({
      actorId,
      action: "payments.reconciliation_run",
      entity: "webhook_status",
      entityId: null,
      route: "/admin/webhooks",
      metadata: {
        checked: r.checked,
        changed: r.changed,
        failed: r.failed,
        duration_ms: r.duration_ms,
      },
    });
    return {
      ok: r.ok,
      checked: r.checked,
      changed: r.changed,
      failed: r.failed,
      duration_ms: r.duration_ms,
    };
  },
);
