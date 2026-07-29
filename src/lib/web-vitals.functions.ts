import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const metricSchema = z.object({
  metric: z.enum(["LCP", "CLS", "INP", "FCP", "TTFB"]),
  value: z.number().finite().nonnegative().max(1_000_000),
  rating: z.enum(["good", "needs-improvement", "poor"]),
  route: z.string().max(500).optional(),
  release: z.string().max(120).optional(),
  sessionId: z.string().max(64).optional(),
  userId: z.string().uuid().optional(),
  navigationType: z.string().max(40).optional(),
  userAgent: z.string().max(500).optional(),
  context: z.record(z.unknown()).optional(),
});

const batchSchema = z.object({ metrics: z.array(metricSchema).min(1).max(20) });

/**
 * Public sink for Web Vitals beacons. Signed-out visitors report too, so this
 * is unauthenticated by design — it only writes bounded, validated rows.
 */
export const recordWebVitals = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => batchSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rows = data.metrics.map((m) => ({
      metric: m.metric,
      value: m.value,
      rating: m.rating,
      route: m.route ?? null,
      release: m.release ?? null,
      session_id: m.sessionId ?? null,
      user_id: m.userId ?? null,
      navigation_type: m.navigationType ?? null,
      user_agent: m.userAgent ?? null,
      context: (m.context ?? {}) as never,
    }));
    const { error } = await supabaseAdmin.from("web_vitals").insert(rows as never);
    if (error) console.error("[web-vitals] insert failed", error.message);
    return { ok: !error };
  });
