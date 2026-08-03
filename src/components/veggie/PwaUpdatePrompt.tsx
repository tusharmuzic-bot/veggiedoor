import { useEffect, useRef, useState } from "react";
import { RefreshCcw, X } from "lucide-react";
import { toast } from "sonner";
import { registerVeggieSW } from "@/lib/pwa";
import { trackPwa } from "@/lib/pwa-analytics";

export function PwaUpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [reloading, setReloading] = useState(false);
  const updaterRef = useRef<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const idle =
      (window as unknown as { requestIdleCallback?: (cb: () => void) => number })
        .requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1200));
    const handle = idle(() => {
      updaterRef.current = registerVeggieSW({
        onNeedRefresh: () => setNeedRefresh(true),
        onOfflineReady: () => {},
      });
    });
    return () => {
      if (typeof handle === "number") clearTimeout(handle);
    };
  }, []);

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="glass-strong fixed inset-x-3 z-[60] flex items-center gap-3 rounded-2xl px-4 py-3 shadow-2xl md:inset-x-auto md:right-6 md:left-auto md:max-w-sm"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 5.5rem)" }}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
        <RefreshCcw className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">New version available</p>
        <p className="text-xs text-muted-foreground">Reload to get the latest features.</p>
      </div>
      <button
        onClick={async () => {
          if (reloading) return;
          trackPwa("pwa_update_accepted");
          setReloading(true);
          try {
            await updaterRef.current?.(true);
          } catch (err) {
            setReloading(false);
            toast.error("Update failed. Please refresh the page manually.");
            trackPwa("pwa_update_reload_failed", {
              message: (err as Error)?.message ?? String(err),
            });
          }
        }}
        disabled={reloading}
        className="min-h-9 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-70"
      >
        {reloading ? "Updating…" : "Update"}
      </button>
      <button
        onClick={() => {
          trackPwa("pwa_update_dismissed");
          setNeedRefresh(false);
        }}
        aria-label="Dismiss update"
        className="grid min-h-9 min-w-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
