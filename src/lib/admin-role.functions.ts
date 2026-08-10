import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "@/integrations/supabase/admin-auth-middleware";
import { AppRole } from "./admin-permissions";
import { getWebRequest } from "@tanstack/react-start/server";

const grantRoleSchema = z.object({
  email: z.string().email(),
  role: z.string()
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
    const { email, role } = data;

    // 1. Check if user exists in auth
    const { data: authSearch } = await supabaseAdmin.auth.admin.listUsers();
    let user = authSearch?.users.find(u => u.email === email);

    if (!user) {
      // 2. Create/Invite user
      // inviteUserByEmail triggers the standard Supabase invite flow.
      // Redirect to admin portal so they land in the right place.
      const request = getWebRequest();
      const origin = request ? new URL(request.url).origin : "http://localhost:8080";
      const { data: invite, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${origin}/admin`
      });

      if (inviteError) throw inviteError;
      user = invite.user;
    }

    if (!user) throw new Error("Failed to resolve user for " + email);

    // 3. Grant the role
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: user.id, role: role as AppRole }, { onConflict: "user_id, role" });

    if (roleError) throw roleError;

    // 4. Audit
    await recordAdminAudit({
      actorId: context.userId,
      action: "role.grant_invite",
      entity: "user_roles",
      entityId: user.id,
      metadata: { email, role }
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
