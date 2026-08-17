import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
