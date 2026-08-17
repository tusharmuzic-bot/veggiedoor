import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "@/integrations/supabase/admin-auth-middleware";
import { AppRole } from "./admin-permissions";
import { getRequest } from "@tanstack/react-start/server";

const grantRoleSchema = z.object({
  email: z.string().email(),
  role: z.string(),
  expiresAt: z.string().optional().nullable(),
});

/**
 * Invites a user by email, assigns a role, and triggers an invite email.
 * If the user already exists, it just updates their roles.
 * If not, it creates a placeholder in auth.users (via invite).
 */
export const inviteAndGrantRole = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data) => grantRoleSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { recordAdminAudit } = await import("./admin-audit.server");
    const { getRoleEmailTemplates } = await import("./role-notifications.functions");
    const { email, role, expiresAt } = data;

    // 0. Security check: Only super_admin can grant super_admin
    if (role === 'super_admin') {
      const { data: isSuper } = await supabaseAdmin.rpc("has_role", { 
        _user_id: context.userId, 
        _role: 'super_admin' as const 
      });
      if (!isSuper) {
        throw new Response("Forbidden: Only Super Admins can grant the Super Admin role", { status: 403 });
      }
    }


    // 1. Check if user exists in auth
    const { data: authSearch } = await supabaseAdmin.auth.admin.listUsers();
    let user = authSearch?.users.find(u => u.email === email);
    let status = "accepted";

    if (!user) {
      // 2. Create/Invite user
      const request = getRequest();
      const origin = request ? new URL(request.url).origin : "http://localhost:8080";
      const { data: invite, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${origin}/admin`
      });

      if (inviteError) throw inviteError;
      user = invite.user;
      status = "sent";

      // 2.5 Log and process custom notification if needed (the actual delivery log)
      try {
        const templates = await getRoleEmailTemplates();
        const template = templates.invitation;
        
        const subject = template.subject.replace("{role}", role).replace("{name}", email.split('@')[0]);
        const body = template.body
          .replace("{name}", email.split('@')[0])
          .replace("{role}", role)
          .replace("{expiryDate}", expiresAt ? new Date(expiresAt).toLocaleDateString() : "Never")
          .replace("{actionLink}", `${origin}/auth/setup?email=${encodeURIComponent(email)}`);

        // Record the delivery attempt in our logs
        await supabaseAdmin.from("role_email_logs" as any).insert({
          recipient_email: email,
          template_type: "invitation",
          status: "sent",
          subject,
          body,
          role_name: role,
          sent_at: new Date().toISOString()
        } as any);

        console.log(`Custom invitation logged for ${email}: ${subject}`);
      } catch (err) {
        console.error("Failed to log custom email delivery", err);
      }
    }


    // 3. Grant the role with potential expiration
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert({ 
        user_id: user.id, 
        role: role as AppRole,
        expires_at: expiresAt || null,
        status: status,
        invited_at: new Date().toISOString()
      }, { onConflict: "user_id, role" });

    if (roleError) throw roleError;

    // 4. Audit
    await recordAdminAudit({
      actorId: context.userId,
      action: status === "sent" ? "role.invite" : "role.grant",
      entity: "user_roles",
      entityId: user.id,
      metadata: { email, role, expiresAt }
    });

    return { success: true, userId: user.id };
  });

export const removeUserRole = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data) => z.object({ userId: z.string().uuid(), role: z.string() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { recordAdminAudit } = await import("./admin-audit.server");
    const { userId, role } = data;

    // Security check: Only super_admin can remove super_admin
    if (role === 'super_admin') {
      const { data: isSuper } = await supabaseAdmin.rpc("has_role", { 
        _user_id: context.userId, 
        _role: 'super_admin' as const 
      });
      if (!isSuper) {
        throw new Response("Forbidden: Only Super Admins can manage the Super Admin role", { status: 403 });
      }
    }

    // Mark as revoked instead of deleting if we want to keep history, 
    // but the app currently expects deletion for access removal.
    // Let's stick to deletion but audit it.
    const { error } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role", role as AppRole);

    if (error) throw error;

    await recordAdminAudit({
      actorId: context.userId,
      action: "role.remove",
      entity: "user_roles",
      entityId: userId,
      metadata: { role }
    });

    return { success: true };
  });

export const listRoleAudit = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("admin_activity_log")
      .select("*")
      .ilike("action", "role.%")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data;
  });
