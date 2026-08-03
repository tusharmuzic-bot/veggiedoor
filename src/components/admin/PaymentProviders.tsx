import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, CircleDot, Loader2, Save, Wallet } from "lucide-react";
import {
  getPaymentProvidersStatus,
  savePaymentProviderCredentials,
  setActivePaymentProvider,
  setPaymentProviderMode,
} from "@/lib/payment-config.functions";
import { PAYMENT_PROVIDERS, getProviderSpec } from "@/lib/payment-providers";

/**
 * Multi-gateway credential manager. Providers are declared in
 * `src/lib/payment-providers.ts`; this panel renders their fields
 * generically, so a new gateway needs no UI work.
 */
export function PaymentProviders() {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string>("razorpay");
  const [draft, setDraft] = useState<Record<string, string>>({});

  const status = useQuery({
    queryKey: ["admin", "payment-providers"],
    queryFn: () => getPaymentProvidersStatus({ data: undefined }),
  });

  const spec = getProviderSpec(selected)!;
  const current = useMemo(
    () => status.data?.providers.find((p) => p.id === selected),
    [status.data, selected],
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "payment-providers"] });
    qc.invalidateQueries({ queryKey: ["admin", "payment-config"] });
    qc.invalidateQueries({ queryKey: ["admin", "payment-audit"] });
  };

  const save = useMutation({
    mutationFn: () =>
      savePaymentProviderCredentials({
        data: { provider: selected, values: draft, mode: current?.mode ?? "test" },
      }),
    onSuccess: () => {
      toast.success(`${spec.name} ${current?.mode ?? "test"} credentials saved`);
      setDraft({});
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const switchMode = useMutation({
    mutationFn: (mode: "test" | "live") =>
      setPaymentProviderMode({ data: { provider: selected, mode } }),
    onSuccess: (_d, mode) => {
      toast.success(`${spec.name} switched to ${mode} mode`);
      setDraft({});
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const activate = useMutation({
    mutationFn: (id: string) => setActivePaymentProvider({ data: { provider: id } }),
    onSuccess: (_d, id) => {
      toast.success(`${getProviderSpec(id)?.name ?? id} is now the active gateway`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const dirty = Object.values(draft).some((v) => v.trim().length > 0);

  return (
    <section
      className="rounded-2xl border border-border/60 bg-card p-5"
      data-testid="admin-payment-providers"
    >
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Wallet className="size-5" /> Payment gateways
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Store credentials for any gateway. Values saved here override environment secrets
        immediately and are never exposed to the storefront. Leave a field blank to keep it, or type{" "}
        <code>__clear__</code> to remove it.
      </p>

      {status.error ? (
        <p className="mt-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {(status.error as Error).message}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {PAYMENT_PROVIDERS.map((p) => {
          const s = status.data?.providers.find((x) => x.id === p.id);
          const isSel = p.id === selected;
          return (
            <button
              key={p.id}
              onClick={() => {
                setSelected(p.id);
                setDraft({});
              }}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                isSel
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:bg-muted"
              }`}
            >
              {s?.active ? (
                <CircleDot className="size-4" />
              ) : s?.configured ? (
                <CheckCircle2 className="size-4" />
              ) : null}
              {p.name}
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-xl border border-border/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">{spec.name}</p>
            <p className="text-xs text-muted-foreground">{spec.description}</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="inline-flex overflow-hidden rounded-full border border-border">
              {(["test", "live"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => switchMode.mutate(m)}
                  disabled={switchMode.isPending || current?.mode === m}
                  className={`px-2.5 py-1 font-semibold capitalize transition ${
                    current?.mode === m ? "bg-foreground text-background" : "hover:bg-muted"
                  }`}
                  title={
                    current?.modeConfigured?.[m]
                      ? `${m} credentials saved`
                      : `${m} credentials not saved yet`
                  }
                >
                  {m}
                  {current?.modeConfigured?.[m] ? " ✓" : ""}
                </button>
              ))}
            </div>
            <span
              className={`rounded-full px-2.5 py-1 font-semibold ${current?.configured ? "bg-emerald-500/15 text-emerald-700" : "bg-muted text-muted-foreground"}`}
            >
              {current?.configured ? "Configured" : "Not configured"}
            </span>
            {current?.active ? (
              <span className="rounded-full bg-primary/15 px-2.5 py-1 font-semibold text-primary">
                Active gateway
              </span>
            ) : spec.live ? (
              <button
                onClick={() => activate.mutate(spec.id)}
                disabled={activate.isPending || !current?.configured}
                className="rounded-full border border-border px-2.5 py-1 font-semibold hover:bg-muted disabled:opacity-60"
              >
                Make active
              </button>
            ) : (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-700">
                Stored only
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {spec.fields.map((f) => {
            const fs = current?.fields.find((x) => x.key === f.key);
            return (
              <label key={f.key} className="space-y-1 text-sm font-semibold">
                {f.label}
                {f.required ? " *" : ""}
                <input
                  type={f.secret ? "password" : "text"}
                  value={draft[f.key] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                  placeholder={f.secret ? "••••••••" : (f.placeholder ?? "")}
                  autoComplete={f.secret ? "new-password" : "off"}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm font-normal"
                />
                <span className="block text-xs font-normal text-muted-foreground">
                  Current: {fs?.masked ?? (fs?.configured ? "set" : "not set")}
                  {fs?.source && fs.source !== "none"
                    ? ` · ${fs.source === "cms" ? "saved here" : "from environment"}`
                    : ""}
                </span>
                {f.hint ? (
                  <span className="block text-xs font-normal text-muted-foreground">{f.hint}</span>
                ) : null}
              </label>
            );
          })}
        </div>

        <button
          onClick={() => save.mutate()}
          disabled={save.isPending || !dirty}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {save.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}{" "}
          Save {spec.name} {current?.mode ?? "test"} credentials
        </button>
      </div>
    </section>
  );
}
