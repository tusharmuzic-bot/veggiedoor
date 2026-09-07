import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Pencil, Trash2, Loader2, X, Ticket } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/coupons")({ component: AdminCoupons });

type Coupon = {
  id?: string;
  code: string;
  description: string | null;
  discount_type: "percent" | "fixed";
  discount_value: number;
  min_purchase: number;
  max_discount: number | null;
  max_uses: number | null;
  per_user_limit: number | null;
  free_delivery: boolean;
  product_slugs: string[] | null;
  category_slugs: string[] | null;
  uses_count?: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
};

const EMPTY: Coupon = {
  code: "",
  description: "",
  discount_type: "percent",
  discount_value: 10,
  min_purchase: 0,
  max_discount: null,
  max_uses: null,
  per_user_limit: null,
  free_delivery: false,
  product_slugs: null,
  category_slugs: null,
  starts_at: null,
  expires_at: null,
  is_active: true,
};

const parseList = (v: string): string[] | null => {
  const items = v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : null;
};


function AdminCoupons() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Coupon | null>(null);
  const q = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coupons" as never)
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Coupon[];
    },
  });
  const save = useMutation({
    mutationFn: async (c: Coupon) => {
      if (c.id) {
        const { id, uses_count, ...rest } = c;
        const { error } = await supabase
          .from("coupons" as never)
          .update(rest as never)
          .eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("coupons" as never)
          .insert({ ...c, code: c.code.toUpperCase() } as never);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-coupons"] });
      setEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("coupons" as never)
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-coupons"] });
      toast.success("Deleted");
    },
  });

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-serif text-2xl">Coupons ({q.data?.length ?? 0})</h2>
        <button
          onClick={() => setEditing({ ...EMPTY })}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" /> New coupon
        </button>
      </div>
      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : q.data?.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Ticket className="mx-auto size-8 text-primary" />
          <p className="mt-2">No coupons yet.</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {q.data?.map((c) => (
            <article key={c.id} className="rounded-3xl border border-border/60 bg-card p-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-lg font-bold tracking-wider">{c.code}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${c.is_active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {c.is_active ? "Active" : "Off"}
                </span>
              </div>
              <p className="mt-2 font-serif text-2xl">
                {c.discount_type === "percent" ? `${c.discount_value}%` : `₹${c.discount_value}`}{" "}
                off
              </p>
              {c.description && (
                <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                Min ₹{c.min_purchase} · Used {c.uses_count ?? 0}
                {c.max_uses ? `/${c.max_uses}` : ""}
              </p>
              {c.expires_at && (
                <p className="text-xs text-muted-foreground">
                  Expires {new Date(c.expires_at).toLocaleDateString()}
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => setEditing({ ...c, description: c.description ?? "" })}
                  className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  <Pencil className="size-3" /> Edit
                </button>
                <button
                  onClick={() => c.id && confirm(`Delete ${c.code}?`) && del.mutate(c.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded-full border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-border/60 bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
              <h3 className="font-serif text-2xl">{editing.id ? "Edit coupon" : "New coupon"}</h3>
              <button
                onClick={() => setEditing(null)}
                className="grid size-9 place-items-center rounded-full hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="space-y-4 p-6"
            >
              <F
                label="Code"
                value={editing.code}
                onChange={(v) => setEditing({ ...editing, code: v.toUpperCase() })}
                required
              />
              <label className="block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">
                  Description
                </span>
                <input
                  value={editing.description ?? ""}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">
                    Type
                  </span>
                  <select
                    value={editing.discount_type}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        discount_type: e.target.value as "percent" | "fixed",
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="fixed">Fixed (₹)</option>
                  </select>
                </label>
                <F
                  label="Value"
                  type="number"
                  value={String(editing.discount_value)}
                  onChange={(v) => setEditing({ ...editing, discount_value: Number(v) || 0 })}
                />
                <F
                  label="Min purchase (₹)"
                  type="number"
                  value={String(editing.min_purchase)}
                  onChange={(v) => setEditing({ ...editing, min_purchase: Number(v) || 0 })}
                />
                <F
                  label="Max uses (blank = unlimited)"
                  type="number"
                  value={editing.max_uses?.toString() ?? ""}
                  onChange={(v) => setEditing({ ...editing, max_uses: v ? Number(v) : null })}
                />
                <F
                  label="Max discount (₹, blank = no cap)"
                  type="number"
                  value={editing.max_discount?.toString() ?? ""}
                  onChange={(v) => setEditing({ ...editing, max_discount: v ? Number(v) : null })}
                />
                <F
                  label="Per-customer limit (blank = unlimited)"
                  type="number"
                  value={editing.per_user_limit?.toString() ?? ""}
                  onChange={(v) => setEditing({ ...editing, per_user_limit: v ? Number(v) : null })}
                />
                <F
                  label="Starts at"
                  type="datetime-local"
                  value={editing.starts_at?.slice(0, 16) ?? ""}
                  onChange={(v) =>
                    setEditing({ ...editing, starts_at: v ? new Date(v).toISOString() : null })
                  }
                />
                <F
                  label="Expires at"
                  type="datetime-local"
                  value={editing.expires_at?.slice(0, 16) ?? ""}
                  onChange={(v) =>
                    setEditing({ ...editing, expires_at: v ? new Date(v).toISOString() : null })
                  }
                />
              </div>
              <F
                label="Product scope (comma-separated slugs, blank = all)"
                value={(editing.product_slugs ?? []).join(", ")}
                onChange={(v) => setEditing({ ...editing, product_slugs: parseList(v) })}
              />
              <F
                label="Category scope (comma-separated slugs, blank = all)"
                value={(editing.category_slugs ?? []).join(", ")}
                onChange={(v) => setEditing({ ...editing, category_slugs: parseList(v) })}
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.free_delivery}
                  onChange={(e) => setEditing({ ...editing, free_delivery: e.target.checked })}
                />{" "}
                Also give free delivery
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.is_active}
                  onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                />{" "}
                Active
              </label>

              <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={save.isPending}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {save.isPending && <Loader2 className="size-4 animate-spin" />} Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

function F({
  label,
  value,
  onChange,
  required,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
    </label>
  );
}
