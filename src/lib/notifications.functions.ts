import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    console.warn("This browser does not support desktop notification");
    return false;
  }

  if (Notification.permission === "granted") {
    return true;
  }

  const permission = await Notification.requestPermission();
  return permission === "granted";
}

export async function sendRiderNotification(riderId: string, title: string, body: string, orderId?: string) {
  // 1. In-app notification via DB
  const { error } = await supabase.from("rider_logs").insert({
    rider_id: riderId,
    action: "notification_sent",
    metadata: { title, body, order_id: orderId, sent_at: new Date().toISOString() }
  });

  if (error) {
    console.error("Failed to log notification:", error);
  }

  // 2. Real-time broadcast for immediate UI reaction
  await supabase.channel(`rider-alerts-${riderId}`).send({
    type: "broadcast",
    event: "new-order",
    payload: { title, body, orderId },
  });

  return { success: !error };
}
