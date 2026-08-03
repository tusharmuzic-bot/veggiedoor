import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminSupabase } from "@/integrations/supabase/admin-client";
import { retryWebhookDelivery, runPaymentReconciliation } from "@/lib/payment-ops.functions";
import { getPaymentConfigStatus, sendWebhookSelfTest } from "@/lib/payment-config.functions";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Loader2,
  Webhook,
  Timer,
  Send,
  BellRing,
  Download,
} from "lucide-react";
import { deliveriesToCsv, downloadCsv, type CsvDelivery } from "@/lib/webhook-csv";

export const Route = createFileRoute("/admin/webhooks")({
  component: WebhookStatusPage,
  head: () => ({
    meta: [{ title: "Webhook status · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

type Delivery = {
  id: string;
  event_id: string | null;
  event_type: string | null;
  order_id: string | null;
  payment_id: string | null;
  signature_valid: boolean;
  status: string;
  reason: string | null;
  attempts: number;
  received_at: string;
  processed_at: string | null;
  payload: unknown;
};

type Run = {
  id: string;
  source: string;
  checked: number;
  changed: number;
  failed: number;
  duration_ms: number | null;
  created_at: string;
};

const STATUS_META: Record<string, { tone: string; icon: typeof CheckCircle2; label: string }> = {
  processed: { tone: "text-emerald-600 bg-emerald-500/10", icon: CheckCircle2, label: "Processed" },
  duplicate: { tone: "text-slate-600 bg-slate-500/10", icon: CheckCircle2, label: "Duplicate" },
  ignored: { tone: "text-slate-600 bg-slate-500/10", icon: CheckCircle2, label: "Ignored" },
  rejected: { tone: "text-red-600 bg-red-500/10", icon: AlertTriangle, label: "Failed" },
  invalid_signature: {
    tone: "text-red-600 bg-red-500/10",
    icon: ShieldAlert,
    label: "Bad signature",
  },
  received: { tone: "text-amber-600 bg-amber-500/10", icon: Timer, label: "Received" },
};

function when(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function WebhookStatusPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "failed">("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const deliveries = useQuery({
    queryKey: ["admin", "webhook-deliveries", filter],
    queryFn: async (): Promise<Delivery[]> => {
      let q = adminSupabase
        .from("webhook_deliveries")
        .select(
          "id, event_id, event_type, order_id, payment_id, signature_valid, status, reason, attempts, received_at, processed_at, payload",
        )
        .order("received_at", { ascending: false })
        .limit(100);
      if (filter === "failed") q = q.in("status", ["rejected", "invalid_signature", "received"]);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as Delivery[];
    },
    refetchInterval: 15000,
  });

  const runs = useQuery({
    queryKey: ["admin", "reconciliation-runs"],
    queryFn: async (): Promise<Run[]> => {
      const { data, error } = await adminSupabase
        .from("reconciliation_runs")
        .select("id, source, checked, changed, failed, duration_ms, created_at")
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw new Error(error.message);
      return (data ?? []) as Run[];
    },
    refetchInterval: 30000,
  });

  const config = useQuery({
    queryKey: ["admin", "payment-config"],
    queryFn: () => getPaymentConfigStatus({ data: undefined }),
    refetchInterval: 60000,
  });

  const selfTest = useMutation({
    mutationFn: () => sendWebhookSelfTest({ data: undefined }),
    onSuccess: (r) => {
      if (r.signatureVerified) {
        toast.success(
          `Signature verified · HTTP ${r.httpStatus} · ${r.deliveryStatus ?? "processed"}`,
        );
      } else {
        toast.error(r.reason ?? `Signature verification failed (HTTP ${r.httpStatus})`);
      }
      qc.invalidateQueries({ queryKey: ["admin", "webhook-deliveries"] });
      qc.invalidateQueries({ queryKey: ["admin", "payment-config"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const retry = useMutation({
    mutationFn: (id: string) => retryWebhookDelivery({ data: { id } }),
    onSuccess: (r) => {
      if (r.ok) toast.success("Delivery reprocessed");
      else toast.error(r.reason ?? "Retry failed");
      qc.invalidateQueries({ queryKey: ["admin", "webhook-deliveries"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sweep = useMutation({
    mutationFn: () => runPaymentReconciliation({ data: undefined }),
    onSuccess: (r) => {
      toast.success(
        `Reconciled ${r.checked} order${r.checked === 1 ? "" : "s"} · ${r.changed} corrected`,
      );
      qc.invalidateQueries({ queryKey: ["admin", "reconciliation-runs"] });
      qc.invalidateQueries({ queryKey: ["admin", "webhook-deliveries"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stats = useMemo(() => {
    const rows = deliveries.data ?? [];
    return {
      total: rows.length,
      failed: rows.filter((r) => r.status === "rejected" || r.status === "invalid_signature")
        .length,
      badSignature: rows.filter((r) => !r.signature_valid).length,
      lastAt: rows[0]?.received_at ?? null,
    };
  }, [deliveries.data]);

  function exportCsv(scope: "shown" | "failed") {
    const rows = (deliveries.data ?? []).filter((d) =>
      scope === "shown"
        ? true
        : d.status === "rejected" || d.status === "invalid_signature" || !d.signature_valid,
    );
    if (rows.length === 0) {
      toast.error("There is nothing to export yet");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadCsv(
      `webhook-deliveries-${scope}-${stamp}.csv`,
      deliveriesToCsv(rows as unknown as CsvDelivery[]),
    );
    toast.success(`Exported ${rows.length} delivery record${rows.length === 1 ? "" : "s"}`);
  }

  return (
    <div className="space-y-6" data-testid="admin-webhooks">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Webhook className="size-6" /> Webhook status
          </h1>
          <p className="text-sm text-muted-foreground">
            Razorpay deliveries, signature verification and payment reconciliation.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => selfTest.mutate()}
            disabled={selfTest.isPending}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60"
          >
            {selfTest.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}{" "}
            Send signed test
          </button>
          <button
            onClick={() => deliveries.refetch()}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            <RefreshCw className="size-4" /> Refresh
          </button>
          <button
            onClick={() => exportCsv("shown")}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
            data-testid="export-webhook-logs"
          >
            <Download className="size-4" /> Export logs
          </button>
          <button
            onClick={() => exportCsv("failed")}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            <Download className="size-4" /> Export failures
          </button>
          <button
            onClick={() => sweep.mutate()}
            disabled={sweep.isPending}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {sweep.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Timer className="size-4" />
            )}{" "}
            Run reconciliation
          </button>
        </div>
      </div>

      {config.data?.stale && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4" role="alert">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-700">
            <BellRing className="size-4" /> No webhook delivery in the last{" "}
            {config.data.alerts.window_minutes} minutes
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Last delivery:{" "}
            {config.data.lastDelivery.at ? when(config.data.lastDelivery.at) : "never"} · Failures:{" "}
            {config.data.counts.failed} · Signature failures: {config.data.counts.signatureFailures}
          </p>
          <div className="mt-2 flex flex-wrap gap-3 text-sm font-semibold">
            <button
              onClick={() => setFilter("failed")}
              className="text-amber-900 underline-offset-4 hover:underline"
            >
              See failing deliveries
            </button>
            <button
              onClick={() => selfTest.mutate()}
              className="text-amber-900 underline-offset-4 hover:underline"
            >
              Send signed test
            </button>
            <Link
              to="/admin/payments-config"
              className="text-amber-900 underline-offset-4 hover:underline"
            >
              Payment configuration →
            </Link>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: "Deliveries shown", value: stats.total },
          { label: "Failed", value: stats.failed },
          { label: "Signature failures", value: stats.badSignature },
          { label: "Last delivery", value: stats.lastAt ? when(stats.lastAt) : "none yet" },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-border/60 bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{card.label}</p>
            <p className="mt-1 truncate text-lg font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        {(["all", "failed"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filter === f ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted"}`}
          >
            {f === "all" ? "All events" : "Needs attention"}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
        {deliveries.isLoading ? (
          <p className="p-6 text-sm text-muted-foreground">Loading deliveries…</p>
        ) : deliveries.error ? (
          <p className="p-6 text-sm text-destructive">{(deliveries.error as Error).message}</p>
        ) : (deliveries.data ?? []).length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            No webhook deliveries recorded yet. Point Razorpay at{" "}
            <code>/api/public/razorpay-webhook</code> and events will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {(deliveries.data ?? []).map((d) => {
              const meta = STATUS_META[d.status] ?? STATUS_META.received;
              const Icon = meta.icon;
              const canRetry = d.signature_valid && d.status !== "processed";
              return (
                <li key={d.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.tone}`}
                    >
                      <Icon className="size-3.5" /> {meta.label}
                    </span>
                    <span className="font-mono text-sm font-semibold">
                      {d.event_type ?? "unknown"}
                    </span>
                    <span className="text-xs text-muted-foreground">{when(d.received_at)}</span>
                    {d.attempts > 1 && (
                      <span className="text-xs text-muted-foreground">· {d.attempts} attempts</span>
                    )}
                    <div className="ml-auto flex items-center gap-2">
                      <button
                        onClick={() => setExpanded(expanded === d.id ? null : d.id)}
                        className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
                      >
                        {expanded === d.id ? "Hide" : "Details"}
                      </button>
                      {canRetry && (
                        <button
                          onClick={() => retry.mutate(d.id)}
                          disabled={retry.isPending}
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
                        >
                          {retry.isPending ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <RefreshCw className="size-3" />
                          )}{" "}
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Payment {d.payment_id ?? "—"} · Order {d.order_id ?? "unresolved"}
                    {d.reason ? ` · ${d.reason}` : ""}
                  </p>
                  {expanded === d.id && (
                    <pre className="mt-3 max-h-72 overflow-auto rounded-xl bg-muted/60 p-3 text-xs">
                      {JSON.stringify(d.payload, null, 2)}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-border/60 bg-card p-4">
        <h2 className="text-lg font-bold">Reconciliation runs</h2>
        <p className="text-sm text-muted-foreground">
          Each run re-reads Razorpay for unsettled orders from the last 72 hours and corrects the
          database.
        </p>
        <ul className="mt-3 divide-y divide-border/60 text-sm">
          {(runs.data ?? []).length === 0 && (
            <li className="py-3 text-muted-foreground">No runs recorded yet.</li>
          )}
          {(runs.data ?? []).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold uppercase">
                {r.source}
              </span>
              <span>{when(r.created_at)}</span>
              <span className="text-muted-foreground">
                checked {r.checked} · corrected {r.changed} · failed {r.failed}
                {r.duration_ms != null ? ` · ${r.duration_ms}ms` : ""}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
