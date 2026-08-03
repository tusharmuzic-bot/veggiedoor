import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Save, Bell, VolumeX, Mail, MessageSquare, Smartphone, Clock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";

export const Route = createFileRoute("/_authenticated/account/notifications")({
  component: NotificationPrefsPage,
  head: () => ({
    meta: [
      { title: "Notification preferences · VeggieDoor" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type Channel = "in_app" | "email" | "sms" | "push";
type ChannelMap = Partial<Record<Channel, boolean>>;
type Prefs = {
  enabled: boolean;
  sound_muted: boolean;
  email: string | null;
  phone: string | null;
  in_app_enabled: boolean;
  email_enabled: boolean;
  sms_enabled: boolean;
  push_enabled: boolean;
  categories: Record<string, boolean>;
  channel_categories: Record<string, ChannelMap>;
};
type Snooze = { id: string; category: string | null; until_at: string };

const CAT_GROUPS: { label: string; items: { key: string; label: string; hint: string }[] }[] = [
  {
    label: "Orders & delivery",
    items: [
      { key: "order_update", label: "Order updates", hint: "Confirmed → delivered lifecycle." },
      {
        key: "delivery_update",
        label: "Delivery alerts",
        hint: "Rider assigned, ETA, address issues.",
      },
    ],
  },
  {
    label: "Deals",
    items: [
      { key: "flash_sale", label: "Flash sales", hint: "Time-boxed price drops." },
      { key: "discount", label: "Discounts & coupons", hint: "Site-wide promos." },
      { key: "coupon", label: "Personal coupons", hint: "Coupons issued to your account." },
      { key: "festival_offer", label: "Festival & seasonal", hint: "Festival and seasonal picks." },
    ],
  },
  {
    label: "Catalog",
    items: [
      { key: "new_product", label: "New arrivals", hint: "Fresh additions to the shop." },
      { key: "back_in_stock", label: "Back in stock", hint: "Items you follow are back." },
      { key: "limited_stock", label: "Limited stock", hint: "Almost sold out." },
    ],
  },
  {
    label: "Content & community",
    items: [
      { key: "recipe", label: "Recipes", hint: "New recipe ideas." },
      { key: "blog", label: "Blog", hint: "Long-form stories." },
      { key: "video", label: "Videos", hint: "Farm/kitchen videos." },
      { key: "referral", label: "Referral rewards", hint: "Friends you invited." },
      { key: "membership", label: "Membership", hint: "Status updates." },
    ],
  },
  {
    label: "System",
    items: [
      { key: "announcement", label: "Announcements", hint: "General site news." },
      { key: "maintenance", label: "Maintenance", hint: "Planned downtime." },
      { key: "emergency", label: "Emergency", hint: "Always on — critical alerts." },
    ],
  },
];

const DEFAULT: Prefs = {
  enabled: true,
  sound_muted: false,
  email: null,
  phone: null,
  in_app_enabled: true,
  email_enabled: false,
  sms_enabled: false,
  push_enabled: false,
  categories: {},
  channel_categories: {},
};

const CHANNEL_META: {
  key: Channel;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "in_app", label: "In-app", icon: Bell },
  { key: "email", label: "Email", icon: Mail },
  { key: "sms", label: "SMS", icon: MessageSquare },
  { key: "push", label: "Push", icon: Smartphone },
];

const SNOOZE_PRESETS: { label: string; ms: number }[] = [
  { label: "1 hour", ms: 60 * 60 * 1000 },
  { label: "8 hours", ms: 8 * 60 * 60 * 1000 },
  { label: "1 day", ms: 24 * 60 * 60 * 1000 },
  { label: "1 week", ms: 7 * 24 * 60 * 60 * 1000 },
];

function NotificationPrefsPage() {
  const { user } = Route.useRouteContext();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  const [snoozes, setSnoozes] = useState<Snooze[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      supabase
        .from("notification_preferences" as never)
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("notification_snoozes" as never)
        .select("id, category, until_at")
        .eq("user_id", user.id)
        .gt("until_at", new Date().toISOString()),
    ]).then(([p, s]) => {
      if (!alive) return;
      const row = (p.data as Partial<Prefs> | null) ?? null;
      if (row)
        setPrefs({
          ...DEFAULT,
          ...row,
          categories: (row.categories as Record<string, boolean>) ?? {},
          channel_categories: (row.channel_categories as Record<string, ChannelMap>) ?? {},
        });
      else setPrefs({ ...DEFAULT, email: user.email ?? null });
      setSnoozes((s.data as Snooze[] | null) ?? []);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [user.id, user.email]);

  function catOn(key: string): boolean {
    return prefs.categories[key] !== false;
  }
  function setCat(key: string, on: boolean) {
    setPrefs((p) => ({ ...p, categories: { ...p.categories, [key]: on } }));
  }
  function channelOn(cat: string, ch: Channel): boolean {
    const cm = prefs.channel_categories[cat];
    if (cm && ch in cm) return cm[ch] === true;
    // default: in-app on, others off
    return ch === "in_app";
  }
  function setChannel(cat: string, ch: Channel, on: boolean) {
    setPrefs((p) => ({
      ...p,
      channel_categories: {
        ...p.channel_categories,
        [cat]: { ...(p.channel_categories[cat] ?? {}), [ch]: on },
      },
    }));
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
    } finally {
      setSaving(false);
    }
  }

  async function addSnooze(category: string | null, ms: number) {
    const until = new Date(Date.now() + ms).toISOString();
    const { data, error } = await supabase
      .from("notification_snoozes" as never)
      .insert({ user_id: user.id, category, until_at: until } as never)
      .select("id, category, until_at")
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setSnoozes((s) => [...s, data as Snooze]);
    toast.success(category ? `${category} snoozed` : "All notifications snoozed");
  }
  async function removeSnooze(id: string) {
    const { error } = await supabase
      .from("notification_snoozes" as never)
      .delete()
      .eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSnoozes((s) => s.filter((x) => x.id !== id));
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-10">
        <header className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Preferences</p>
          <h1 className="mt-1 font-serif text-4xl">Notifications</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Pick which channels you want, snooze noisy topics, and mute sounds. Emergency alerts
            always deliver.
          </p>
        </header>

        {loading ? (
          <div className="grid place-items-center p-16">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Contact + master toggles */}
            <div className="rounded-2xl border border-border/60 bg-card p-5 space-y-4">
              <h2 className="font-serif text-lg">Contact & master switches</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">
                    Email for notifications
                  </span>
                  <input
                    type="email"
                    value={prefs.email ?? ""}
                    onChange={(e) => setPrefs((p) => ({ ...p, email: e.target.value || null }))}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">
                    Mobile for SMS
                  </span>
                  <input
                    type="tel"
                    placeholder="+91…"
                    value={prefs.phone ?? ""}
                    onChange={(e) => setPrefs((p) => ({ ...p, phone: e.target.value || null }))}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {CHANNEL_META.map((c) => {
                  const key = `${c.key}_enabled` as
                    | "in_app_enabled"
                    | "email_enabled"
                    | "sms_enabled"
                    | "push_enabled";
                  return (
                    <label
                      key={c.key}
                      className="flex items-center gap-2 rounded-xl border border-border/60 p-3 text-sm"
                    >
                      <c.icon className="size-4 text-muted-foreground" />
                      <span className="flex-1">{c.label}</span>
                      <Toggle
                        checked={prefs[key]}
                        onChange={(v) => setPrefs((p) => ({ ...p, [key]: v }))}
                      />
                    </label>
                  );
                })}
              </div>
              <div className="space-y-3 border-t border-border/40 pt-4">
                <ToggleRow
                  icon={<Bell className="size-4" />}
                  title="All notifications"
                  desc="Master switch. Off silences everything except emergency alerts."
                  checked={prefs.enabled}
                  onChange={(v) => setPrefs((p) => ({ ...p, enabled: v }))}
                />
                <ToggleRow
                  icon={<VolumeX className="size-4" />}
                  title="Mute notification sound"
                  desc="Silences the in-app chime."
                  checked={prefs.sound_muted}
                  onChange={(v) => setPrefs((p) => ({ ...p, sound_muted: v }))}
                />
              </div>
            </div>

            {/* Snoozes */}
            <div className="rounded-2xl border border-border/60 bg-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg">Active snoozes</h2>
                <div className="flex flex-wrap gap-1">
                  {SNOOZE_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      onClick={() => addSnooze(null, p.ms)}
                      className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
                    >
                      Snooze all · {p.label}
                    </button>
                  ))}
                </div>
              </div>
              {snoozes.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Nothing snoozed. Use the buttons above or the snooze control on each category.
                </p>
              ) : (
                <ul className="mt-3 space-y-1">
                  {snoozes.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm"
                    >
                      <span>
                        <Clock className="mr-1.5 inline size-3.5 text-muted-foreground" />{" "}
                        <span className="font-medium">{s.category ?? "All notifications"}</span> —
                        until {new Date(s.until_at).toLocaleString()}
                      </span>
                      <button
                        onClick={() => removeSnooze(s.id)}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Unsnooze
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Category × channel matrix */}
            {CAT_GROUPS.map((g) => (
              <div key={g.label} className="rounded-2xl border border-border/60 bg-card p-5">
                <h2 className="mb-3 font-serif text-lg">{g.label}</h2>
                <div className="space-y-2">
                  {g.items.map((it) => {
                    const enabled = catOn(it.key);
                    return (
                      <div
                        key={it.key}
                        className="rounded-xl border border-border/40 bg-background/50 p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">{it.label}</p>
                            <p className="text-xs text-muted-foreground">{it.hint}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => addSnooze(it.key, 24 * 60 * 60 * 1000)}
                              title="Snooze this category for 24h"
                              className="rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted"
                            >
                              <Clock className="mr-1 inline size-3" /> Snooze 24h
                            </button>
                            <Toggle checked={enabled} onChange={(v) => setCat(it.key, v)} />
                          </div>
                        </div>
                        {enabled && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {CHANNEL_META.map((c) => (
                              <button
                                key={c.key}
                                type="button"
                                onClick={() => setChannel(it.key, c.key, !channelOn(it.key, c.key))}
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${channelOn(it.key, c.key) ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"}`}
                              >
                                <c.icon className="size-3" /> {c.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex justify-end">
              <button
                onClick={save}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}{" "}
                Save preferences
              </button>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <span className="relative inline-flex h-5 w-9 shrink-0 items-center">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="absolute inset-0 rounded-full bg-muted transition-colors peer-checked:bg-primary" />
      <span className="absolute left-0.5 size-4 rounded-full bg-background shadow transition-transform peer-checked:translate-x-4" />
    </span>
  );
}

function ToggleRow({
  icon,
  title,
  desc,
  checked,
  onChange,
}: {
  icon?: React.ReactNode;
  title: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        {icon && (
          <span className="mt-0.5 grid size-8 place-items-center rounded-full bg-muted text-muted-foreground">
            {icon}
          </span>
        )}
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{desc}</p>
        </div>
      </div>
      <Toggle checked={checked} onChange={onChange} />
    </label>
  );
}
