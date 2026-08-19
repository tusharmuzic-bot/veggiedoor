import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { type Database } from "@/integrations/supabase/types";

type NotifCategory = Database["public"]["Enums"]["notif_category"];

/**
 * Server-side helper to mark notifications as read to ensure consistency.
 */
export const markAllNotificationsReadServer = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { userId } = data;
    const now = new Date().toISOString();

    const { error } = await supabaseAdmin
      .from("notification_deliveries")
      .update({ opened_at: now })
      .eq("user_id", userId)
      .is("opened_at", null);

    if (error) {
      console.error("[markAllNotificationsReadServer] Error:", error);
      throw new Error("Failed to mark all notifications as read");
    }

    return { success: true, openedAt: now };
  });

export const markNotificationReadServer = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("notification_deliveries")
      .update({ opened_at: now })
      .eq("id", data.id)
      .is("opened_at", null);

    if (error) {
      console.error("[markNotificationReadServer] Error:", error);
      throw new Error("Failed to mark notification as read");
    }
    return { success: true, openedAt: now };
  });

export const getNotificationsServer = createServerFn({ method: "GET" })
  .inputValidator((data) => 
    z.object({ 
      userId: z.string().uuid(),
      page: z.number().optional().default(0),
      pageSize: z.number().optional().default(20),
      category: z.string().optional()
    }).parse(data)
  )
  .handler(async ({ data }) => {
    const { userId, page, pageSize, category } = data;
    const from = page * pageSize;
    const to = from + pageSize - 1;

    let query = supabaseAdmin
      .from("notification_deliveries")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("sent_at", { ascending: false })
      .range(from, to);

    if (category && category !== "all") {
      query = query.eq("category", category as NotifCategory);
    }

    const { data: notifications, count, error } = await query;

    if (error) {
      console.error("[getNotificationsServer] Error:", error);
      throw new Error("Failed to fetch notifications");
    }

    return {
      notifications: notifications || [],
      totalCount: count || 0,
      hasMore: (count || 0) > to + 1
    };
  });
