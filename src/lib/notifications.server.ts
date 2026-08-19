import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { type Database } from "@/integrations/supabase/types";

type NotifCategory = Database["public"]["Enums"]["notif_category"];

export async function markAllNotificationsReadInternal(userId: string) {
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin
    .from("notification_deliveries")
    .update({ opened_at: now })
    .eq("user_id", userId)
    .is("opened_at", null);

  if (error) {
    console.error("[markAllNotificationsReadInternal] Error:", error);
    throw new Error("Failed to mark all notifications as read");
  }

  return { success: true, openedAt: now };
}

export async function markNotificationReadInternal(id: string) {
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin
    .from("notification_deliveries")
    .update({ opened_at: now })
    .eq("id", id)
    .is("opened_at", null);

  if (error) {
    console.error("[markNotificationReadInternal] Error:", error);
    throw new Error("Failed to mark notification as read");
  }
  return { success: true, openedAt: now };
}

export async function getNotificationsInternal({ 
  userId, 
  page = 0, 
  pageSize = 20, 
  category 
}: {
  userId: string;
  page?: number;
  pageSize?: number;
  category?: string;
}) {
  const from = page * pageSize;
  const to = from + pageSize - 1;

  let query = supabaseAdmin
    .from("notification_deliveries")
    .select("*", { count: "exact" })
    .eq("user_id", userId);

  if (category && category !== "all") {
    query = (query as any).eq("category", category as NotifCategory);
  }

  query = (query as any)
    .order("sent_at", { ascending: false })
    .range(from, to);




  const { data: notifications, count, error } = await query;

  if (error) {
    console.error("[getNotificationsInternal] Error:", error);
    throw new Error("Failed to fetch notifications");
  }

  return {
    notifications: notifications || [],
    totalCount: count || 0,
    hasMore: (count || 0) > to + 1
  };
}
