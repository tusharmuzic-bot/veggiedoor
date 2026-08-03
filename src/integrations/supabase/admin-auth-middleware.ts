// Admin-only middleware for server functions. Layered on top of the
// auto-generated `requireSupabaseAuth` (which validates the bearer token)
// and enforces that the caller holds the `admin` (or `super_admin`) role
// via the SECURITY DEFINER `has_role()` function.
//
// Use in ANY new server fn that mutates admin-only tables:
//
//   export const doAdminThing = createServerFn({ method: "POST" })
//     .middleware([requireAdmin])
//     .handler(async ({ context }) => { ... context.supabase, context.userId ... });
//
// This file is hand-authored (not the generated `auth-middleware.ts`).
import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "./auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

async function assertRole(
  supabase: SupabaseClient<Database>,
  userId: string,
  role: "admin" | "super_admin",
): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: role });
  if (error) return false;
  return Boolean(data);
}

export const requireAdmin = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const isAdmin = await assertRole(context.supabase, context.userId, "admin");
    const isSuper = isAdmin
      ? false
      : await assertRole(context.supabase, context.userId, "super_admin");
    if (!isAdmin && !isSuper) {
      throw new Response("Forbidden: admin role required", { status: 403 });
    }
    return next({ context: { isSuperAdmin: isSuper } });
  });

export const requireSuperAdmin = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const isSuper = await assertRole(context.supabase, context.userId, "super_admin");
    if (!isSuper) throw new Response("Forbidden: super_admin role required", { status: 403 });
    return next();
  });
