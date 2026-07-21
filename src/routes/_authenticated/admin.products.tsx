import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Pencil, Trash2, Loader2, X, Package, Eye, EyeOff, FolderOpen } from "lucide-react";
import { ImageUpload } from "@/components/veggie/ImageUpload";
import { MediaPicker } from "@/components/admin/MediaPicker";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { logAdminAction } from "@/lib/admin-audit";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";

export const Route = createFileRoute("/_authenticated/admin/products")({
  component: AdminProducts,
});

type Product = {
  id: string;
  slug: string;
  name: string;
  category_id: string | null;
  description: string | null;
  price_per_unit: number;
  unit: string;
  base_weight_grams: number;
  image_url: string | null;
  is_organic: boolean;
  is_active: boolean;
  stock: number;
  published_at?: string | null;
};

type Category = { id: string; name: string; slug: string };

const EMPTY: Omit<Product, "id"> = {
  slug: "",
  name: "",
  category_id: null,
  description: "",
  price_per_unit: 0,
  unit: "kg",
  base_weight_grams: 500,
  image_url: "",
  is_organic: false,
  is_active: true,
  stock: 100,
};

function AdminProducts() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<(Partial<Product> & Omit<Product, "id">) | null>(null);
  const [publishTarget, setPublishTarget] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const products = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("name");
      if (error) throw error;
      return data as Product[];
    },
  });
  const cats = useQuery({
    queryKey: ["admin-categories-min"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id,name,slug").order("name");
      if (error) throw error;
      return data as Category[];
    },
  });

  const save = useMutation({
    mutationFn: async (p: Partial<Product> & Omit<Product, "id">) => {
      // Stamp published_at when transitioning to active.
      const payload: Partial<Product> & Omit<Product, "id"> = { ...p };
      if (payload.is_active && !payload.published_at) {
        payload.published_at = new Date().toISOString();
      }
      if (p.id) {
        const idVal = p.id;
        const { id, ...rest } = payload;
        void id;
        // Capture the row before mutating so the audit log can diff and roll back.
        const { data: before } = await supabase.from("products").select("*").eq("id", idVal).maybeSingle();
        const { data: after, error } = await supabase.from("products").update(rest).eq("id", idVal).select("*").single();
        if (error) throw error;
        await logAdminAction("product.update", "products", idVal, { name: payload.name, before, after });
      } else {
        const { data, error } = await supabase.from("products").insert(payload).select("*").single();
        if (error) throw error;
        await logAdminAction("product.create", "products", data?.id ?? null, { name: payload.name, after: data });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      setEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleActive = useMutation({
    mutationFn: async (p: Product) => {
      const next = !p.is_active;
      const { data: before } = await supabase.from("products").select("*").eq("id", p.id).maybeSingle();
      const { data: after, error } = await supabase
        .from("products")
        .update({ is_active: next, published_at: next ? (p.published_at ?? new Date().toISOString()) : (p.published_at ?? null) })
        .eq("id", p.id)
        .select("*")
        .single();
      if (error) throw error;
      await logAdminAction(next ? "product.publish" : "product.unpublish", "products", p.id, { name: p.name, before, after });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Updated");
      setPublishTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      // Snapshot the full row so rollback can re-insert it.
      const { data: before } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
      await logAdminAction("product.delete", "products", id, { name: (before as { name?: string } | null)?.name ?? null, before });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Deleted");
      setDeleteTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-serif text-2xl text-foreground">Products ({products.data?.length ?? 0})</h2>
        <button
          onClick={() => setEditing({ ...EMPTY })}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" /> New product
        </button>
      </div>
      {products.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
      ) : products.data?.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Package className="mx-auto size-8 text-primary" />
          <p className="mt-2">No products yet — create the first one.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/60 bg-card">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Product</th>
                <th className="px-4 py-3 text-left">Price</th>
                <th className="px-4 py-3 text-left">Stock</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {products.data?.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {p.image_url ? (
                        <img src={p.image_url} alt="" className="size-10 rounded-lg object-cover" />
                      ) : (
                        <div className="size-10 rounded-lg bg-muted" />
                      )}
                      <div>
                        <p className="font-semibold text-foreground">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-foreground">{formatINR(p.price_per_unit)}/{p.unit}</td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">{p.stock}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => (p.is_active ? toggleActive.mutate(p) : setPublishTarget(p))}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${p.is_active ? "bg-primary/10 text-primary hover:bg-primary/20" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}
                      title={p.is_active ? "Click to unpublish" : "Click to publish (confirm)"}
                    >
                      {p.is_active ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
                      {p.is_active ? "Published" : "Draft"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setEditing({ ...p, description: p.description ?? "", image_url: p.image_url ?? "" })} className="mr-2 inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">
                      <Pencil className="size-3" /> Edit
                    </button>
                    <button onClick={() => setDeleteTarget(p)} className="inline-flex items-center gap-1 rounded-full border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10">
                      <Trash2 className="size-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Editor
          value={editing}
          categories={cats.data ?? []}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSave={() => save.mutate(editing)}
          saving={save.isPending}
        />
      )}

      <ConfirmDialog
        open={!!publishTarget}
        title="Publish this product?"
        tone="publish"
        confirmLabel="Publish now"
        message={<>The product <strong>{publishTarget?.name}</strong> will become visible to every shopper and appear in search, category, and homepage listings.</>}
        loading={toggleActive.isPending}
        onCancel={() => setPublishTarget(null)}
        onConfirm={() => publishTarget && toggleActive.mutate(publishTarget)}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this product?"
        tone="danger"
        confirmLabel="Delete permanently"
        message={<>Removes <strong>{deleteTarget?.name}</strong> from the catalog. This can't be undone and may break orders that reference it.</>}
        loading={del.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && del.mutate(deleteTarget.id)}
      />
    </section>
  );
}

function Editor({
  value,
  categories,
  onChange,
  onClose,
  onSave,
  saving,
}: {
  value: Partial<Product> & Omit<Product, "id">;
  categories: Category[];
  onChange: (v: Partial<Product> & Omit<Product, "id">) => void;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border border-border/60 bg-card shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-border/60 bg-card/95 backdrop-blur px-6 py-4">
          <h3 className="font-serif text-2xl">{value.id ? "Edit product" : "New product"}</h3>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-full hover:bg-muted"><X className="size-4" /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); onSave(); }} className="space-y-4 p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <F label="Name" value={value.name} onChange={(v) => onChange({ ...value, name: v })} required />
            <F label="Slug" value={value.slug} onChange={(v) => onChange({ ...value, slug: v })} required />
          </div>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">Category</span>
            <select
              value={value.category_id ?? ""}
              onChange={(e) => onChange({ ...value, category_id: e.target.value || null })}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
            >
              <option value="">— None —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-muted-foreground">Description</span>
            <textarea
              value={value.description ?? ""}
              onChange={(e) => onChange({ ...value, description: e.target.value })}
              rows={3}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-4">
            <F label="Price (₹)" type="number" value={String(value.price_per_unit)} onChange={(v) => onChange({ ...value, price_per_unit: Number(v) || 0 })} />
            <F label="Unit" value={value.unit} onChange={(v) => onChange({ ...value, unit: v })} />
            <F label="Weight (g)" type="number" value={String(value.base_weight_grams)} onChange={(v) => onChange({ ...value, base_weight_grams: Number(v) || 0 })} />
            <F label="Stock" type="number" value={String(value.stock)} onChange={(v) => onChange({ ...value, stock: Number(v) || 0 })} />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-muted-foreground">Product image</span>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                <FolderOpen className="size-3.5" /> Browse library
              </button>
            </div>
            <ImageUpload
              value={value.image_url ?? null}
              onChange={(url) => onChange({ ...value, image_url: url ?? "" })}
              folder="product"
              label=""
            />
          </div>
          <MediaPicker
            open={pickerOpen}
            defaultFolder="product"
            onClose={() => setPickerOpen(false)}
            onSelect={(url) => {
              onChange({ ...value, image_url: url });
              setPickerOpen(false);
            }}
          />
          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={value.is_active} onChange={(e) => onChange({ ...value, is_active: e.target.checked })} /> Active</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={value.is_organic} onChange={(e) => onChange({ ...value, is_organic: e.target.checked })} /> Organic</label>
          </div>
          <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
            <button type="button" onClick={onClose} className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {saving && <Loader2 className="size-4 animate-spin" />} Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function F({ label, value, onChange, required, type = "text" }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; type?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30" />
    </label>
  );
}