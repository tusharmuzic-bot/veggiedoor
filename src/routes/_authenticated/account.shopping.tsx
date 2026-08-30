import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/shopping")({
  component: ShoppingSettingsPage,
  head: () => ({
    meta: [{ title: "Shopping settings · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type DeliveryPrefs = {
  preferred_time?: string;
  default_qty_unit?: "g" | "kg" | "each";
  favorite_categories?: string[];
  delivery_notes?: string;
  contactless?: boolean;
  leave_at_door?: boolean;
  recommendations?: boolean;
};

function ShoppingSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [defaultAddressId, setDefaultAddressId] = useState<string>("");
  const [defaultPaymentId, setDefaultPaymentId] = useState<string>("");
  const [prefs, setPrefs] = useState<DeliveryPrefs>({});
  const [addresses, setAddresses] = useState<
    Array<{ id: string; label: string | null; line1: string | null }>
  >([]);
  const [payments, setPayments] = useState<
    Array<{ id: string; kind: string | null; brand: string | null; last4: string | null }>
  >([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; slug: string }>>(
    [],
  );

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    (async () => {
      const [{ data: prefRow }, { data: addr }, { data: pm }, { data: cats }] = await Promise.all([
        supabase.from("user_preferences").select("*").eq("user_id", user.id).maybeSingle(),
        supabase
          .from("addresses")
          .select("id, label, line1")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("payment_methods")
          .select("id, kind, brand, last4")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase.from("categories").select("id, name, slug").order("name"),
      ]);
      const p = (prefRow ?? {}) as Record<string, unknown>;
      setDefaultAddressId((p.default_address_id as string) ?? "");
      setDefaultPaymentId((p.default_payment_method_id as string) ?? "");
      setPrefs((p.delivery_preferences as DeliveryPrefs) ?? {});
      setAddresses(
        (addr ?? []) as Array<{ id: string; label: string | null; line1: string | null }>,
      );
      setPayments(
        (pm ?? []) as Array<{
          id: string;
          kind: string | null;
          brand: string | null;
          last4: string | null;
        }>,
      );
      setCategories((cats ?? []) as Array<{ id: string; name: string; slug: string }>);
      setLoading(false);
    })();
  }, [user]);

  function toggleCategory(slug: string) {
    setPrefs((p) => {
      const cur = new Set(p.favorite_categories ?? []);
      if (cur.has(slug)) cur.delete(slug);
      else cur.add(slug);
      return { ...p, favorite_categories: Array.from(cur) };
    });
  }

  async function save() {
    if (!user) return;
    setSaving(true);
    setSaveError(null);
    try {
      const { error } = await supabase.from("user_preferences").upsert(
        {
          user_id: user.id,
          default_address_id: defaultAddressId || null,
          default_payment_method_id: defaultPaymentId || null,
          delivery_preferences: prefs as unknown as Record<string, unknown>,
        } as never,
        { onConflict: "user_id" },
      );
      if (error) throw error;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Shopping settings could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <AccountShell title="Shopping settings">
        <div className="grid place-items-center py-20">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </AccountShell>
    );
  }

  return (
    <AccountShell
      title="Shopping settings"
      description="Set your defaults for a faster checkout every time."
    >
      <GlassPanel className="mb-6">
        <SectionHeading title="Delivery defaults" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default address">
            <select
              value={defaultAddressId}
              onChange={(e) => setDefaultAddressId(e.target.value)}
              className={inp}
            >
              <option value="">None</option>
              {addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {[a.label, a.line1].filter(Boolean).join(" · ") || a.id.slice(0, 8)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Default payment method">
            <select
              value={defaultPaymentId}
              onChange={(e) => setDefaultPaymentId(e.target.value)}
              className={inp}
            >
              <option value="">None</option>
              {payments.map((p) => (
                <option key={p.id} value={p.id}>
                  {[p.brand ?? p.kind, p.last4 ? `•• ${p.last4}` : null]
                    .filter(Boolean)
                    .join(" ") || p.id.slice(0, 8)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Preferred delivery time">
            <select
              value={prefs.preferred_time ?? ""}
              onChange={(e) => setPrefs({ ...prefs, preferred_time: e.target.value })}
              className={inp}
            >
              <option value="">Any time</option>
              <option value="morning">Morning (7am – 11am)</option>
              <option value="afternoon">Afternoon (11am – 4pm)</option>
              <option value="evening">Evening (4pm – 8pm)</option>
              <option value="night">Night (8pm – 11pm)</option>
            </select>
          </Field>
          <Field label="Default quantity unit">
            <select
              value={prefs.default_qty_unit ?? "g"}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  default_qty_unit: e.target.value as DeliveryPrefs["default_qty_unit"],
                })
              }
              className={inp}
            >
              <option value="g">Grams</option>
              <option value="kg">Kilograms</option>
              <option value="each">Each / piece</option>
            </select>
          </Field>
          <Field label="Delivery notes" full>
            <textarea
              value={prefs.delivery_notes ?? ""}
              onChange={(e) => setPrefs({ ...prefs, delivery_notes: e.target.value.slice(0, 300) })}
              rows={3}
              className={inp}
              placeholder="Gate code, landmarks, handling instructions…"
            />
          </Field>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Toggle
            label="Contactless delivery"
            hint="Rider knocks then steps back."
            checked={!!prefs.contactless}
            onChange={(v) => setPrefs({ ...prefs, contactless: v })}
          />
          <Toggle
            label="Leave at door"
            hint="No handoff required."
            checked={!!prefs.leave_at_door}
            onChange={(v) => setPrefs({ ...prefs, leave_at_door: v })}
          />
          <Toggle
            label="Personalized recommendations"
            hint="Show picks based on my history."
            checked={prefs.recommendations !== false}
            onChange={(v) => setPrefs({ ...prefs, recommendations: v })}
          />
        </div>
      </GlassPanel>

      <GlassPanel className="mb-6">
        <SectionHeading title="Favourite categories" />
        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">No categories available yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const on = (prefs.favorite_categories ?? []).includes(c.slug);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCategory(c.slug)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${on ? "border-primary bg-primary/10 text-primary" : "border-border/60 bg-card text-muted-foreground hover:text-foreground"}`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        )}
      </GlassPanel>

      <div className="flex justify-end">
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save preferences
        </button>
      </div>
      {saveError ? (
        <p className="mt-3 text-sm font-medium text-destructive" role="alert">
          {saveError}
        </p>
      ) : null}
    </AccountShell>
  );
}

const inp =
  "w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40";
function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${full ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}
function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4">
      <span>
        <span className="block font-semibold text-foreground">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 accent-primary"
      />
    </label>
  );
}
