import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { logAdminAction } from "@/lib/admin-audit";
import { toast } from "sonner";
import { Loader2, Save, RotateCcw, Search } from "lucide-react";

export const Route = createFileRoute("/admin/bulk")({
  component: BulkEdit,
  head: () => ({
    meta: [
      { title: "Bulk edit · Admin · VeggieDoor" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Row = {
  id: string;
  name: string;
  slug: string;
  price_per_unit: number;
  price_per_kg: number | null;
  mrp: number | null;
  discount_price: number | null;
  stock: number;
  min_qty_g: number;
  max_qty_g: number;
  default_qty_g: number;
  step_g: number;
  pricing_mode: string;
  weight_variants: { grams: number; price: number; label?: string }[] | null;
  nutrition: { label: string; value: number; unit: string }[] | null;
  is_active: boolean;
};

type Draft = Partial<Row>;

function BulkEdit() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [applyOpen, setApplyOpen] = useState(false);

  const productsQ = useQuery({
    queryKey: ["admin-bulk-products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("name");
      if (error) throw error;
      return (data as unknown as Row[]) ?? [];
    },
  });

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const rows = productsQ.data ?? [];
    if (!q) return rows;
    return rows.filter((r) => r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q));
  }, [productsQ.data, filter]);

  const setDraft = (id: string, patch: Draft) => {
    setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  };

  const rowValue = (row: Row, key: keyof Row) => {
    const d = drafts[row.id];
    return d && key in d ? (d as Row)[key] : row[key];
  };

  const dirtyIds = useMemo(
    () => Object.keys(drafts).filter((id) => drafts[id] && Object.keys(drafts[id]).length > 0),
    [drafts],
  );

  const saveAll = useMutation({
    mutationFn: async () => {
      const rows = productsQ.data ?? [];
      const byId = new Map(rows.map((r) => [r.id, r]));
      for (const id of dirtyIds) {
        const patch = drafts[id];
        const before = byId.get(id);
        if (!patch || !before) continue;
        const { error } = await supabase
          .from("products")
          .update(patch as never)
          .eq("id", id);
        if (error) throw error;
        // Client-side audit event in addition to the DB trigger — captures the actor route.
        await logAdminAction("product.bulk_edit", "products", id, {
          name: before.name,
          changed_fields: Object.keys(patch),
          before: Object.fromEntries(Object.keys(patch).map((k) => [k, (before as never)[k]])),
          after: patch,
        });
      }
    },
    onSuccess: async () => {
      toast.success(`Saved ${dirtyIds.length} products`);
      setDrafts({});
      await qc.invalidateQueries({ queryKey: ["admin-bulk-products"] });
      await qc.invalidateQueries({ queryKey: ["admin-products"] });
      await qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl">Bulk product editor</h1>
          <p className="text-sm text-muted-foreground">
            Edit pricing, stock, weight rules and nutrition across many products at once. Every
            change is recorded in the activity log.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter by name or slug"
              className="w-64 rounded-full border border-border bg-background pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={() => setApplyOpen(true)}
            disabled={selected.size === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-40"
          >
            Apply to {selected.size} selected
          </button>
          <button
            onClick={() => setDrafts({})}
            disabled={dirtyIds.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-40"
          >
            <RotateCcw className="size-3.5" /> Reset ({dirtyIds.length})
          </button>
          <button
            onClick={() => saveAll.mutate()}
            disabled={dirtyIds.length === 0 || saveAll.isPending}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {saveAll.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            Save {dirtyIds.length} change{dirtyIds.length === 1 ? "" : "s"}
          </button>
        </div>
      </header>

      {productsQ.isLoading ? (
        <div className="grid place-items-center rounded-2xl border border-border/60 bg-card p-10">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border/60 bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="p-2">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && filtered.every((r) => selected.has(r.id))}
                    onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) filtered.forEach((r) => next.add(r.id));
                      else filtered.forEach((r) => next.delete(r.id));
                      setSelected(next);
                    }}
                  />
                </th>
                <th className="p-2 text-left">Product</th>
                <th className="p-2 text-right">Price/kg</th>
                <th className="p-2 text-right">MRP</th>
                <th className="p-2 text-right">Discount</th>
                <th className="p-2 text-right">Stock</th>
                <th className="p-2 text-right">Min g</th>
                <th className="p-2 text-right">Max g</th>
                <th className="p-2 text-right">Default g</th>
                <th className="p-2 text-right">Step g</th>
                <th className="p-2">Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filtered.map((r) => {
                const dirty = !!drafts[r.id] && Object.keys(drafts[r.id]).length > 0;
                return (
                  <tr key={r.id} className={dirty ? "bg-amber-500/5" : ""}>
                    <td className="p-2 align-middle">
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(r.id);
                          else next.delete(r.id);
                          setSelected(next);
                        }}
                      />
                    </td>
                    <td className="p-2">
                      <p className="font-semibold">{r.name}</p>
                      <p className="text-[11px] text-muted-foreground">{r.slug}</p>
                    </td>
                    <NumCell
                      value={rowValue(r, "price_per_kg") as number | null}
                      onChange={(v) => setDraft(r.id, { price_per_kg: v })}
                    />
                    <NumCell
                      value={rowValue(r, "mrp") as number | null}
                      onChange={(v) => setDraft(r.id, { mrp: v })}
                    />
                    <NumCell
                      value={rowValue(r, "discount_price") as number | null}
                      onChange={(v) => setDraft(r.id, { discount_price: v })}
                    />
                    <NumCell
                      value={rowValue(r, "stock") as number}
                      onChange={(v) => setDraft(r.id, { stock: v ?? 0 })}
                    />
                    <NumCell
                      value={rowValue(r, "min_qty_g") as number}
                      onChange={(v) => setDraft(r.id, { min_qty_g: v ?? 0 })}
                    />
                    <NumCell
                      value={rowValue(r, "max_qty_g") as number}
                      onChange={(v) => setDraft(r.id, { max_qty_g: v ?? 0 })}
                    />
                    <NumCell
                      value={rowValue(r, "default_qty_g") as number}
                      onChange={(v) => setDraft(r.id, { default_qty_g: v ?? 0 })}
                    />
                    <NumCell
                      value={rowValue(r, "step_g") as number}
                      onChange={(v) => setDraft(r.id, { step_g: v ?? 1 })}
                    />
                    <td className="p-2">
                      <select
                        value={String(rowValue(r, "pricing_mode"))}
                        onChange={(e) => setDraft(r.id, { pricing_mode: e.target.value })}
                        className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                      >
                        <option value="variants">variants</option>
                        <option value="per_kg">per_kg</option>
                        <option value="per_gram">per_gram</option>
                        <option value="per_unit">per_unit</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-sm text-muted-foreground">
                    No products match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {applyOpen && (
        <ApplyModal
          count={selected.size}
          onClose={() => setApplyOpen(false)}
          onApply={(op) => {
            const rows = productsQ.data ?? [];
            const nextDrafts = { ...drafts };
            rows
              .filter((r) => selected.has(r.id))
              .forEach((r) => {
                const patch: Draft = { ...(nextDrafts[r.id] ?? {}) };
                if (op.pricePctDelta != null) {
                  const base = patch.price_per_kg ?? r.price_per_kg ?? 0;
                  patch.price_per_kg = Math.max(0, Math.round(base * (1 + op.pricePctDelta / 100)));
                }
                if (op.setStock != null) patch.stock = op.setStock;
                if (op.setStep != null) patch.step_g = op.setStep;
                if (op.setMin != null) patch.min_qty_g = op.setMin;
                if (op.setMax != null) patch.max_qty_g = op.setMax;
                if (op.setPricingMode) patch.pricing_mode = op.setPricingMode;
                if (op.replaceVariantsJson) {
                  try {
                    patch.weight_variants = JSON.parse(op.replaceVariantsJson);
                  } catch {
                    toast.error(`Invalid variants JSON for ${r.name}`);
                  }
                }
                if (op.replaceNutritionJson) {
                  try {
                    patch.nutrition = JSON.parse(op.replaceNutritionJson);
                  } catch {
                    toast.error(`Invalid nutrition JSON for ${r.name}`);
                  }
                }
                nextDrafts[r.id] = patch;
              });
            setDrafts(nextDrafts);
            setApplyOpen(false);
            toast.success(`Staged changes on ${selected.size} products — click Save to commit`);
          }}
        />
      )}
    </div>
  );
}

function NumCell({
  value,
  onChange,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
}) {
  return (
    <td className="p-2 text-right">
      <input
        type="number"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className="w-20 rounded-md border border-border bg-background px-2 py-1 text-right text-xs tabular-nums"
      />
    </td>
  );
}

type BulkOp = {
  pricePctDelta?: number | null;
  setStock?: number | null;
  setStep?: number | null;
  setMin?: number | null;
  setMax?: number | null;
  setPricingMode?: string | null;
  replaceVariantsJson?: string;
  replaceNutritionJson?: string;
};

function ApplyModal({
  count,
  onClose,
  onApply,
}: {
  count: number;
  onClose: () => void;
  onApply: (op: BulkOp) => void;
}) {
  const [op, setOp] = useState<BulkOp>({});
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-3xl border border-border/60 bg-card p-6 shadow-2xl">
        <h3 className="font-serif text-2xl">Apply to {count} products</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Fields left blank are unchanged. Changes are staged — click Save to commit.
        </p>
        <div className="mt-4 grid gap-3">
          <Field label="Price change % (e.g. -10 or 5)">
            <input
              type="number"
              step="0.1"
              onChange={(e) =>
                setOp({
                  ...op,
                  pricePctDelta: e.target.value === "" ? null : Number(e.target.value),
                })
              }
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Set stock">
              <input
                type="number"
                onChange={(e) =>
                  setOp({ ...op, setStock: e.target.value === "" ? null : Number(e.target.value) })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Set step (g)">
              <input
                type="number"
                onChange={(e) =>
                  setOp({ ...op, setStep: e.target.value === "" ? null : Number(e.target.value) })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Set min (g)">
              <input
                type="number"
                onChange={(e) =>
                  setOp({ ...op, setMin: e.target.value === "" ? null : Number(e.target.value) })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Set max (g)">
              <input
                type="number"
                onChange={(e) =>
                  setOp({ ...op, setMax: e.target.value === "" ? null : Number(e.target.value) })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </Field>
          </div>
          <Field label="Pricing mode">
            <select
              onChange={(e) => setOp({ ...op, setPricingMode: e.target.value || null })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">— no change —</option>
              <option value="variants">variants</option>
              <option value="per_kg">per_kg</option>
              <option value="per_gram">per_gram</option>
              <option value="per_unit">per_unit</option>
            </select>
          </Field>
          <Field label='Replace weight variants (JSON array, e.g. [{"grams":500,"price":200}])'>
            <textarea
              rows={3}
              onChange={(e) => setOp({ ...op, replaceVariantsJson: e.target.value || undefined })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs"
            />
          </Field>
          <Field label="Replace nutrition (JSON array of {label,value,unit})">
            <textarea
              rows={3}
              onChange={(e) => setOp({ ...op, replaceNutritionJson: e.target.value || undefined })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs"
            />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-full border border-border px-5 py-2 text-sm font-semibold hover:bg-muted"
          >
            Cancel
          </button>
          <button
            onClick={() => onApply(op)}
            className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
          >
            Stage changes
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
