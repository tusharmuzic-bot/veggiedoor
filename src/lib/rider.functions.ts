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
