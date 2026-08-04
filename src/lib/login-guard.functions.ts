// Public server functions backing login protection. These are intentionally
// unauthenticated (they run *before* sign-in), but they only ever return
// counters — never account existence or credential details.
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

export const checkLoginGuard = createServerFn({ method: "POST" })
  .inputValidator((data: { email?: string }) => ({
    email: typeof data?.email === "string" ? data.email : "",
  }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { evaluateLoginGuard, normalizeIdentifier, clientIpFrom } = await import(
      "./login-guard.server"
    );
    const req = getRequest();
    const ip = clientIpFrom(req?.headers ?? new Headers());
    return evaluateLoginGuard(supabaseAdmin, normalizeIdentifier(data.email), ip);
  });

export const recordLoginAttempt = createServerFn({ method: "POST" })
  .inputValidator((data: { email?: string; success?: boolean; reason?: string }) => ({
    email: typeof data?.email === "string" ? data.email : "",
    success: data?.success === true,
    reason: typeof data?.reason === "string" ? data.reason.slice(0, 200) : null,
  }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { evaluateLoginGuard, normalizeIdentifier, clientIpFrom } = await import(
      "./login-guard.server"
    );
    const req = getRequest();
    const headers = req?.headers ?? new Headers();
    const ip = clientIpFrom(headers);
    const identifier = normalizeIdentifier(data.email);

    await supabaseAdmin.from("auth_login_attempts").insert({
      identifier,
      ip_address: ip,
      user_agent: (headers.get("user-agent") ?? "").slice(0, 300),
      success: data.success,
      reason: data.reason,
    });

    const status = await evaluateLoginGuard(supabaseAdmin, identifier, ip);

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
