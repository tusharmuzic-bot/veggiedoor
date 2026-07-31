import { createServerFn } from "@tanstack/react-start";

export type ReplayResult = { ok: boolean; status: string; reason: string | null };
export type SweepSummary = { ok: boolean; checked: number; changed: number; failed: number; duration_ms: number };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const retryWebhookDelivery = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const id = typeof (input as { id?: unknown })?.id === "string" ? (input as { id: string }).id : "";
    if (!UUID_RE.test(id)) throw new Error("A valid delivery id is required");
    return { id };
  })
  .handler(async ({ data }): Promise<ReplayResult> => {
    const { assertAdminRequest } = await import("@/lib/admin-guard.server");
    await assertAdminRequest();
    const { replayDelivery } = await import("@/lib/razorpay-webhook.server");
    const result = await replayDelivery(data.id);
    return { ok: result.ok, status: result.status, reason: result.reason ?? null };
  });

export const runPaymentReconciliation = createServerFn({ method: "POST" }).handler(async (): Promise<SweepSummary> => {
  const { assertAdminRequest } = await import("@/lib/admin-guard.server");
  await assertAdminRequest();
  const { runReconciliationSweep } = await import("@/lib/reconcile-job.server");
  const r = await runReconciliationSweep("admin");
  return { ok: r.ok, checked: r.checked, changed: r.changed, failed: r.failed, duration_ms: r.duration_ms };
});
