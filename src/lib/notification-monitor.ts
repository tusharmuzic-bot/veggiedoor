import { supabase } from "@/integrations/supabase/client";
import { syncHealth } from "@/lib/sync-health";
import { notify } from "@/lib/admin-notifications";

/**
 * Monitors for desync between the local unread count (realtime state)
 * and the actual database count.
 */
export async function checkNotificationDesync(userId: string, localCount: number) {
  try {
    const { count, error } = await supabase
      .from("notification_deliveries")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("opened_at", null)
      .is("dismissed_at", null);

    if (error) return;

    const dbCount = count ?? 0;
    if (dbCount !== localCount) {
      const detail = `Local: ${localCount}, DB: ${dbCount}`;
      console.warn(`[notification-monitor] Desync detected for ${userId}: ${detail}`);
      
      // 1. Record in sync-health for admin visibility
      syncHealth.recordDesync("Notification Badge Desync", detail);
      
      // 2. Return the correct count to trigger a force-sync in the caller
      return dbCount;
    }
  } catch (err) {
    console.error("[notification-monitor] Check failed", err);
  }
}
