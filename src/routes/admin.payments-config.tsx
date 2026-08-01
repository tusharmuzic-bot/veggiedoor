import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, KeyRound, Loader2, ShieldAlert, Send, Save, XCircle } from "lucide-react";
import {
  getPaymentConfigStatus,
  sendWebhookSelfTest,
  updateWebhookAlertConfig,
  getPaymentAuditTrail,
  saveRazorpayKeys,
  type SelfTestResult,
} from "@/lib/payment-config.functions";

export const Route = createFileRoute("/admin/payments-config")({
  component: PaymentConfigPage,
  head: () => ({ meta: [{ title: "Payment config · Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
});

function when(iso: string | null): string {
  if (!iso) return "never";
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function PaymentConfigPage() {
  const qc = useQueryClient();
  const [test, setTest] = useState<SelfTestResult | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [windowMinutes, setWindowMinutes] = useState(1440);
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");

  const status = useQuery({
    queryKey: ["admin", "payment-config"],
    queryFn: () => getPaymentConfigStatus({ data: undefined }),
    refetchInterval: 60000,
  });

  const audit = useQuery({
    queryKey: ["admin", "payment-audit"],
    queryFn: () => getPaymentAuditTrail({ data: undefined }),
    refetchInterval: 60000,
  });

  useEffect(() => {
    if (status.data) {
      setEnabled(status.data.alerts.enabled);
      setWindowMinutes(status.data.alerts.window_minutes);
    }
  }, [status.data]);

  const selfTest = useMutation({
    mutationFn: () => sendWebhookSelfTest({ data: undefined }),
    onSuccess: (r) => {
      setTest(r);
      if (r.signatureVerified) toast.success("Signature verified by the webhook endpoint");
      else toast.error(r.reason ?? "Signature verification failed");
      qc.invalidateQueries({ queryKey: ["admin", "payment-config"] });
      qc.invalidateQueries({ queryKey: ["admin", "webhook-deliveries"] });
      qc.invalidateQueries({ queryKey: ["admin", "payment-audit"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveAlerts = useMutation({
    mutationFn: () => updateWebhookAlertConfig({ data: { enabled, window_minutes: windowMinutes } }),
    onSuccess: () => {
      toast.success("Alert settings saved");
      qc.invalidateQueries({ queryKey: ["admin", "payment-config"] });
      qc.invalidateQueries({ queryKey: ["admin", "payment-audit"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveKeys = useMutation({
    mutationFn: () =>
      saveRazorpayKeys({ data: { key_id: keyId, key_secret: keySecret, webhook_secret: webhookSecret } }),
    onSuccess: () => {
      toast.success("Razorpay credentials saved");
      setKeyId("");
      setKeySecret("");
      setWebhookSecret("");
      qc.invalidateQueries({ queryKey: ["admin", "payment-config"] });
      qc.invalidateQueries({ queryKey: ["admin", "payment-audit"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const d = status.data;

  return (
    <div className="space-y-6" data-testid="admin-payments-config">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold"><KeyRound className="size-6" /> Payment configuration</h1>
        <p className="text-sm text-muted-foreground">Verify Razorpay credentials, the webhook secret and delivery health.</p>
      </div>

      {status.isLoading ? (
        <p className="text-sm text-muted-foreground">Checking configuration…</p>
      ) : status.error ? (
        <p className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{(status.error as Error).message}</p>
      ) : d ? (
        <>
          {d.risks.length > 0 && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-700"><AlertTriangle className="size-4" /> Misconfiguration risks</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
                {d.risks.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {d.secrets.map((s) => (
              <div key={s.key} className="flex items-start gap-3 rounded-2xl border border-border/60 bg-card p-4">
                {s.present
                  ? <CheckCircle2 className="mt-0.5 size-5 text-emerald-600" />
                  : s.required ? <XCircle className="mt-0.5 size-5 text-red-600" /> : <ShieldAlert className="mt-0.5 size-5 text-amber-600" />}
                <div>
                  <p className="font-mono text-sm font-semibold">{s.key}</p>
                  <p className="text-xs text-muted-foreground">{s.hint}</p>
                  <p className="mt-1 text-xs font-semibold">{s.present ? "Configured" : s.required ? "Missing (required)" : "Not set (optional)"}</p>
                  {s.present && s.source && s.source !== "none" && (
                    <p className="text-xs text-muted-foreground">{s.source === "cms" ? "Set in this panel" : "From environment secret"}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <h2 className="text-lg font-bold">Razorpay keys</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter your gateway credentials here to use them everywhere immediately — they override the environment secrets and are stored
              privately (never sent to the storefront). Leave a field blank to keep the current value, or type <code>__clear__</code> to remove it.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="space-y-1 text-sm font-semibold">
                Key ID
                <input
                  value={keyId}
                  onChange={(e) => setKeyId(e.target.value)}
                  placeholder={d.credentials.keyIdMasked ?? "rzp_live_…"}
                  autoComplete="off"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm font-normal"
                />
                <span className="block text-xs font-normal text-muted-foreground">Current: {d.credentials.keyIdMasked ?? "not set"}</span>
              </label>
              <label className="space-y-1 text-sm font-semibold">
                Key secret
                <input
                  type="password"
                  value={keySecret}
                  onChange={(e) => setKeySecret(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm font-normal"
                />
                <span className="block text-xs font-normal text-muted-foreground">Current: {d.credentials.keySecretMasked ?? "not set"}</span>
              </label>
              <label className="space-y-1 text-sm font-semibold">
                Webhook secret
                <input
                  type="password"
                  value={webhookSecret}
                  onChange={(e) => setWebhookSecret(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm font-normal"
                />
                <span className="block text-xs font-normal text-muted-foreground">Current: {d.credentials.webhookSecretMasked ?? "not set"}</span>
              </label>
            </div>
            <button
              onClick={() => saveKeys.mutate()}
              disabled={saveKeys.isPending || (!keyId && !keySecret && !webhookSecret)}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {saveKeys.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save credentials
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Gateway key</p>
              <p className="mt-1 font-mono text-sm font-bold">{d.keyIdMasked ?? "—"}</p>
              <p className="text-xs text-muted-foreground">{d.keyMode === "live" ? "Live mode" : d.keyMode === "test" ? "Test mode" : "Unknown mode"}</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Gateway auth</p>
              <p className={`mt-1 text-sm font-bold ${d.gateway.ok ? "text-emerald-600" : "text-red-600"}`}>{d.gateway.ok ? "Working" : "Failing"}</p>
              <p className="text-xs text-muted-foreground">{d.gateway.message}</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Last verification</p>
              <p className="mt-1 text-sm font-bold">{when(d.lastDelivery.at)}</p>
              <p className="text-xs text-muted-foreground">
                {d.lastDelivery.at
                  ? `${d.lastDelivery.event_type ?? "event"} · ${d.lastDelivery.signature_valid ? "signature valid" : "signature invalid"} · ${d.lastDelivery.status}`
                  : "No webhook delivery received yet"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <h2 className="text-lg font-bold">Signed test delivery</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sends a synthetic event signed with <code>RAZORPAY_WEBHOOK_SECRET</code> to the live endpoint and reports whether signature
              verification and processing succeeded. No order is modified.
            </p>
            <button
              onClick={() => selfTest.mutate()}
              disabled={selfTest.isPending}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {selfTest.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send signed test payload
            </button>
            {test && (
              <div className={`mt-4 rounded-xl border p-4 text-sm ${test.signatureVerified ? "border-emerald-500/40 bg-emerald-500/10" : "border-red-500/40 bg-red-500/10"}`}>
                <p className="font-semibold">
                  {test.signatureVerified ? "Signature verification passed" : "Signature verification failed"} · HTTP {test.httpStatus}
                </p>
                <p className="mt-1 text-muted-foreground">Processing outcome: {test.deliveryStatus ?? "—"}{test.reason ? ` (${test.reason})` : ""}</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">{test.endpoint} · event {test.eventId}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  A synthetic payment cannot match a real order, so “rejected · could not resolve internal order” is the expected healthy result once
                  the signature passes.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <h2 className="text-lg font-bold">Delivery silence alerts</h2>
            <p className="mt-1 text-sm text-muted-foreground">Warn admins when no Razorpay webhook delivery arrives within the window below.</p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="size-4" />
                Enabled
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold">
                Window (minutes)
                <input
                  type="number"
                  min={5}
                  max={43200}
                  value={windowMinutes}
                  onChange={(e) => setWindowMinutes(Number(e.target.value))}
                  className="w-28 rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                />
              </label>
              <button
                onClick={() => saveAlerts.mutate()}
                disabled={saveAlerts.isPending}
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60"
              >
                {saveAlerts.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span>Deliveries (last 24h): <strong className="text-foreground">{d.counts.last24h}</strong></span>
              <span>Failures: <strong className="text-foreground">{d.counts.failed}</strong></span>
              <span>Signature failures: <strong className="text-foreground">{d.counts.signatureFailures}</strong></span>
              <Link to="/admin/webhooks" className="font-semibold text-primary underline-offset-4 hover:underline">View delivery logs →</Link>
            </div>
          </div>
        </>
      ) : null}

      <section className="rounded-2xl border border-border/60 bg-card p-4">
        <h2 className="text-lg font-bold">Admin activity audit</h2>
        <p className="text-sm text-muted-foreground">
          Every configuration change, signed test and webhook replay, with the admin who performed it.
        </p>
        {audit.isLoading ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading audit trail…</p>
        ) : audit.error ? (
          <p className="mt-3 text-sm text-destructive">{(audit.error as Error).message}</p>
        ) : (audit.data ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No admin payment actions recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border/60 text-sm">
            {(audit.data ?? []).map((row) => (
              <li key={row.id} className="py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs font-semibold">{row.action}</span>
                  <span className="text-muted-foreground">{when(row.created_at)}</span>
                  <span className="font-semibold">{row.actor_email ?? row.actor_id ?? "unknown admin"}</span>
                </div>
                {row.metadata && (
                  <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{JSON.stringify(row.metadata)}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
