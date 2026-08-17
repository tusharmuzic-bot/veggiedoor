import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getRiderProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("rider_availability")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  });

export const setRiderOnlineStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ isOnline: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("rider_availability")
      .update({ 
        is_online: data.isOnline,
        status: data.isOnline ? 'available' : 'offline'
      })
      .eq("user_id", context.userId);
    
    if (error) throw error;
    return { ok: true };
  });

export const getAssignedOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("orders")
      .select("*")
      .eq("driver_id", context.userId)
      .in("status", ["confirmed", "preparing", "packed", "out_for_delivery"])
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return data;
  });

export const updateRiderLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ lat: z.number(), lng: z.number() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("update_rider_location", {
      _lat: data.lat,
      _lng: data.lng,
    });
    if (error) throw error;
    return { ok: true };
  });

export const updateOrderStatusRider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ orderId: z.string().uuid(), status: z.string() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("orders")
      .update({ status: data.status })
      .eq("id", data.orderId);
    
    if (error) throw error;

    await context.supabase.from("order_status_events").insert({
      order_id: data.orderId,
      status: data.status,
      note: `Status updated to ${data.status.replace(/_/g, " ")} by rider`,
    });

    // If delivered, release the rider
    if (data.status === 'delivered') {
      await context.supabase
        .from("rider_availability")
        .update({ status: 'available' })
        .eq("user_id", context.userId);
    }

    return { ok: true };
  });

export const signupRider = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ 
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string().min(2),
    phone: z.string().optional()
  }).parse(data))
  .handler(async ({ data }) => {
    // Import admin client inside handler to avoid client bundle inclusion
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    // 1. Create the user via service role client (bypasses all auth restrictions)
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.name }
    });

    if (authError) throw authError;
    if (!authUser.user) throw new Error("Failed to create user account");

    // 2. Assign 'rider' role
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: authUser.user.id, role: 'rider' as any }, { onConflict: 'user_id,role' });
    
    if (roleError) throw roleError;

    // 3. Create rider_availability record
    const { error: availError } = await supabaseAdmin
      .from("rider_availability")
      .upsert({
        user_id: authUser.user.id,
        name: data.name,
        phone: data.phone,
        status: 'offline',
        is_online: false
      }, { onConflict: 'user_id' });
    
    if (availError) throw availError;

    return { ok: true };
  });

export const getRiderOrderHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("orders")
      .select("*")
      .eq("driver_id", context.userId)
      .eq("status", "delivered")
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return data;
  });
