/**
 * Periodic reconciliation job. Razorpay is the gateway of record: this sweep
 * re-reads unsettled/recent orders from Razorpay and corrects the database,
 * which in turn drives invoice generation and the CMS order status views.
 */
import { reconcileOrderPayment } from "@/lib/payment-reconcile.server";
import { paymentLog } from "@/lib/payment-audit.server";

export type SweepResult = {
  ok: boolean;
  checked: number;
  changed: number;
  failed: number;
  duration_ms: number;
  orders: Array<{ id: string; changed: boolean; reason: string; payment_status: string | null }>;
};

const LOOKBACK_HOURS = 72;
const MAX_ORDERS = 40;

export async function runReconciliationSweep(
  source: "cron" | "admin" = "cron",
): Promise<SweepResult> {
  const started = Date.now();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - LOOKBACK_HOURS * 3600_000).toISOString();

  const { data: rows, error } = await supabaseAdmin
    .from("orders")
    .select("id, payment_status, payment_method, created_at")
    .neq("payment_method", "cod")
    .in("payment_status", ["pending", "authorized", "failed", "processing"])
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(MAX_ORDERS);

  if (error) {
    paymentLog("reconciliation.sweep_query_failed", { error: error.message });
    return {
      ok: false,
      checked: 0,
      changed: 0,
      failed: 0,
      duration_ms: Date.now() - started,
      orders: [],
    };
  }

  const orders: SweepResult["orders"] = [];
  let changed = 0;
  let failed = 0;
  for (const row of rows ?? []) {
    let result = await reconcileOrderPayment(row.id as string);
    // Webhook delivery may have been missed entirely and no payment reference
    // stored — an admin retry link is the other place a payment can live.
    if (result.payment_status !== "paid") {
      try {
        const { syncRetryLinks } = await import("@/lib/payment-retry.server");
        const synced = await syncRetryLinks(row.id as string);
        if (synced.paid) {
          result = {
            ...result,
            ok: true,
            changed: true,
            payment_status: "paid",
            status: "confirmed",
            transaction_id: synced.transaction_id,
            reason: "Paid via retry link — order updated",
          };
        }
      } catch (e) {
        paymentLog("reconciliation.retry_link_sync_failed", { order_id: row.id, error: String(e) });
      }
    }
    if (result.changed) changed += 1;
    if (!result.ok) failed += 1;
    orders.push({
      id: row.id as string,
      changed: result.changed,
      reason: result.reason,
      payment_status: result.payment_status,
    });
  }

  const duration = Date.now() - started;
  paymentLog("reconciliation.sweep", {
    source,
    checked: orders.length,
    changed,
    failed,
    duration_ms: duration,
  });
  try {
    await supabaseAdmin.from("reconciliation_runs").insert({
      source,
      checked: orders.length,
      changed,
      failed,
      duration_ms: duration,
      detail: { orders } as never,
    } as never);
  } catch (e) {
    paymentLog("reconciliation.run_log_failed", { error: String(e) });
  }

  return { ok: true, checked: orders.length, changed, failed, duration_ms: duration, orders };
}
