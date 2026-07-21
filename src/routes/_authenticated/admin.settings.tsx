import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2, Save, Volume2, VolumeX, Bell, MessageSquare, Play } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSfxPrefs, setSfxEnabled, setSfxVolume, playSfx } from "@/lib/sfx";
import { useNotifPrefs, setChannelEnabled, SOURCE_LABELS, type NotifSource } from "@/lib/notif-prefs";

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

      <NotificationSoundPrefs />
    </section>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <span className="relative inline-flex h-5 w-9 items-center">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="absolute inset-0 rounded-full bg-muted transition-colors peer-checked:bg-primary" />
        <span className="absolute left-0.5 size-4 rounded-full bg-background shadow transition-transform peer-checked:translate-x-4" />
      </span>
      <span>{label}</span>
    </label>
  );
}

function NotificationSoundPrefs() {
  const sfx = useSfxPrefs();
  const notif = useNotifPrefs();
  const sources = Object.keys(SOURCE_LABELS) as NotifSource[];

  return (
    <section className="mt-10 space-y-6">
      <div>
        <h3 className="font-serif text-xl">Sound &amp; notifications</h3>
        <p className="text-sm text-muted-foreground">Choose which admin events surface as toasts vs. the bell inbox, and control interface sound.</p>
      </div>

      <fieldset className="rounded-2xl border border-border/60 bg-card p-5">
        <legend className="px-2 font-serif text-lg">Interface sound</legend>
        <div className="flex flex-wrap items-center gap-4">
          <Toggle checked={sfx.enabled} onChange={setSfxEnabled} label={sfx.enabled ? "Sounds enabled" : "Sounds muted"} />
          <div className="flex items-center gap-2">
            {sfx.enabled ? <Volume2 className="size-4 text-muted-foreground" /> : <VolumeX className="size-4 text-muted-foreground" />}
            <input
              type="range" min={0} max={1} step={0.05}
              value={sfx.volume}
              onChange={(e) => setSfxVolume(Number(e.target.value))}
              disabled={!sfx.enabled}
              className="w-40 accent-primary disabled:opacity-40"
            />
            <span className="w-8 text-xs tabular-nums text-muted-foreground">{Math.round(sfx.volume * 100)}%</span>
          </div>
          <div className="ml-auto flex gap-1">
            {(["click", "add", "success", "notify", "checkout"] as const).map((s) => (
              <button key={s} type="button" onClick={() => playSfx(s)} disabled={!sfx.enabled} className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted disabled:opacity-40">
                <Play className="size-3" /> {s}
              </button>
            ))}
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border border-border/60 bg-card p-5">
        <legend className="px-2 font-serif text-lg">Notification channels</legend>
        <p className="mb-3 text-xs text-muted-foreground">Toggle toasts and the bell inbox independently per source. Preferences are stored on this device.</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="py-2">Source</th>
              <th className="py-2"><span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5" /> Toast</span></th>
              <th className="py-2"><span className="inline-flex items-center gap-1"><Bell className="size-3.5" /> Bell</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {sources.map((src) => (
              <tr key={src}>
                <td className="py-2.5">{SOURCE_LABELS[src]}</td>
                <td className="py-2.5"><Toggle checked={notif[src].toast} onChange={(v) => setChannelEnabled(src, "toast", v)} label="" /></td>
                <td className="py-2.5"><Toggle checked={notif[src].bell} onChange={(v) => setChannelEnabled(src, "bell", v)} label="" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </fieldset>
    </section>
  );
}