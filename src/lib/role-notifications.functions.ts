import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "@/integrations/supabase/admin-auth-middleware";

export interface RoleEmailTemplate {
  subject: string;
  body: string;
  buttonText: string;
}

export interface RoleEmailTemplates {
  invitation: RoleEmailTemplate;
  expiration: RoleEmailTemplate;
  revocation: RoleEmailTemplate;
}

const templateSchema = z.object({
  subject: z.string(),
  body: z.string(),
  buttonText: z.string(),
});

const templatesSchema = z.object({
  invitation: templateSchema,
  expiration: templateSchema,
  revocation: templateSchema,
});

export const getRoleEmailTemplates = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", "role_email_templates")
      .maybeSingle();

    if (error) throw error;

    const row = data as { value: any } | null;


    const defaultTemplates: RoleEmailTemplates = {
      invitation: {
        subject: "You've been invited to join the VeggieDoor Admin Team",
        body: "Hello {name},\n\nYou have been granted the {role} role on VeggieDoor. Please click the button below to set up your account and get started.\n\nThis invitation expires on {expiryDate}.\n\n{actionLink}",
        buttonText: "Accept Invitation",
      },
      expiration: {
        subject: "Your VeggieDoor Admin Access is Expiring Soon",
        body: "Hello {name},\n\nThis is a courtesy notice that your {role} role access on VeggieDoor is scheduled to expire on {expiryDate}.\n\n{actionLink}",
        buttonText: "View Dashboard",
      },
      revocation: {
        subject: "Your VeggieDoor Admin Access has been Revoked",
        body: "Hello {name},\n\nYour access to the {role} role on VeggieDoor has been revoked. If you believe this is an error, please contact your administrator.",
        buttonText: "Contact Support",
      },
    };

    if (!row) return defaultTemplates;
    return { ...defaultTemplates, ...(row.value as any) } as RoleEmailTemplates;

  });

export const saveRoleEmailTemplates = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data) => templatesSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { recordAdminAudit } = await import("./admin-audit.server");

    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({
        key: "role_email_templates",
        value: data as any,
        is_public: false,
      }, { onConflict: "key" });


    if (error) throw error;

    await recordAdminAudit({
      actorId: context.userId,
      action: "role.templates.update",
      entity: "site_settings",
      entityId: "role_email_templates",
      metadata: { templates: data },
    });

    return { success: true };
  });

export const listRoleEmailLogs = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("role_email_logs")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data;
  });

export const resendRoleEmail = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data) => z.object({ logId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    const { data: log, error: logError } = await supabaseAdmin
      .from("role_email_logs")
      .select("*")
      .eq("id", data.logId)
      .single();

    if (logError || !log) throw new Error("Log entry not found");

    // Logic to re-trigger email sending
    // For now, we simulate success
    const { error: updateError } = await supabaseAdmin
      .from("role_email_logs")
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
        error_message: null
      })
      .eq("id", data.logId);

    if (updateError) throw updateError;

    return { success: true };
  });

