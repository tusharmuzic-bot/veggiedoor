// Public server functions backing login protection. These are intentionally
// unauthenticated (they run *before* sign-in), but they only ever return
// counters — never account existence or credential details.
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";

export const checkLoginGuard = createServerFn({ method: "POST" })
  .inputValidator((data: { email?: string }) => ({
    email: typeof data?.email === "string" ? data.email : "",
  }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const {
      evaluateLoginGuard,
      normalizeIdentifier,
      clientIpFrom,
      loadLoginPolicy,
      setRateLimitHeaders,
      publishSecurityMetric,
    } = await import("./login-guard.server");
    const req = getRequest();
    const ip = clientIpFrom(req?.headers ?? new Headers());
    const policy = loadLoginPolicy();
    const status = await evaluateLoginGuard(supabaseAdmin, normalizeIdentifier(data.email), ip, policy);

    setRateLimitHeaders(setResponseHeader, status, policy);

    if (!status.allowed) {
      await publishSecurityMetric(supabaseAdmin, `login_${status.reason}`, { email: data.email, ip });
    }

    return status;
  });

export const recordLoginAttempt = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      email?: string;
      success?: boolean;
      reason?: string;
      challenge?: { signature: string; answer: number };
    }) => ({
      email: typeof data?.email === "string" ? data.email : "",
      success: data?.success === true,
      reason: typeof data?.reason === "string" ? data.reason.slice(0, 200) : null,
      challenge: data?.challenge,
    }),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const {
      evaluateLoginGuard,
      normalizeIdentifier,
      clientIpFrom,
      loadLoginPolicy,
      setRateLimitHeaders,
      verifyChallenge,
      publishSecurityMetric,
    } = await import("./login-guard.server");
    const req = getRequest();
    const headers = req?.headers ?? new Headers();
    const ip = clientIpFrom(headers);
    const identifier = normalizeIdentifier(data.email);
    const policy = loadLoginPolicy();

    // Verify challenge if the guard requires one.
    const preStatus = await evaluateLoginGuard(supabaseAdmin, identifier, ip, policy);
    let challengeVerified = false;

    if (preStatus.requiresChallenge) {
      if (
        data.challenge &&
        verifyChallenge(identifier, ip, data.challenge.answer, data.challenge.signature)
      ) {
        challengeVerified = true;
      } else {
        // Challenge failed or was missing when required.
        const failStatus = { ...preStatus, allowed: false, reason: "challenge_failed" as const };
        setRateLimitHeaders(setResponseHeader, failStatus, policy);
        await publishSecurityMetric(supabaseAdmin, "login_challenge_failed", { email: data.email, ip });
        return failStatus;
      }
    }

    await supabaseAdmin.from("auth_login_attempts").insert({
      identifier,
      ip_address: ip,
      user_agent: (headers.get("user-agent") ?? "").slice(0, 300),
      success: data.success,
      reason: data.reason,
      challenge_verified: challengeVerified,
    });

    // Mirror login attempt to security audit if it's significant
    if (!data.success || preStatus.requiresChallenge) {
      await supabaseAdmin.from("admin_activity_log" as never).insert({
        action: `auth.login_${data.success ? "success" : "failure"}`,
        entity: "auth_login_attempts",
        metadata: {
          reason: data.reason,
          challenge_verified: challengeVerified,
          requires_challenge: preStatus.requiresChallenge,
          ip,
          identifier,
        },
      } as never);
    }


    await publishSecurityMetric(supabaseAdmin, data.success ? "login_success" : "login_failure", {
      email: data.email,
      ip,
    });

    const status = await evaluateLoginGuard(supabaseAdmin, identifier, ip, policy);
    setRateLimitHeaders(setResponseHeader, status, policy);

    // Escalations (challenge / rate limit / lockout) notify administrators.
    if (!data.success) {
      const { maybeAlertSuspiciousLogin } = await import("./login-alerts.server");
      await maybeAlertSuspiciousLogin(supabaseAdmin, {
        identifier,
        ip,
        userAgent: headers.get("user-agent"),
        status,
      });
    }

    return status;
  });

export const recordSignupEvent = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      email: string;
      event: "signup_attempt" | "email_verification_sent" | "email_verified";
      success: boolean;
      metadata?: any;
    }) => ({
      email: data.email,
      event: data.event,
      success: data.success,
      metadata: data.metadata || {},
    }),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { normalizeIdentifier, clientIpFrom } = await import("./login-guard.server");
    const req = getRequest();
    const headers = req?.headers ?? new Headers();
    const ip = clientIpFrom(headers);
    const identifier = normalizeIdentifier(data.email);
    const userAgent = (headers.get("user-agent") ?? "").slice(0, 300);

    // Record in specialized audit table
    await supabaseAdmin.from("auth_audit_logs" as never).insert({
      identifier,
      ip_address: ip,
      user_agent: userAgent,
      event_type: data.event,
      success: data.success,
      metadata: data.metadata,
    } as never);


    // Record in general admin activity log for the dashboard
    await supabaseAdmin.from("admin_activity_log" as never).insert({
      action: `auth.${data.event}`,
      entity: "auth_audit_logs",
      metadata: {
        ...data.metadata,
        ip,
        userAgent,
        identifier,
      },
    } as never);

    // Monitor patterns
    const { monitorSignupPatterns } = await import("./login-alerts.server");
    await monitorSignupPatterns(supabaseAdmin, data.email, ip, userAgent);



    return { success: true };
  });

export const resendVerificationLink = createServerFn({ method: "POST" })
  .inputValidator((data: { email: string }) => ({
    email: typeof data?.email === "string" ? data.email : "",
  }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { normalizeIdentifier, clientIpFrom } = await import("./login-guard.server");
    const req = getRequest();
    const headers = req?.headers ?? new Headers();
    const ip = clientIpFrom(headers);
    const identifier = normalizeIdentifier(data.email);

    // Rate limiting for resend button: max 3 attempts per 30 mins
    const windowStart = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { count } = await supabaseAdmin
      .from("auth_audit_logs" as never)
      .select("*", { count: "exact", head: true })
      .eq("identifier", identifier)
      .eq("event_type", "email_verification_sent")
      .gte("created_at", windowStart);

    if ((count ?? 0) >= 3) {
      return { 
        success: true, 
        message: "If your email is valid, a fresh link has been sent." 
      };
    }

    const { error } = await supabaseAdmin.auth.admin.generateLink({
      type: "signup",
      email: data.email,
      password: Math.random().toString(36).slice(-12) + "!", // Placeholder password for the link generator
    });


    await supabaseAdmin.from("auth_audit_logs" as never).insert({
      identifier,
      ip_address: ip,
      user_agent: (headers.get("user-agent") ?? "").slice(0, 300),
      event_type: "email_verification_sent",
      success: !error,
      metadata: { is_resend: true, error: error?.message },
    } as never);

    return { 
      success: true, 
      message: "If your email is valid, a fresh link has been sent." 
    };
  });


