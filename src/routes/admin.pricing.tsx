// Admin → Pricing & Checkout settings. Edits the singleton
// `pricing_settings` row that drives every delivery fee, platform fee and
// tax line in the cart, checkout, server recompute and Razorpay amount.
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2, Save, IndianRupee } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { computeTotals, pricingSettingsFromRow } from "@/lib/pricing";
import { logAdminAction } from "@/lib/admin-audit";

export const Route = createFileRoute("/admin/pricing")({
  component: AdminPricing,
  head: () => ({
    meta: [
      { title: "Pricing & Checkout · VeggieDoor Admin" },
      { name: "description", content: "Manage delivery, platform fees, and checkout tax settings." },
      { property: "og:title", content: "Pricing & Checkout · VeggieDoor Admin" },
      { property: "og:description", content: "Manage delivery, platform fees, and checkout tax settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Row = {
  delivery_enabled: boolean;
  delivery_fee: number;
  express_delivery_fee: number;
  free_delivery_threshold: number;
  platform_fee_enabled: boolean;
  platform_fee_type: "fixed" | "percent";
  platform_fee_value: number;
  platform_fee_min: number;
  platform_fee_max: number | null;
  tax_enabled: boolean;
  tax_rate: number;
};

const num = (v: string) => (v === "" ? 0 : Number(v) || 0);

function AdminPricing() {
  const qc = useQueryClient();
  const [form, setForm] = useState<Row | null>(null);

  const q = useQuery({
    queryKey: ["admin-pricing-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pricing_settings" as never)
        .select("*")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as Row;
    },
  });

  useEffect(() => {
    if (q.data) setForm({ ...q.data });
  }, [q.data]);

  const save = useMutation({
    mutationFn: async (row: Row) => {
      const { error } = await supabase
        .from("pricing_settings" as never)
        .update(row as never)
        .eq("id", true);
      if (error) throw error;
    },
    onSuccess: (_d, row) => {
      qc.invalidateQueries({ queryKey: ["admin-pricing-settings"] });
      qc.invalidateQueries({ queryKey: ["pricing-settings"] });
      void logAdminAction("pricing.settings.update", "pricing_settings", null, { after: row });
      toast.success("Pricing settings saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading || !form) {
    return (
      <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const set = <K extends keyof Row>(key: K, value: Row[K]) => setForm({ ...form, [key]: value });

  const settings = pricingSettingsFromRow(form);
  const preview = [100, 300, 600].map((sub) => ({
    sub,
    t: computeTotals(sub, null, settings),
  }));

  return (
    <section className="max-w-3xl">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-serif text-2xl">Pricing &amp; checkout</h2>
          <p className="text-sm text-muted-foreground">
            These values drive every cart, checkout and payment amount. Nothing is hardcoded in the
            storefront.
          </p>
        </div>
        <button
          onClick={() => save.mutate(form)}
          disabled={save.isPending}
          className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60 sm:w-auto sm:py-2.5"
        >
          {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}{" "}
          Save
        </button>
      </div>

      <div className="space-y-4">
        <Card title="Delivery charges">
          <Toggle
            label="Charge for delivery"
            checked={form.delivery_enabled}
            onChange={(v) => set("delivery_enabled", v)}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label="Standard delivery (₹)"
              value={String(form.delivery_fee)}
              onChange={(v) => set("delivery_fee", num(v))}
            />
            <Field
              label="Instant / express delivery (₹)"
              value={String(form.express_delivery_fee)}
              onChange={(v) => set("express_delivery_fee", num(v))}
            />
            <Field
              label="Free delivery above (₹, 0 = never)"
              value={String(form.free_delivery_threshold)}
              onChange={(v) => set("free_delivery_threshold", num(v))}
            />
          </div>
        </Card>

        <Card title="Platform / service fee">
          <Toggle
            label="Charge a platform fee"
            checked={form.platform_fee_enabled}
            onChange={(v) => set("platform_fee_enabled", v)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold uppercase text-muted-foreground">Fee type</span>
              <select
                value={form.platform_fee_type}
                onChange={(e) => set("platform_fee_type", e.target.value as Row["platform_fee_type"])}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
              >
                <option value="fixed">Fixed amount (₹)</option>
                <option value="percent">Percentage of subtotal (%)</option>
              </select>
            </label>
            <Field
              label={form.platform_fee_type === "percent" ? "Fee (%)" : "Fee (₹)"}
              value={String(form.platform_fee_value)}
              onChange={(v) => set("platform_fee_value", num(v))}
            />
            {form.platform_fee_type === "percent" && (
              <>
                <Field
                  label="Minimum fee (₹)"
                  value={String(form.platform_fee_min ?? 0)}
                  onChange={(v) => set("platform_fee_min", num(v))}
                />
                <Field
                  label="Maximum fee (₹, blank = none)"
                  value={form.platform_fee_max == null ? "" : String(form.platform_fee_max)}
                  onChange={(v) => set("platform_fee_max", v === "" ? null : num(v))}
                />
              </>
            )}
          </div>
        </Card>

        <Card title="Taxes">
          <Toggle
            label="Add tax on the discounted product subtotal"
            checked={form.tax_enabled}
            onChange={(v) => set("tax_enabled", v)}
          />
          {form.tax_enabled && (
            <Field
              label="Tax rate (e.g. 0.05 for 5%)"
              value={String(form.tax_rate)}
              onChange={(v) => set("tax_rate", num(v))}
            />
          )}
        </Card>

        <Card title="Live preview (no coupon)">
          <ul className="space-y-1 text-sm">
            {preview.map(({ sub, t }) => (
              <li key={sub} className="grid grid-cols-1 gap-1 border-b border-border/40 py-2 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3">
                <span className="text-muted-foreground">
                  <IndianRupee className="mr-1 inline size-3" />
                  {sub} of vegetables
                </span>
                <span className="min-w-0 break-words font-mono text-xs sm:text-right sm:text-sm">
                  {sub} + {t.delivery} delivery + {t.platformFee} platform
                  {t.taxes ? ` + ${t.taxes} tax` : ""} ={" "}
                  <strong className="font-sans">₹{t.total}</strong>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 sm:rounded-3xl sm:p-5">
      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</h3>
      {children}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      <input
        type="number"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
