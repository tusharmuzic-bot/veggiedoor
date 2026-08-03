import { createFileRoute } from "@tanstack/react-router";
import { runReconciliationSweep } from "@/lib/reconcile-job.server";

/**
 * Scheduled reconciliation endpoint. Called by pg_cron every 15 minutes:
 *   POST https://veggiedoor.com/api/public/payment-reconcile
 *   Header: apikey: <supabase publishable key>   (or x-cron-secret: <CRON_SECRET>)
 *
 * Without a matching credential the endpoint refuses to run, so it can never
 * be triggered anonymously.
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function authorized(request: Request): boolean {
  const provided = request.headers.get("x-cron-secret") ?? "";
  for (const secret of [process.env.RECONCILE_CRON_SECRET, process.env.CRON_SECRET]) {
    if (secret && constantTimeEqual(provided, secret)) return true;
  }
  const apikey = request.headers.get("apikey") ?? "";
  for (const key of [
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  ]) {
    if (key && constantTimeEqual(apikey, key)) return true;
  }
  return false;
}

export const Route = createFileRoute("/api/public/payment-reconcile")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        if (!authorized(request)) return new Response("Unauthorized", { status: 401 });
        const result = await runReconciliationSweep("cron");
        return Response.json(result, { status: result.ok ? 200 : 500 });
      },
    },
  },
});
