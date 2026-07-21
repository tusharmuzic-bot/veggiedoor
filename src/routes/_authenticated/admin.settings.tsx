import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/settings")({ component: AdminSettings });

type Settings = {
  brand_name?: string; support_email?: string; support_phone?: string; whatsapp?: string;
  address?: string; business_hours?: string; instagram?: string; facebook?: string; twitter?: string;
  delivery_fee?: number; free_delivery_min?: number; tax_rate?: number;
  hero_headline?: string; hero_subtitle?: string; announcement?: string;
  min_order_value?: number; delivery_radius_km?: number;
};

function AdminSettings() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_settings" as never).select("key, value");
      if (error) throw error;
      const rows = (data as unknown as { key: string; value: unknown }[]) ?? [];
      const merged: Settings = {};
      rows.forEach((r) => Object.assign(merged, r.value as object));
      return merged;
    },
  });

  const [form, setForm] = useState<Settings>({});
  useEffect(() => { if (q.data) setForm(q.data); }, [q.data]);

  const save = useMutation({
    mutationFn: async (s: Settings) => {
      const { error } = await supabase.from("site_settings" as never).upsert({ key: "general", value: s as never } as never, { onConflict: "key" });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-settings"] }); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const F = (label: string, key: keyof Settings, type: string = "text") => (
    <label className="block">
      <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      <input
        type={type}
        value={(form[key] as string | number | undefined) ?? ""}
        onChange={(e) => setForm({ ...form, [key]: type === "number" ? Number(e.target.value) : e.target.value })}
        className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
    </label>
  );

  if (q.isLoading) return <div className="grid place-items-center p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>;

  return (
    <section className="max-w-3xl">
      <h2 className="mb-1 font-serif text-2xl">Website Settings</h2>
      <p className="mb-6 text-sm text-muted-foreground">Everything on the storefront pulls from these values.</p>

      <form onSubmit={(e) => { e.preventDefault(); save.mutate(form); }} className="space-y-8">
        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Brand</legend>
          <div className="grid gap-3 sm:grid-cols-2">{F("Brand name", "brand_name")}{F("Support email", "support_email", "email")}{F("Support phone", "support_phone")}{F("WhatsApp number", "whatsapp")}</div>
          <label className="block"><span className="text-xs font-semibold uppercase text-muted-foreground">Business address</span>
            <textarea value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} rows={2} className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm" /></label>
          {F("Business hours", "business_hours")}
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Social</legend>
          <div className="grid gap-3 sm:grid-cols-3">{F("Instagram URL", "instagram")}{F("Facebook URL", "facebook")}{F("Twitter/X URL", "twitter")}</div>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Commerce</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {F("Delivery fee (₹)", "delivery_fee", "number")}
            {F("Free delivery above (₹)", "free_delivery_min", "number")}
            {F("Tax rate (%)", "tax_rate", "number")}
            {F("Minimum order value (₹)", "min_order_value", "number")}
            {F("Delivery radius (km)", "delivery_radius_km", "number")}
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <legend className="px-2 font-serif text-lg">Homepage content</legend>
          {F("Hero headline", "hero_headline")}
          <label className="block"><span className="text-xs font-semibold uppercase text-muted-foreground">Hero subtitle</span>
            <textarea value={form.hero_subtitle ?? ""} onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })} rows={2} className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm" /></label>
          {F("Site-wide announcement", "announcement")}
        </fieldset>

        <div className="flex justify-end">
          <button type="submit" disabled={save.isPending} className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save all
          </button>
        </div>
      </form>
    </section>
  );
}