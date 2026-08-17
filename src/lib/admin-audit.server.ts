/**
 * Server-side audit trail for privileged admin actions (payment configuration,
 * webhook self-tests, replays, reconciliation sweeps). Writes to
 * `admin_activity_log` with the verified admin user id and a timestamp.
 * Never throws — auditing must not block the action it records.
 */
export type AuditJson =
  | string
  | number
  | boolean
  | null
  | AuditJson[]
  | { [key: string]: AuditJson };

export type AdminAuditEntry = {
  actorId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  route?: string | null;
  metadata?: Record<string, unknown> | null;
};

export async function recordAdminAudit(entry: AdminAuditEntry): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let email: string | null = null;
    if (entry.actorId) {
      try {
        const { data } = await supabaseAdmin.auth.admin.getUserById(entry.actorId);
        email = data?.user?.email ?? null;
      } catch {
        email = null;
      }
    }
    // Security Alert: If a super_admin role is modified or granted, log it with high visibility
    const isSecurityCritical = 
      entry.action.startsWith('role.') && 
      (entry.metadata?.role === 'super_admin' || entry.action === 'role.auto_grant_owner');

    await supabaseAdmin.from("admin_activity_log").insert({
      actor_id: entry.actorId,
      actor_email: email,
      action: entry.action,
      entity: entry.entity,
      entity_id: entry.entityId ?? null,
      route: entry.route ?? null,
      metadata: {
        ...(entry.metadata ?? {}),
        is_security_alert: isSecurityCritical ? true : undefined
      } as any,
    } as any);
  } catch (e) {
    console.warn("[admin-audit] failed to record", e);
  }
}

export type AdminAuditRow = {
  id: string;
  action: string;
  entity: string | null;
  entity_id: string | null;
  actor_email: string | null;
  actor_id: string | null;
  metadata: { [key: string]: AuditJson } | null;
  created_at: string;
};

/** Recent payment-surface admin actions, newest first. */
export async function listPaymentAudit(limit = 50): Promise<AdminAuditRow[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("admin_activity_log")
    .select("id, action, entity, entity_id, actor_email, actor_id, metadata, created_at")
    .in("entity", ["payment_config", "webhook_status"])
    .order("created_at", { ascending: false })
    .limit(Math.min(200, Math.max(1, limit)));
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AdminAuditRow[];
}
