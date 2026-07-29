import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const replaySchema = z.object({
  sessionId: z.string().min(1).max(64),
  route: z.string().max(500).optional(),
  release: z.string().max(120).optional(),
  userAgent: z.string().max(500).optional(),
  fingerprint: z.string().max(64).optional(),
  durationMs: z.number().int().nonnegative().max(3_600_000).optional(),
  // Bounded so a hostile client can't push unbounded payloads into the table.
  events: z.array(z.record(z.unknown())).min(2).max(1000),
});

/**
 * Public sink for crash replays. Unauthenticated on purpose (signed-out
 * crashes matter most) but strictly bounded: max 1000 events per upload and a
 * hard byte ceiling.
 */
export const saveSessionReplay = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => replaySchema.parse(data))
  .handler(async ({ data }) => {
    const serialised = JSON.stringify(data.events);
    if (serialised.length > 2_000_000) {
      return { id: undefined as string | undefined, skipped: "too_large" as const };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("session_replays")
      .insert({
        session_id: data.sessionId,
        route: data.route ?? null,
        release: data.release ?? null,
        user_agent: data.userAgent ?? null,
        fingerprint: data.fingerprint ?? null,
        duration_ms: data.durationMs ?? null,
        event_count: data.events.length,
        events: data.events as never,
      } as never)
      .select("id")
      .single();
    if (error) {
      console.error("[session-replay] insert failed", error.message);
      return { id: undefined as string | undefined };
    }
    return { id: (row as { id: string }).id };
  });
