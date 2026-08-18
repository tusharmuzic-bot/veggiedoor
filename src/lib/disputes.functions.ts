import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Fetch all refund requests for admins
 */
export const getAdminRefunds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Check admin role
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { data, error } = await (context.supabase as any)
      .from("order_refunds")
      .select("*, order:order_id(order_number, total)")
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return (data || []) as any[];
  });

/**
 * Update refund status
 */
export const updateRefundStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ 
    refundId: z.string().uuid(), 
    status: z.string(),
    adminNotes: z.string().optional()
  }).parse(data))
  .handler(async ({ data, context }) => {
    // Check admin role
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { error } = await (context.supabase as any)
      .from("order_refunds")
      .update({ 
        status: data.status,
        admin_notes: data.adminNotes,
        updated_at: new Date().toISOString()
      })
      .eq("id", data.refundId);
    
    if (error) throw error;

    await context.supabase.from("admin_activity_log").insert({
      action: `refund_${data.status}`,
      entity: "order_refunds",
      entity_id: data.refundId,
      actor_id: context.userId,
      actor_email: context.claims?.email,
      metadata: { status: data.status, notes: data.adminNotes },
      route: '/admin/logistics'
    });

    return { ok: true };
  });

/**
 * Fetch all disputes for admins
 */
export const getAdminDisputes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Check admin role
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { data, error } = await (context.supabase as any)
      .from("rider_disputes")
      .select("*, rider:rider_id(name, phone)")
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return (data || []) as any[];
  });

/**
 * Update dispute status
 */
export const updateDisputeStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ 
    disputeId: z.string().uuid(), 
    status: z.string(),
    adminNotes: z.string().optional()
  }).parse(data))
  .handler(async ({ data, context }) => {
    // Check admin role
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { error } = await (context.supabase as any)
      .from("rider_disputes")
      .update({ 
        status: data.status,
        admin_notes: data.adminNotes,
        updated_at: new Date().toISOString()
      })
      .eq("id", data.disputeId);
    
    if (error) throw error;

    await context.supabase.from("admin_activity_log").insert({
      action: `dispute_${data.status}`,
      entity: "rider_disputes",
      entity_id: data.disputeId,
      actor_id: context.userId,
      actor_email: context.claims?.email,
      metadata: { status: data.status, notes: data.adminNotes },
      route: '/admin/logistics'
    });

    return { ok: true };
  });

