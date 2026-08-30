import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Loader2, CreditCard, Plus, Star, Trash2, Pencil, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ErrorState } from "@/components/veggie/AsyncState";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/payment-methods")({
  component: PaymentMethodsPage,
  head: () => ({
    meta: [{ title: "Payment methods · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type PM = {
  id: string;
  kind: string;
  brand: string | null;
  last4: string | null;
  upi_vpa: string | null;
  holder_name: string | null;
  is_default: boolean;
  expires_month: number | null;
  expires_year: number | null;
};

function PaymentMethodsPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<PM[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [kind, setKind] = useState<"card" | "upi" | "wallet" | "cod">("upi");
  const [form, setForm] = useState({
    brand: "",
    last4: "",
    upi_vpa: "",
    holder_name: "",
    expires_month: "",
    expires_year: "",
    wallet_provider: "",
  });
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    const { data, error } = await supabase
      .from("payment_methods")
      .select("*")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) setLoadError(error.message);
    setRows((data ?? []) as PM[]);
    setLoading(false);
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    if (!user) return;
    setSaving(true);
    setActionError(null);
    const payload: Record<string, unknown> = {
      user_id: user.id,
      kind,
      holder_name: form.holder_name || null,
    };
    if (kind === "card") {
      payload.brand = form.brand || null;
      payload.last4 = form.last4.slice(-4) || null;
      payload.expires_month = form.expires_month ? Number(form.expires_month) : null;
      payload.expires_year = form.expires_year ? Number(form.expires_year) : null;
    }
    if (kind === "upi") {
      payload.upi_vpa = form.upi_vpa || null;
    }
    if (kind === "wallet") {
      payload.wallet_provider = form.wallet_provider || null;
    }
    const { error } = editingId
      ? await supabase
          .from("payment_methods")
          .update(payload as never)
          .eq("id", editingId)
          .eq("user_id", user.id)
      : await supabase.from("payment_methods").insert(payload as never);
    setSaving(false);
    if (error) {
      setActionError(error.message);
      return;
    }
    setForm({
      brand: "",
      last4: "",
      upi_vpa: "",
      holder_name: "",
      expires_month: "",
      expires_year: "",
      wallet_provider: "",
    });
    setEditingId(null);
    load();
  }

  function startEdit(pm: PM) {
    setEditingId(pm.id);
    setKind(pm.kind as typeof kind);
    setForm({
      brand: pm.brand ?? "",
      last4: pm.last4 ?? "",
      upi_vpa: pm.upi_vpa ?? "",
      holder_name: pm.holder_name ?? "",
      expires_month: pm.expires_month ? String(pm.expires_month) : "",
      expires_year: pm.expires_year ? String(pm.expires_year) : "",
      wallet_provider: "",
    });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({
      brand: "",
      last4: "",
      upi_vpa: "",
      holder_name: "",
      expires_month: "",
      expires_year: "",
      wallet_provider: "",
    });
  }

  async function makeDefault(id: string) {
    if (!user) return;
    setActionError(null);
    const { error: clearError } = await supabase
      .from("payment_methods")
      .update({ is_default: false } as never)
      .eq("user_id", user.id)
      .neq("id", id);
    if (clearError) {
      setActionError(clearError.message);
      return;
    }
    const { error } = await supabase
      .from("payment_methods")
      .update({ is_default: true } as never)
      .eq("id", id);
    if (error) {
      setActionError(error.message);
      return;
    }
    load();
  }

  async function remove(id: string) {
    if (!confirm("Remove this payment method?")) return;
    setActionError(null);
    const { error } = await supabase.from("payment_methods").delete().eq("id", id);
    if (error) {
      setActionError(error.message);
      return;
    }
    load();
  }

  const inp =
    "w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <AccountShell
      title="Payment methods"
      description="Save your preferred ways to pay for faster checkout."
    >
      <GlassPanel className="mb-6">
        <SectionHeading
          title={editingId ? "Edit method" : "Add a method"}
          action={
            editingId ? (
              <button
                onClick={cancelEdit}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold hover:bg-muted/70"
              >
                <X className="size-3" /> Cancel edit
              </button>
            ) : null
          }
        />
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(["upi", "card", "wallet", "cod"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold capitalize ${kind === k ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border/60 text-muted-foreground hover:text-foreground"}`}
            >
              {k === "cod" ? "Cash on delivery" : k.toUpperCase()}
            </button>
          ))}
        </div>
        {kind === "card" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Card brand (Visa, Mastercard…)"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className={inp}
            />
            <input
              placeholder="Last 4 digits"
              maxLength={4}
              value={form.last4}
              onChange={(e) => setForm({ ...form, last4: e.target.value.replace(/\D/g, "") })}
              className={inp}
            />
            <input
              placeholder="Holder name"
              value={form.holder_name}
              onChange={(e) => setForm({ ...form, holder_name: e.target.value })}
              className={inp}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="MM"
                maxLength={2}
                value={form.expires_month}
                onChange={(e) =>
                  setForm({ ...form, expires_month: e.target.value.replace(/\D/g, "") })
                }
                className={inp}
              />
              <input
                placeholder="YYYY"
                maxLength={4}
                value={form.expires_year}
                onChange={(e) =>
                  setForm({ ...form, expires_year: e.target.value.replace(/\D/g, "") })
                }
                className={inp}
              />
            </div>
          </div>
        )}
        {kind === "upi" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="UPI ID (e.g. name@bank)"
              value={form.upi_vpa}
              onChange={(e) => setForm({ ...form, upi_vpa: e.target.value })}
              className={inp}
            />
            <input
              placeholder="Holder name"
              value={form.holder_name}
              onChange={(e) => setForm({ ...form, holder_name: e.target.value })}
              className={inp}
            />
          </div>
        )}
        {kind === "wallet" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Wallet (Paytm, PhonePe…)"
              value={form.wallet_provider}
              onChange={(e) => setForm({ ...form, wallet_provider: e.target.value })}
              className={inp}
            />
            <input
              placeholder="Holder name"
              value={form.holder_name}
              onChange={(e) => setForm({ ...form, holder_name: e.target.value })}
              className={inp}
            />
          </div>
        )}
        {kind === "cod" && (
          <p className="text-sm text-muted-foreground">
            Save Cash on Delivery as a preferred option — no details required.
          </p>
        )}
        <div className="mt-4 flex justify-end">
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}{" "}
            {editingId ? "Update method" : "Save method"}
          </button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          We never store full card numbers or CVV. Only display metadata (brand, last 4).
        </p>
        {actionError ? (
          <p className="mt-3 text-sm font-medium text-destructive" role="alert">
            {actionError}
          </p>
        ) : null}
      </GlassPanel>

      <SectionHeading title="Saved methods" />
      {loading ? (
        <div className="grid place-items-center py-12">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : loadError ? (
        <ErrorState
          message={loadError}
          onRetry={() => {
            setLoading(true);
            void load();
          }}
        />
      ) : rows.length === 0 ? (
        <GlassPanel className="text-center text-sm text-muted-foreground">
          No saved methods yet.
        </GlassPanel>
      ) : (
        <ul className="space-y-2">
          {rows.map((pm) => (
            <li
              key={pm.id}
              className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 p-4"
            >
              <div className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <CreditCard className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">
                  {pm.kind === "card"
                    ? `${pm.brand ?? "Card"} · •••• ${pm.last4 ?? "----"}`
                    : pm.kind === "upi"
                      ? (pm.upi_vpa ?? "UPI")
                      : pm.kind === "wallet"
                        ? "Wallet"
                        : "Cash on delivery"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {pm.holder_name ?? ""}
                  {pm.expires_month && pm.expires_year
                    ? ` · Exp ${pm.expires_month}/${pm.expires_year}`
                    : ""}
                </p>
              </div>
              {pm.is_default ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                  <Star className="size-3" /> Default
                </span>
              ) : (
                <button
                  onClick={() => makeDefault(pm.id)}
                  className="rounded-full border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  Make default
                </button>
              )}
              <button
                onClick={() => startEdit(pm)}
                aria-label="Edit"
                className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Pencil className="size-4" />
              </button>
              <button
                onClick={() => remove(pm.id)}
                aria-label="Remove"
                className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
