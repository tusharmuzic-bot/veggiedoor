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

export const runPaymentReconciliation = createServerFn({ method: "POST" }).handler(async (): Promise<SweepSummary> => {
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
    metadata: { checked: r.checked, changed: r.changed, failed: r.failed, duration_ms: r.duration_ms },
  });
  return { ok: r.ok, checked: r.checked, changed: r.changed, failed: r.failed, duration_ms: r.duration_ms };
});
