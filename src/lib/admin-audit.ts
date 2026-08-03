import { supabase } from "@/integrations/supabase/client";

/**
 * Fire-and-forget audit trail for admin/CMS mutations. Writes to
 * `admin_activity_log` with actor id, current route, and free-form metadata.
 * Never throws — audit failures must not block the caller's mutation.
 */
export async function logAdminAction(
  action: string,
  entity: string | null,
  entity_id?: string | null,
  metadata?: Record<string, unknown> | null,
): Promise<void> {
  try {
    const { data } = await supabase.auth.getUser();
    const route =
      typeof window !== "undefined" ? window.location.pathname + window.location.search : null;
    await supabase.from("admin_activity_log" as never).insert({
      actor_id: data.user?.id ?? null,
      actor_email: data.user?.email ?? null,
      action,
      entity,
      entity_id: entity_id ?? null,
      route,
      metadata: metadata ?? null,
    } as never);
  } catch (e) {
    // Non-fatal.
    if (typeof console !== "undefined") console.warn("[audit] failed", e);
  }
}
