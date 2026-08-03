import { Link } from "@tanstack/react-router";
import { Radio, ArrowRight } from "lucide-react";
import { useSyncHealth } from "@/lib/sync-health";

function ago(ts: number | null): string {
  if (!ts) return "never";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

export function SyncHealthWidget() {
  const h = useSyncHealth();
  const tone =
    h.status === "subscribed"
      ? "bg-emerald-500"
      : h.status === "errored"
        ? "bg-red-500"
        : h.status === "connecting"
          ? "bg-amber-500 animate-pulse"
          : "bg-slate-400";
  const label =
    h.status === "subscribed"
      ? "Live"
      : h.status === "errored"
        ? "Error"
        : h.status === "connecting"
          ? "Connecting"
          : "Idle";

  return (
    <Link
      to="/admin/sync-health"
      className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 transition-colors hover:border-primary/40"
    >
      <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
        <Radio className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${tone}`} />
          <span className="text-sm font-semibold">CMS Sync: {label}</span>
          {h.errorCount > 0 && (
            <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-600">
              {h.errorCount} err
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          Last invalidation {ago(h.lastInvalidationAt)} · {h.events.length} events
        </p>
      </div>
      <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
