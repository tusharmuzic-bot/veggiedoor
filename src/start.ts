import { createStart, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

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
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware],
}));
