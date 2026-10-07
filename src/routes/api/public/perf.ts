// Receives anonymous page-speed samples from real visitors (no personal data).
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const n = (max: number) => z.number().finite().min(0).max(max).optional();
const Sample = z.object({
  path: z.string().max(200).regex(/^\//),
  device: z.enum(["mobile", "desktop"]),
  ttfb_ms: n(120_000),
  fcp_ms: n(120_000),
  lcp_ms: n(120_000),
  cls: n(10),
  page_kb: n(1_000_000),
  image_kb: n(1_000_000),
  image_count: n(10_000),
});

export const Route = createFileRoute("/api/public/perf")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const len = Number(request.headers.get("content-length") ?? 0);
        if (len > 2000) return new Response("Too large", { status: 413 });
        let parsed;
        try {
          parsed = Sample.parse(JSON.parse(await request.text()));
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        const r = (v?: number) => (v == null ? null : Math.round(v));
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("perf_samples").insert({
          kind: "visit",
          path: parsed.path.split("?")[0],
          device: parsed.device,
          ttfb_ms: r(parsed.ttfb_ms),
          fcp_ms: r(parsed.fcp_ms),
          lcp_ms: r(parsed.lcp_ms),
          cls: parsed.cls ?? null,
          page_kb: r(parsed.page_kb),
          image_kb: r(parsed.image_kb),
          image_count: r(parsed.image_count),
        });
        return new Response(null, { status: 204 });
      },
    },
  },
});
