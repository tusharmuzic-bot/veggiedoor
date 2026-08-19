import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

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
