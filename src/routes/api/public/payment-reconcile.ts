import { createFileRoute } from "@tanstack/react-router";
import { runReconciliationSweep } from "@/lib/reconcile-job.server";

/**
 * Scheduled reconciliation endpoint. Call it from pg_cron or any external
 * scheduler every ~10 minutes:
 *   POST https://veggiedoor.com/api/public/payment-reconcile
 *   Header: x-cron-secret: <RECONCILE_CRON_SECRET>
 *
 * When RECONCILE_CRON_SECRET is not configured the endpoint refuses to run,
 * so it can never be triggered anonymously.
 */
function authorized(request: Request): boolean {
  const secret = process.env.RECONCILE_CRON_SECRET;
  if (!secret) return false;
  const provided = request.headers.get("x-cron-secret") ?? "";
  if (provided.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i += 1) diff |= provided.charCodeAt(i) ^ secret.charCodeAt(i);
  return diff === 0;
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
