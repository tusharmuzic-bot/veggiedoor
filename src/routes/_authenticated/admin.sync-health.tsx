import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSyncHealth, syncHealth, type SyncEvent } from "@/lib/sync-health";
import { Activity, AlertTriangle, CheckCircle2, RefreshCw, Radio, MousePointerClick, Zap, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/sync-health")({
  component: SyncHealthPage,
  head: () => ({ meta: [{ title: "Sync health · Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
});

function ago(ts: number | null): string {
  if (!ts) return "never";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

const KIND_META: Record<SyncEvent["kind"], { icon: typeof Activity; tone: string; label: string }> = {
  "channel-status": { icon: Radio, tone: "text-blue-600 bg-blue-500/10", label: "Channel" },
  "invalidation": { icon: RefreshCw, tone: "text-emerald-600 bg-emerald-500/10", label: "DB change" },
  "broadcast": { icon: Zap, tone: "text-amber-600 bg-amber-500/10", label: "Broadcast" },
  "focus-refetch": { icon: MousePointerClick, tone: "text-slate-600 bg-slate-500/10", label: "Refocus" },
  "error": { icon: AlertTriangle, tone: "text-red-600 bg-red-500/10", label: "Error" },
};

function SyncHealthPage() {
  const health = useSyncHealth();
  const { data: lastWrite } = useQuery({
    queryKey: ["sync-health", "last-write"],
    queryFn: async () => {
      const { data } = await supabase
        .from("admin_activity_log")
        .select("action, entity, actor_email, created_at")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
    refetchInterval: 5000,
  });

  const statusMeta = useMemo(() => {
    switch (health.status) {
      case "subscribed": return { color: "bg-emerald-500", label: "Live" };
      case "connecting": return { color: "bg-amber-500 animate-pulse", label: "Connecting" };
      case "errored": return { color: "bg-red-500", label: "Error" };
      case "closed": return { color: "bg-slate-400", label: "Closed" };
      default: return { color: "bg-slate-300", label: "Idle" };
    }
  }, [health.status]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">CMS Sync Health</h1>
          <p className="text-sm text-muted-foreground">Live view of the realtime pipeline between the CMS and the storefront.</p>
        </div>
        <button
          onClick={() => syncHealth.clear()}
          className="flex items-center gap-2 rounded-full border border-border/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
        >
          <Trash2 className="size-3.5" /> Clear log
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Realtime stream" icon={Radio}>
          <div className="flex items-center gap-2">
            <span className={`size-2.5 rounded-full ${statusMeta.color}`} />
            <span className="text-xl font-bold">{statusMeta.label}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Last event: {ago(health.lastEventAt)}</p>
        </Card>
        <Card title="Last DB write" icon={CheckCircle2}>
          <p className="text-xl font-bold">{ago(lastWrite ? new Date(lastWrite.created_at).getTime() : null)}</p>
          <p className="mt-2 truncate text-xs text-muted-foreground">
            {lastWrite ? `${lastWrite.action} · ${lastWrite.entity}` : "No writes recorded yet"}
          </p>
        </Card>
        <Card title="Last invalidation" icon={RefreshCw}>
          <p className="text-xl font-bold">{ago(health.lastInvalidationAt)}</p>
          <p className="mt-2 text-xs text-muted-foreground">Storefront cache refresh</p>
        </Card>
        <Card title="Recent errors" icon={AlertTriangle}>
          <p className="text-xl font-bold">{health.errorCount}</p>
          <p className="mt-2 text-xs text-muted-foreground">This session</p>
        </Card>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
          <h2 className="font-semibold">Event log</h2>
          <span className="text-xs text-muted-foreground">{health.events.length} events</span>
        </div>
        {health.events.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No events yet. Save something in the CMS to see live sync activity.
          </div>
        ) : (
          <ol className="divide-y divide-border/50">
            {health.events.map((ev) => {
              const meta = KIND_META[ev.kind];
              const Icon = meta.icon;
              return (
                <li key={ev.id} className="flex items-start gap-3 px-5 py-3">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${meta.tone}`}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{meta.label}</span>
                      {ev.table && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono">{ev.table}</span>}
                      <span className="ml-auto text-xs text-muted-foreground">{ago(ev.at)}</span>
                    </div>
                    <p className="mt-0.5 text-sm">{ev.message}</p>
                    {ev.detail && <p className="mt-1 text-xs text-red-600">{ev.detail}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

function Card({ title, icon: Icon, children }: { title: string; icon: typeof Activity; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3.5" /> {title}
      </div>
      {children}
    </div>
  );
}