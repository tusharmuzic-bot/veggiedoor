import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHmac } from "crypto";

const UNSUBSCRIBE_SECRET = process.env['UNSUBSCRIBE_SECRET'] || "default_newsletter_secret";

function generateUnsubscribeToken(email: string) {
  return createHmac("sha256", UNSUBSCRIBE_SECRET).update(email).digest("hex");
}

function generateVerificationToken(email: string) {
  // Use a second HMAC or salt to distinguish from unsubscribe token
  return createHmac("sha256", UNSUBSCRIBE_SECRET + "_verify").update(email + Date.now()).digest("hex");
}

export const subscribeToNewsletter = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ email: z.string().email() }).parse(data))
  .handler(async ({ data, request }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    
    // 1. Rate Limiting (Check IP attempts in last hour)
    const oneHourAgo = new Date(Date.now() - 3600000).toISOString();
    const { count } = await supabaseAdmin
      .from("newsletter_subscriptions")
      .select("*", { count: 'exact', head: true })
      .eq("ip_address", ip)
      .gt("last_attempt_at", oneHourAgo);

    if (count && count >= 5) {
      throw new Error("Too many subscription attempts. Please try again later.");
    }

    // 2. Check if already active
    const { data: existing } = await supabaseAdmin
      .from("newsletter_subscriptions")
      .select("id, status, email")
      .eq("email", data.email)
      .maybeSingle();

    if (existing?.status === 'active') {
      return { success: true, message: "Already subscribed!" };
    }

    const verificationToken = generateVerificationToken(data.email);

    if (existing) {
      // Update existing (e.g. if they were unsubscribed or pending)
      await supabaseAdmin
        .from("newsletter_subscriptions")
        .update({ 
          status: 'pending', 
          verification_token: verificationToken,
          ip_address: ip,
          last_attempt_at: new Date().toISOString()
        })
        .eq("id", existing.id);
    } else {
      // 3. Insert new pending subscription
      const { error: insertErr } = await supabaseAdmin
        .from("newsletter_subscriptions")
        .insert({ 
          email: data.email, 
          status: 'pending',
          verification_token: verificationToken,
          ip_address: ip
        });

      if (insertErr) {
        console.error("[Newsletter] Subscription error:", insertErr);
        throw new Error("Failed to subscribe");
      }
    }

    // 4. Send verification email (simulated)
    try {
      const { data: settings } = await supabaseAdmin
        .from("site_settings")
        .select("value")
        .eq("key", "general")
        .maybeSingle();
      
      const config = (settings?.value || {}) as any;
      const brandWebsite = config.brand_website || "veggiedoor.com";
      const verificationUrl = `https://${brandWebsite}/newsletter/verify?token=${verificationToken}&email=${encodeURIComponent(data.email)}`;

      console.log(`[Email] Sending newsletter verification to ${data.email}. Verification URL: ${verificationUrl}`);
      // In production, use your email provider here
    } catch (e) {
      console.error("[Newsletter] Verification email failed:", e);
    }

    return { success: true, message: "Verification email sent! Please check your inbox." };
  });

export const verifySubscription = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ email: z.string().email(), token: z.string() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    const { data: sub, error: fetchErr } = await supabaseAdmin
      .from("newsletter_subscriptions")
      .select("id, verification_token, status")
      .eq("email", data.email)
      .maybeSingle();

    if (fetchErr || !sub) {
      throw new Error("Subscription not found");
    }

    if (sub.status === 'active') {
      return { success: true, message: "Email already verified!" };
    }

    if (sub.verification_token !== data.token) {
      throw new Error("Invalid verification token");
    }

    const { error: updateErr } = await supabaseAdmin
      .from("newsletter_subscriptions")
      .update({ 
        status: 'active', 
        verified_at: new Date().toISOString(),
        verification_token: null 
      })
      .eq("id", sub.id);

    if (updateErr) {
      throw new Error("Failed to verify subscription");
    }

    return { success: true, message: "Successfully verified! Welcome to our newsletter." };
  });

export const listSubscribers = createServerFn({ method: "GET" })
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("newsletter_subscriptions")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data;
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
      .from("newsletter_subscriptions")
      .update({ 
        status: 'unsubscribed', 
        unsubscribed_at: new Date().toISOString() 
      })
      .eq("email", data.email);

    if (error) {
      console.error("[Newsletter] Unsubscribe error:", error);
      throw new Error("Failed to unsubscribe");
    }

    return { success: true, message: "Successfully unsubscribed." };
  });
