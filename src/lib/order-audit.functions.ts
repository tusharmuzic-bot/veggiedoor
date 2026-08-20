import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const auditOrderAccess = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({
    orderId: z.string().uuid(),
    context: z.enum(["customer_detail", "admin_detail"]),
  }).parse(data))
  .handler(async ({ data }) => {
    const { orderId, context } = data;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    try {
      // In a real server function, we might want to know WHO accessed it.
      // We can't easily get the user without the auth middleware here, 
      // but we can record that the access event occurred.
      
      const entry = {
        order_id: orderId,
        status: "access_log",
        note: `Order viewed in ${context}`,
      };

      await supabaseAdmin
        .from("order_status_events")
        .insert(entry);
        
      return { ok: true };
    } catch (e) {
      console.error("Audit logging failed:", e);
      return { ok: false };
    }
  });
