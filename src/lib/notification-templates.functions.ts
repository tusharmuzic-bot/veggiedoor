import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getNotificationTemplates = createServerFn({ method: "GET" })
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("notification_templates" as any)
      .select("*")
      .order("category", { ascending: true });
    if (error) throw error;
    return data;
  });

export const saveNotificationTemplate = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    id: z.string().optional(),
    category: z.string(),
    status: z.string().nullable(),
    title_template: z.string(),
    body_template: z.string(),
    cta_label: z.string().nullable(),
    cta_link_template: z.string().nullable(),
  }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.id) {
      const { id, ...rest } = data;
      const { error } = await supabaseAdmin
        .from("notification_templates" as any)
        .update(rest as any)
        .eq("id", id);
      if (error) throw error;
    } else {
      const { error } = await supabaseAdmin
        .from("notification_templates" as any)
        .insert(data as any);
      if (error) throw error;
    }
    return { success: true };
  });

export const deleteNotificationTemplate = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("notification_templates" as any)
      .delete()
      .eq("id", data.id);
    if (error) throw error;
    return { success: true };
  });

export const getTemplateForStatus = createServerFn({ method: "GET" })
  .inputValidator(z.object({ category: z.string(), status: z.string().nullable() }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: template, error } = await supabaseAdmin
      .from("notification_templates" as any)
      .select("*")
      .eq("category", data.category)
      .eq("status", data.status)
      .maybeSingle();
    if (error) throw error;
    return template;
  });
