import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const subscribeToNewsletter = createServerFn({ method: "POST" })
  .inputValidator(z.object({ email: z.string().email() }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    // 1. Check if already subscribed
    const { data: existing } = await supabaseAdmin
      .from("newsletter_subscriptions" as any)
      .select("id")
      .eq("email", data.email)
      .maybeSingle();

    if (existing) {
      return { success: true, message: "Already subscribed!" };
    }

    // 2. Insert new subscription
    const { error: insertErr } = await supabaseAdmin
      .from("newsletter_subscriptions" as any)
      .insert({ email: data.email });

    if (insertErr) {
      console.error("[Newsletter] Subscription error:", insertErr);
      throw new Error("Failed to subscribe");
    }

    // 3. Send welcome email (simulated for now, matching order-email pattern)
    try {
      const { data: settings } = await supabaseAdmin
        .from("site_settings")
        .select("value")
        .eq("key", "general")
        .maybeSingle();
      
      const config = (settings?.value || {}) as any;
      const brandName = config.brand_name || "VeggieDoor";
      const brandWebsite = config.brand_website || "veggiedoor.com";
      const logoUrl = config.logo_url;

      console.log(`[Email] Sending newsletter welcome to ${data.email}`);
      // In production, this would use the React Email template + Resend/SendGrid
      // We are following the project's existing server function pattern
    } catch (e) {
      console.error("[Newsletter] Welcome email failed:", e);
    }

    return { success: true, message: "Successfully subscribed!" };
  });
