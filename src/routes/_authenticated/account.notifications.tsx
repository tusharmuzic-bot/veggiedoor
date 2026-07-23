import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Save, Bell, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";

export const Route = createFileRoute("/_authenticated/account/notifications")({
  component: NotificationPrefsPage,
  head: () => ({ meta: [{ title: "Notification preferences · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

type Prefs = { enabled: boolean; sound_muted: boolean; categories: Record<string, boolean> };

const CAT_GROUPS: { label: string; items: { key: string; label: string; hint: string }[] }[] = [
  { label: "Orders & delivery", items: [
    { key: "order_update", label: "Order updates", hint: "Confirmed, preparing, packed, out for delivery, delivered." },
    { key: "delivery_update", label: "Delivery alerts", hint: "Rider assigned, ETA changes, address issues." },
  ]},
  { label: "Deals", items: [
    { key: "flash_sale", label: "Flash sales", hint: "Time-boxed price drops on your favourites." },
    { key: "discount", label: "Discounts & coupons", hint: "Site-wide promos and coupon reminders." },
    { key: "coupon", label: "Personal coupons", hint: "Coupons issued directly to your account." },
    { key: "festival_offer", label: "Festival & seasonal", hint: "Seasonal produce and festival campaigns." },
  ]},
  { label: "Catalog", items: [
    { key: "new_product", label: "New arrivals", hint: "New produce added to the shop." },
    { key: "back_in_stock", label: "Back in stock", hint: "Items you viewed are back." },
    { key: "limited_stock", label: "Limited stock", hint: "Almost sold-out warnings." },
  ]},
  { label: "Content & community", items: [
    { key: "recipe", label: "Recipes", hint: "New recipe ideas from our kitchen." },
    { key: "blog", label: "Blog", hint: "Long-form stories and produce guides." },
    { key: "video", label: "Videos", hint: "New farm, packing and cooking videos." },
    { key: "referral", label: "Referral rewards", hint: "When friends you invited order." },
    { key: "membership", label: "Membership", hint: "Perks and status updates." },
  ]},
  { label: "System", items: [
    { key: "announcement", label: "Announcements", hint: "General site news." },
    { key: "maintenance", label: "Maintenance", hint: "Planned downtime notices." },
    { key: "emergency", label: "Emergency", hint: "Urgent service alerts — always recommended on." },
  ]},
];

const DEFAULT: Prefs = { enabled: true, sound_muted: false, categories: {} };

function NotificationPrefsPage() {
  const { user } = Route.useRouteContext();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    void supabase
      .from("notification_preferences" as never)
      .select("enabled, sound_muted, categories")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }: { data: unknown }) => {
        if (!alive) return;
        if (data && typeof data === "object") {
          const row = data as Partial<Prefs>;
          setPrefs({
            enabled: row.enabled ?? true,
            sound_muted: row.sound_muted ?? false,
            categories: (row.categories as Record<string, boolean>) ?? {},
          });
        }
        setLoading(false);
      });
    return () => { alive = false; };
  }, [user.id]);

  function catOn(key: string): boolean {
    return prefs.categories[key] !== false; // default on
  }
  function setCat(key: string, on: boolean) {
    setPrefs((p) => ({ ...p, categories: { ...p.categories, [key]: on } }));
  }

  async function save() {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("notification_preferences" as never)
        .upsert({ user_id: user.id, ...prefs } as never, { onConflict: "user_id" });
      if (error) throw error;
      toast.success("Preferences saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setSaving(false); }
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <header className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Preferences</p>
          <h1 className="mt-1 font-serif text-4xl">Notifications</h1>
          <p className="mt-2 text-sm text-muted-foreground">Choose which alerts appear in your bell and toasts. Emergency notices are always delivered.</p>
        </header>

        {loading ? (
          <div className="grid place-items-center p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl border border-border/60 bg-card p-5">
              <div className="space-y-4">
                <ToggleRow icon={<Bell className="size-4" />} title="All notifications" desc="Master switch. Off silences the bell and toasts entirely (except emergencies)." checked={prefs.enabled} onChange={(v) => setPrefs((p) => ({ ...p, enabled: v }))} />
                <ToggleRow icon={<VolumeX className="size-4" />} title="Mute notification sound" desc="Bell chime for new alerts is silenced." checked={prefs.sound_muted} onChange={(v) => setPrefs((p) => ({ ...p, sound_muted: v }))} />
              </div>
            </div>

            {CAT_GROUPS.map((g) => (
              <div key={g.label} className="rounded-2xl border border-border/60 bg-card p-5">
                <h2 className="mb-3 font-serif text-lg">{g.label}</h2>
                <div className="space-y-3">
                  {g.items.map((it) => (
                    <ToggleRow key={it.key} title={it.label} desc={it.hint} checked={catOn(it.key)} onChange={(v) => setCat(it.key, v)} />
                  ))}
                </div>
              </div>
            ))}

            <div className="flex justify-end">
              <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save preferences
              </button>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

function ToggleRow({ icon, title, desc, checked, onChange }: { icon?: React.ReactNode; title: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        {icon && <span className="mt-0.5 grid size-8 place-items-center rounded-full bg-muted text-muted-foreground">{icon}</span>}
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{desc}</p>
        </div>
      </div>
      <span className="relative mt-1 inline-flex h-5 w-9 shrink-0 items-center">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="absolute inset-0 rounded-full bg-muted transition-colors peer-checked:bg-primary" />
        <span className="absolute left-0.5 size-4 rounded-full bg-background shadow transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}