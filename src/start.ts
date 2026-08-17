import { createStart, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";
import { createMiddleware } from "@tanstack/react-start";
import { adminSupabase } from "@/integrations/supabase/admin-client";

// Middleware to attach either admin or customer token to server functions.
// This ensures server functions called from /admin use the admin session,
// while those from storefront use the customer session.
const attachMultiAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    // 1. Try admin session first (higher priority for admin functions)
    const { data: adminData } = await adminSupabase.auth.getSession();
    const adminToken = adminData.session?.access_token;
    
    if (adminToken) {
      return next({
        headers: { Authorization: `Bearer ${adminToken}` },
      });
    }

    // 2. Fall back to shared customer session
    const { data: customerData } = await (await import("@/integrations/supabase/client")).supabase.auth.getSession();
    const customerToken = customerData.session?.access_token;
    
    return next({
      headers: customerToken ? { Authorization: `Bearer ${customerToken}` } : {},
    });
  },
);

function shouldRethrowRouterResponse(error: unknown): boolean {
  if (error instanceof Response) return true;
  if (error != null && typeof error === "object") {
    if ("statusCode" in error) return true;
    if ("redirect" in error || "href" in error || "headers" in error) return true;
  }
  return false;
}

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (shouldRethrowRouterResponse(error)) {
      throw error;
    }
    console.error(error);
    void reportServerErrorSafely(error, "server_function");
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Fire-and-forget so reporting never delays or breaks the response.
async function reportServerErrorSafely(error: unknown, boundary: string) {
  try {
    const { reportServerError } = await import("./lib/error-reporting.server");
    await reportServerError(error, { context: { boundary } });
  } catch {
    /* reporting is best-effort */
  }
}

export const startInstance = createStart(() => ({
  functionMiddleware: [attachMultiAuth],
  requestMiddleware: [errorMiddleware],
}));
