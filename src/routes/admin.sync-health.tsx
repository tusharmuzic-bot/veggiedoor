import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSyncHealth, syncHealth, getLoopMetrics, type SyncEvent } from "@/lib/sync-health";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Radio,
  MousePointerClick,
  Zap,
  Trash2,
  TrendingDown,
  Gauge,
  Bell,
} from "lucide-react";
import { fetchRecentMetrics, type MetricRow } from "@/lib/propagation-metrics";
import { Timer } from "lucide-react";

export const Route = createFileRoute("/admin/sync-health")({
  component: SyncHealthPage,
  head: () => ({
    meta: [{ title: "Sync health · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

function ago(ts: number | null): string {
  if (!ts) return "never";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

const KIND_META: Record<SyncEvent["kind"], { icon: typeof Activity; tone: string; label: string }> =
  {
    "channel-status": { icon: Radio, tone: "text-blue-600 bg-blue-500/10", label: "Channel" },
    invalidation: {
      icon: RefreshCw,
      tone: "text-emerald-600 bg-emerald-500/10",
      label: "DB change",
    },
    broadcast: { icon: Zap, tone: "text-amber-600 bg-amber-500/10", label: "Broadcast" },
    "focus-refetch": {
      icon: MousePointerClick,
      tone: "text-slate-600 bg-slate-500/10",
      label: "Refocus",
    },
    error: { icon: AlertTriangle, tone: "text-red-600 bg-red-500/10", label: "Error" },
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
      case "subscribed":
        return { color: "bg-emerald-500", label: "Live" };
      case "connecting":
        return { color: "bg-amber-500 animate-pulse", label: "Connecting" };
      case "errored":
        return { color: "bg-red-500", label: "Error" };
      case "closed":
        return { color: "bg-slate-400", label: "Closed" };
      default:
        return { color: "bg-slate-300", label: "Idle" };
    }
  }, [health.status]);

  return (
    <div className="space-y-6" data-testid="admin-sync-health">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">CMS Sync Health</h1>
          <p className="text-sm text-muted-foreground">
            Live view of the realtime pipeline between the CMS and the storefront.
          </p>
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
          <p className="mt-2 text-xs text-muted-foreground">
            Last event: {ago(health.lastEventAt)}
          </p>
        </Card>
        <Card title="Last DB write" icon={CheckCircle2}>
          <p className="text-xl font-bold">
            {ago(lastWrite ? new Date(lastWrite.created_at).getTime() : null)}
          </p>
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

      <RenderLoopCard />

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
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-full ${meta.tone}`}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {meta.label}
                      </span>
                      {ev.table && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono">
                          {ev.table}
                        </span>
                      )}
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

      <PropagationPanel />
      <NotificationDesyncPanel />
      <PricingMismatchPanel />
    </div>
  );
}

function NotificationDesyncPanel() {
  const health = useSyncHealth();
  const desyncs = health.events.filter(e => e.message === "Notification Badge Desync");
  
  if (desyncs.length === 0) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold">
            <Bell className="size-4" /> Notification Sync
          </h2>
          <span className="text-xs text-emerald-600 flex items-center gap-1">
            <CheckCircle2 className="size-3" /> No desync detected
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-red-500/60 bg-red-500/5 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="flex items-center gap-2 font-semibold text-red-700">
          <Bell className="size-4" /> Notification Desync Alerts
        </h2>
        <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold">
          {desyncs.length} issues
        </span>
      </div>
      <div className="space-y-3">
        {desyncs.slice(0, 5).map(d => (
          <div key={d.id} className="text-xs flex items-start gap-2 bg-white/50 p-2 rounded-lg border border-red-200">
            <AlertTriangle className="size-3.5 text-red-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold text-red-900">{d.detail}</p>
              <p className="text-red-700/70">{ago(d.at)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Card({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Activity;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3.5" /> {title}
      </div>
      {children}
    </div>
  );
}

function RenderLoopCard() {
  const { data: m } = useQuery({
    queryKey: ["sync-health", "loop-metrics"],
    queryFn: async () => getLoopMetrics(),
    refetchInterval: 1000,
  });
  const metrics = m ?? getLoopMetrics();
  const alert = metrics.loopDetections > 0;
  return (
    <div
      data-testid="render-loop-metrics"
      className={`rounded-2xl border p-5 ${alert ? "border-red-500/60 bg-red-500/5" : "border-border/60 bg-card"}`}
    >
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Gauge className="size-3.5" /> Widget render-loop monitor
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat
          label="Loops detected"
          value={String(metrics.loopDetections)}
          tone={alert ? "danger" : undefined}
        />
        <Stat label="Peak emits/sec" value={String(metrics.peakEmitsPerSec)} />
        <Stat
          label="Current window"
          value={`${metrics.currentEmitsInWindow}/${metrics.threshold}`}
        />
        <Stat label="Last loop" value={metrics.lastLoopAt ? ago(metrics.lastLoopAt) : "never"} />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Snapshot changes exceeding {metrics.threshold} within {metrics.windowMs}ms are flagged as a
        potential React #185 loop.
      </p>
    </div>
  );
}

function PropagationPanel() {
  const { data, isLoading } = useQuery<MetricRow[]>({
    queryKey: ["propagation-metrics"],
    queryFn: () => fetchRecentMetrics(50),
    refetchInterval: 5000,
  });
  const acked = (data ?? []).filter((r) => r.propagation_ms != null);
  const breaches = acked.filter((r) => r.breached);
  const avg = acked.length
    ? Math.round(acked.reduce((a, r) => a + (r.propagation_ms ?? 0), 0) / acked.length)
    : 0;
  const sorted = [...acked].map((r) => r.propagation_ms ?? 0).sort((a, b) => a - b);
  const p95 = sorted.length
    ? (sorted[Math.floor(sorted.length * 0.95) - 1] ?? sorted[sorted.length - 1])
    : 0;
  return (
    <div className="rounded-2xl border border-border/60 bg-card">
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Timer className="size-4" /> Propagation metrics
        </h2>
        <span className="text-xs text-muted-foreground">
          Last {data?.length ?? 0} admin changes
        </span>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-4">
        <Stat label="Avg" value={acked.length ? `${avg}ms` : "—"} />
        <Stat label="p95" value={acked.length ? `${p95}ms` : "—"} />
        <Stat label="Pending" value={String((data?.length ?? 0) - acked.length)} />
        <Stat
          label=">10s breaches"
          value={String(breaches.length)}
          tone={breaches.length > 0 ? "danger" : undefined}
        />
      </div>
      {isLoading ? null : breaches.length > 0 ? (
        <div className="border-t border-border/60 px-5 py-3 text-xs text-red-600">
          <AlertTriangle className="mr-1 inline size-3" />
          {breaches.length} admin change{breaches.length === 1 ? "" : "s"} took more than 10 seconds
          to reach the storefront. Investigate realtime connectivity.
        </div>
      ) : (
        <div className="border-t border-border/60 px-5 py-3 text-xs text-emerald-600">
          <CheckCircle2 className="mr-1 inline size-3" /> All recent changes propagated under 10
          seconds.
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "danger" }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={`mt-1 text-2xl font-bold ${tone === "danger" ? "text-red-600" : ""}`}>
        {value}
      </p>
    </div>
  );
}

type MismatchRow = {
  id: string;
  kind: "price_changed" | "coupon_rejected";
  previous_total: number;
  server_total: number;
  delta: number;
  coupon_code: string | null;
  items: Array<{ slug?: string; qty?: number; weightGrams?: number; pricingMode?: string | null }>;
  created_at: string;
};

function PricingMismatchPanel() {
  const { data } = useQuery<MismatchRow[]>({
    queryKey: ["pricing-mismatch-events"],
    queryFn: async () => {
      const { data } = await supabase
        .from("pricing_mismatch_events" as never)
        .select("id, kind, previous_total, server_total, delta, coupon_code, items, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      return (data ?? []) as unknown as MismatchRow[];
    },
    refetchInterval: 15000,
  });
  const rows = data ?? [];
  const last24h = rows.filter(
    (r) => Date.now() - new Date(r.created_at).getTime() < 24 * 3600 * 1000,
  );
  const priceChanged = last24h.filter((r) => r.kind === "price_changed").length;
  const couponRejected = last24h.filter((r) => r.kind === "coupon_rejected").length;
  const modeCounts = new Map<string, number>();
  for (const r of last24h)
    for (const it of r.items ?? []) {
      const mode = it.pricingMode ?? "unknown";
      modeCounts.set(mode, (modeCounts.get(mode) ?? 0) + 1);
    }
  const topModes = Array.from(modeCounts.entries()).sort((a, b) => b[1] - a[1]);
  return (
    <div className="rounded-2xl border border-border/60 bg-card">
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <TrendingDown className="size-4" /> Basket-total mismatches
        </h2>
        <span className="text-xs text-muted-foreground">Last 50 checkout attempts</span>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-4">
        <Stat
          label="Last 24h"
          value={String(last24h.length)}
          tone={last24h.length > 0 ? "danger" : undefined}
        />
        <Stat label="Price changed" value={String(priceChanged)} />
        <Stat label="Coupon rejected" value={String(couponRejected)} />
        <Stat
          label="Top pricing mode"
          value={topModes[0] ? `${topModes[0][0]} · ${topModes[0][1]}` : "—"}
        />
      </div>
      {rows.length === 0 ? (
        <div className="border-t border-border/60 px-5 py-3 text-xs text-emerald-600">
          <CheckCircle2 className="mr-1 inline size-3" /> No basket-total mismatches recorded.
        </div>
      ) : (
        <ol className="divide-y divide-border/50 border-t border-border/60">
          {rows.slice(0, 8).map((r) => (
            <li key={r.id} className="flex items-start gap-3 px-5 py-3 text-xs">
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-full ${r.kind === "coupon_rejected" ? "bg-amber-500/10 text-amber-600" : "bg-red-500/10 text-red-600"}`}
              >
                <AlertTriangle className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold uppercase tracking-wider text-muted-foreground">
                    {r.kind.replace("_", " ")}
                  </span>
                  {r.coupon_code && (
                    <span className="rounded-full bg-muted px-2 py-0.5 font-mono">
                      {r.coupon_code}
                    </span>
                  )}
                  <span className="ml-auto text-muted-foreground">
                    {ago(new Date(r.created_at).getTime())}
                  </span>
                </div>
                <p className="mt-0.5">
                  ₹{r.previous_total} → ₹{r.server_total}
                  <span
                    className={`ml-2 font-semibold ${r.delta > 0 ? "text-red-600" : "text-emerald-600"}`}
                  >
                    {r.delta > 0 ? "+" : ""}
                    {r.delta}
                  </span>
                </p>
                <p className="mt-0.5 truncate text-muted-foreground">
                  {(r.items ?? [])
                    .map(
                      (it) => `${it.slug}(${it.pricingMode ?? "?"})×${it.qty}@${it.weightGrams}g`,
                    )
                    .join(", ")}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
