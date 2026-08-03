// Manual sitemap invalidation ping — safe for external callers (Search
// Console, cron). The sitemap route regenerates on every request with a
// short s-maxage, so content is always fresh; this endpoint just confirms
// reachability and returns a timestamp.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/sitemap-ping")({
  server: {
    handlers: {
      GET: async () =>
        new Response(JSON.stringify({ ok: true, at: new Date().toISOString() }), {
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        }),
    },
  },
});
