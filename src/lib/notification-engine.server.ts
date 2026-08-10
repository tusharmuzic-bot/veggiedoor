import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type NotificationContext = {
  name?: string;
  order_number?: string;
  order_id?: string;
  [key: string]: any;
};

export async function sendTemplatedNotification(
  userId: string,
  category: string,
  status: string | null,
  context: NotificationContext
) {
  // 1. Find the best matching template
  const { data: template, error } = await supabaseAdmin
    .from("notification_templates" as any)
    .select("*")
    .eq("category", category)
    .eq("status", status)
    .maybeSingle();

  if (error || !template) {
    console.log(`[NotificationEngine] No template found for ${category}:${status}. Falling back to default.`);
    return null;
  }

  const t = template as any;

  // 2. Resolve placeholders in templates
  const resolve = (tpl: string | null) => {
    if (!tpl) return null;
    let result = tpl;
    Object.entries(context).forEach(([key, val]) => {
      result = result.replace(new RegExp(`{{${key}}}`, "g"), String(val ?? ""));
    });
    return result;
  };

  const title = resolve(t.title_template) || "Update from VeggieDoor";
  const body = resolve(t.body_template);
  const cta_label = resolve(t.cta_label);
  const cta_link = resolve(t.cta_link_template);

  // 3. Deliver
  const { data: delivery, error: delError } = await supabaseAdmin
    .from("notification_deliveries" as any)
    .insert({
      user_id: userId,
      title,
      body,
      category,
      priority: t.priority || "normal",
      cta_label,
      cta_link,
      campaign_id: null,
      sent_at: new Date().toISOString()
    } as any)
    .select("id")
    .single();

  if (delError) {
    console.error("[NotificationEngine] Delivery failed", delError);
    throw delError;
  }

  return delivery;
}
