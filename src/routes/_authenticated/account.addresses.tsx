import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, Plus, Pencil, Trash2, Star, Home, Briefcase, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { AddressMapPicker } from "@/components/veggie/AddressMapPicker";

export const Route = createFileRoute("/_authenticated/account/addresses")({
  component: AddressesPage,
  head: () => ({ meta: [{ title: "Address book · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

type Address = {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  instructions: string | null;
  is_default: boolean;
};

type FormState = Omit<Address, "id" | "is_default"> & { id?: string; is_default: boolean };

const EMPTY: FormState = {
  label: "Home",
  recipient_name: "",
  phone: "",
  line1: "",
  line2: "",
  landmark: "",
  city: "Jammu",
  state: "Jammu & Kashmir",
  pincode: "",
  latitude: null,
  longitude: null,
  instructions: "",
  is_default: false,
};

function AddressesPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<FormState | null>(null);

  const { data: addresses = [], isLoading } = useQuery({
    queryKey: ["addresses", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("addresses")
        .select("*")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Address[];
    },
  });

  const save = useMutation({
    mutationFn: async (form: FormState) => {
      // If marking default, clear others
      if (form.is_default) {
        await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
      }
      const payload = { ...form, user_id: user.id };
      if (form.id) {
        const { error } = await supabase.from("addresses").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("addresses").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["addresses", user.id] });
      setEditing(null);
      toast.success("Address saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("addresses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["addresses", user.id] });
      toast.success("Address removed");
    },
  });

  const makeDefault = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
      const { error } = await supabase.from("addresses").update({ is_default: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses", user.id] }),
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="ambient-depth" aria-hidden />
      <Header />
      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-8 md:py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <Link to="/account" className="text-xs font-semibold uppercase tracking-[0.2em] text-primary hover:underline">
              ← Account
            </Link>
            <h1 className="mt-1 font-serif text-4xl md:text-5xl font-normal tracking-[-0.02em] text-foreground">
              Address book
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">Save homes, offices and drop points for one-tap checkout.</p>
          </div>
          <button
            onClick={() => setEditing({ ...EMPTY, is_default: addresses.length === 0 })}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:-translate-y-0.5 transition-transform"
          >
            <Plus className="size-4" /> New address
          </button>
        </div>

        {isLoading ? (
          <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : addresses.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center">
            <MapPin className="mx-auto size-8 text-primary" />
            <p className="mt-3 font-serif text-2xl text-foreground">No addresses yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Add your first delivery address to speed up checkout.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {addresses.map((a) => (
              <article
                key={a.id}
                className="group relative rounded-3xl border border-border/60 bg-card p-6 card-lift"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                      {a.label === "Work" ? <Briefcase className="size-4" /> : <Home className="size-4" />}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{a.label}</p>
                      <p className="text-xs text-muted-foreground">{a.recipient_name}</p>
                    </div>
                  </div>
                  {a.is_default && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                      <Star className="size-3 fill-primary" /> Default
                    </span>
                  )}
                </div>
                <p className="mt-4 text-sm text-foreground leading-relaxed">
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ""}
                  <br />
                  {a.city}, {a.state} {a.pincode}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{a.phone}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() => setEditing({ ...a, line2: a.line2 ?? "", landmark: a.landmark ?? "", instructions: a.instructions ?? "" })}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    <Pencil className="size-3" /> Edit
                  </button>
                  {!a.is_default && (
                    <button
                      onClick={() => makeDefault.mutate(a.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <Star className="size-3" /> Set default
                    </button>
                  )}
                  <button
                    onClick={() => confirm("Delete this address?") && del.mutate(a.id)}
                    className="ml-auto inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-background px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-3" /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />

      {editing && (
        <AddressDialog
          value={editing}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSave={() => save.mutate(editing)}
          saving={save.isPending}
        />
      )}
    </div>
  );
}

function AddressDialog({
  value,
  onChange,
  onClose,
  onSave,
  saving,
}: {
  value: FormState;
  onChange: (v: FormState) => void;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[100] grid place-items-end sm:place-items-center bg-black/60 p-0 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border/60 bg-card shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/60 bg-card/95 backdrop-blur px-6 py-4">
          <h2 className="font-serif text-2xl text-foreground">{value.id ? "Edit address" : "New address"}</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave();
          }}
          className="space-y-5 p-6"
        >
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pick on map</label>
            <p className="mb-2 text-xs text-muted-foreground">Drag the pin or click anywhere. City, state and pincode auto-fill.</p>
            <AddressMapPicker
              initial={value.latitude != null && value.longitude != null ? { lat: Number(value.latitude), lng: Number(value.longitude) } : undefined}
              onChange={(r) =>
                onChange({
                  ...value,
                  latitude: r.latitude,
                  longitude: r.longitude,
                  line1: r.line1 || value.line1,
                  city: r.city || value.city,
                  state: r.state || value.state,
                  pincode: r.pincode || value.pincode,
                })
              }
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {(["Home", "Work", "Other"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onChange({ ...value, label: l })}
                className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors ${
                  value.label === l ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Recipient name" value={value.recipient_name} onChange={(v) => onChange({ ...value, recipient_name: v })} required />
            <Field label="Phone" value={value.phone} onChange={(v) => onChange({ ...value, phone: v })} required />
          </div>
          <Field label="Address line 1" value={value.line1} onChange={(v) => onChange({ ...value, line1: v })} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Apartment / floor" value={value.line2 || ""} onChange={(v) => onChange({ ...value, line2: v })} />
            <Field label="Landmark" value={value.landmark || ""} onChange={(v) => onChange({ ...value, landmark: v })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="City" value={value.city} onChange={(v) => onChange({ ...value, city: v })} required />
            <Field label="State" value={value.state} onChange={(v) => onChange({ ...value, state: v })} required />
            <Field label="Pincode" value={value.pincode} onChange={(v) => onChange({ ...value, pincode: v })} required />
          </div>
          <Field label="Delivery instructions" value={value.instructions || ""} onChange={(v) => onChange({ ...value, instructions: v })} />

          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={value.is_default}
              onChange={(e) => onChange({ ...value, is_default: e.target.checked })}
              className="size-4 rounded border-border text-primary"
            />
            Set as default delivery address
          </label>

          <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
            <button type="button" onClick={onClose} className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:-translate-y-0.5 transition-transform disabled:opacity-60"
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              Save address
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
    </label>
  );
}