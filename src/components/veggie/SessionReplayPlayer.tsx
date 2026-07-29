// rrweb replay viewer for admin triage. Loaded lazily and client-only: the
// player writes directly to the DOM and has no SSR story.
import { useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export default function SessionReplayPlayer({ replayId }: { replayId: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">("loading");
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;

    void (async () => {
      try {
        const { data, error } = await supabase
          .from("session_replays")
          .select("events, duration_ms")
          .eq("id", replayId)
          .maybeSingle();
        if (error) throw new Error(error.message);
        const events = (data?.events ?? []) as unknown[];
        if (disposed) return;
        if (events.length < 2) {
          setStatus("empty");
          return;
        }

        const [{ default: Player }] = await Promise.all([
          import("rrweb-player"),
          import("rrweb-player/dist/style.css"),
        ]);
        if (disposed || !hostRef.current) return;
        hostRef.current.innerHTML = "";
        const width = Math.min(hostRef.current.clientWidth || 900, 1100);
        const player = new Player({
          target: hostRef.current,
          props: {
            events: events as never,
            width,
            height: Math.round((width * 9) / 16),
            autoPlay: false,
            speedOption: [1, 2, 4, 8],
          },
        });
        cleanup = () => {
          try {
            (player as unknown as { $destroy?: () => void }).$destroy?.();
          } catch {
            /* already torn down */
          }
        };
        setStatus("ready");
      } catch (e) {
        if (disposed) return;
        setMessage(e instanceof Error ? e.message : String(e));
        setStatus("error");
      }
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [replayId]);

  return (
    <div>
      {status === "loading" && <p className="text-xs text-muted-foreground">Loading replay…</p>}
      {status === "empty" && (
        <p className="text-xs text-muted-foreground">This replay has no usable frames.</p>
      )}
      {status === "error" && (
        <p className="text-xs text-destructive">Could not load replay: {message}</p>
      )}
      <div ref={hostRef} className="overflow-auto rounded-2xl bg-muted/30" />
    </div>
  );
}
