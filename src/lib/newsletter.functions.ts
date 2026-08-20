import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHmac } from "crypto";

const UNSUBSCRIBE_SECRET = process.env.UNSUBSCRIBE_SECRET || "default_newsletter_secret";

function generateUnsubscribeToken(email: string) {
  return createHmac("sha256", UNSUBSCRIBE_SECRET).update(email).digest("hex");
}

export const subscribeToNewsletter = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ email: z.string().email() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    // 1. Check if already subscribed
    const { data: existing } = await supabaseAdmin
      .from("newsletter_subscriptions" as any)
      .select("id, status")
      .eq("email", data.email)
      .maybeSingle();

    if (existing) {
      if (existing.status === 'unsubscribed') {
        // Re-activate if they were unsubscribed
        await supabaseAdmin
          .from("newsletter_subscriptions" as any)
          .update({ status: 'active', unsubscribed_at: null })
          .eq("id", existing.id);
        return { success: true, message: "Welcome back! Successfully re-subscribed." };
      }
      return { success: true, message: "Already subscribed!" };
    }

    // 2. Insert new subscription
    const { error: insertErr } = await supabaseAdmin
      .from("newsletter_subscriptions" as any)
      .insert({ email: data.email, status: 'active' });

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
      const unsubscribeToken = generateUnsubscribeToken(data.email);
      const unsubscribeUrl = `https://${brandWebsite}/api/public/unsubscribe?email=${encodeURIComponent(data.email)}&token=${unsubscribeToken}`;

      console.log(`[Email] Sending newsletter welcome to ${data.email}. Unsubscribe URL: ${unsubscribeUrl}`);
      // In production, this would use the React Email template + Resend/SendGrid
    } catch (e) {
      console.error("[Newsletter] Welcome email failed:", e);
    }

    return { success: true, message: "Successfully subscribed!" };
  });

export const unsubscribeFromNewsletter = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ email: z.string().email(), token: z.string() }).parse(data))
  .handler(async ({ data }) => {
    const expectedToken = generateUnsubscribeToken(data.email);
    if (data.token !== expectedToken) {
      throw new Error("Invalid unsubscribe token");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    const { error } = await supabaseAdmin
      .from("newsletter_subscriptions" as any)
      .update({ 
        status: 'unsubscribed', 
        unsubscribed_at: new Date().toISOString() 
      })
      .eq("email", data.email);

    if (error) {
      console.error("[Newsletter] Unsubscribe error:", error);
      throw new Error("Failed to unsubscribe");
    }

    return { success: true, message: "Successfully unsubscribed. We're sorry to see you go!" };
  });
