import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Pencil, Trash2, Loader2, X, Package, Eye, EyeOff, FolderOpen } from "lucide-react";
import { QuantitySelector } from "@/components/veggie/QuantitySelector";
import type { Product as CatalogProduct } from "@/lib/veggie-data";
import { ImageUpload } from "@/components/veggie/ImageUpload";
import { MediaPicker } from "@/components/admin/MediaPicker";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { logAdminAction } from "@/lib/admin-audit";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";
import { resolveAssetUrl } from "@/lib/asset-url";
import { SmartImage } from "@/components/veggie/SmartImage";
import { auditProductForPublish } from "@/lib/catalog-audit.functions";
import type { CatalogIssue } from "@/lib/catalog-audit.server";
import {
  draftProductNutrition,
  fillProductNutrition,
} from "@/lib/product-nutrition.functions";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/admin/products")({
  component: AdminProducts,
});

type PricingMode = "variants" | "per_kg" | "per_gram" | "per_unit";
type WeightVariant = { grams: number; price: number; label?: string };
type Nutrient = { label: string; value: number; unit: string };

type Product = {
  id: string;
  slug: string;
  name: string;
  category_id: string | null;
  description: string | null;
  short_description: string | null;
  tagline: string | null;
  price_per_unit: number;
  unit: string;
  base_weight_grams: number;
  image_url: string | null;
  is_organic: boolean;
  is_active: boolean;
  is_featured: boolean;
  is_bestseller: boolean;
  is_seasonal: boolean;
  stock: number;
  sku: string | null;
  barcode: string | null;
  mrp: number | null;
  discount_price: number | null;
  seo_title: string | null;
  seo_description: string | null;
  origin: string | null;
  shelf_life: string | null;
  storage_tips: string | null;
  tags: string[] | null;
  benefits: string[] | null;
  cooking_tips_list: string[] | null;
  nutrition: Nutrient[] | null;
  // V2 pricing / weight
  pricing_mode: PricingMode;
  price_per_kg: number | null;
  price_per_gram: number | null;
  price_per_unit_each: number | null;
  min_qty_g: number;
  max_qty_g: number;
  default_qty_g: number;
  step_g: number;
  weight_variants: WeightVariant[];
  allow_custom_qty: boolean;
  unit_label: string | null;
  published_at?: string | null;
};

type Category = { id: string; name: string; slug: string };

const EMPTY: Omit<Product, "id"> = {
  slug: "",
  name: "",
  category_id: null,
  description: "",
  short_description: "",
  tagline: "",
  price_per_unit: 0,
  unit: "kg",
  base_weight_grams: 500,
  image_url: "",
  is_organic: false,
  is_active: true,
  is_featured: false,
  is_bestseller: false,
  is_seasonal: false,
  stock: 100,
  sku: "",
  barcode: "",
  mrp: null,
  discount_price: null,
  seo_title: "",
  seo_description: "",
  origin: "",
  shelf_life: "",
  storage_tips: "",
  tags: [],
  benefits: [],
  cooking_tips_list: [],
  nutrition: [],
  pricing_mode: "variants",
  price_per_kg: null,
  price_per_gram: null,
  price_per_unit_each: null,
  min_qty_g: 100,
  max_qty_g: 5000,
  default_qty_g: 500,
  step_g: 50,
  weight_variants: [
    { grams: 250, price: 0 },
    { grams: 500, price: 0 },
    { grams: 1000, price: 0 },
  ],
  allow_custom_qty: true,
  unit_label: "kg",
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
      return (data as unknown as Product[]) ?? [];
    },
  });
  const cats = useQuery({
    queryKey: ["admin-categories-min"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id,name,slug")
        .order("name");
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
        const { data: before } = await supabase
          .from("products")
          .select("*")
          .eq("id", idVal)
          .maybeSingle();
        const { data: after, error } = await supabase
          .from("products")
          .update(rest as never)
          .eq("id", idVal)
          .select("*")
          .single();
        if (error) throw error;
        await logAdminAction("product.update", "products", idVal, {
          name: payload.name,
          before,
          after,
        });
      } else {
        const { data, error } = await supabase
          .from("products")
          .insert(payload as never)
          .select("*")
          .single();
        if (error) throw error;
        await logAdminAction("product.create", "products", data?.id ?? null, {
          name: payload.name,
          after: data,
        });
        // Every new product automatically gets an (editable) AI nutrition chart.
        const newId = data?.id as string | undefined;
        const hasChart = Array.isArray(payload.nutrition) && payload.nutrition.length > 0;
        if (newId && !hasChart) {
          try {
            await fillProductNutrition({ data: { productId: newId } });
            toast.success("Nutrition chart generated automatically");
          } catch (e) {
            toast.error(
              `Saved, but the nutrition chart could not be generated: ${
                e instanceof Error ? e.message : String(e)
              }`,
            );
          }
        }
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
      // Publish gate: a product may only go live when its images resolve and
      // it is reachable through search. Unpublishing is never blocked.
      if (next) {
        const { blocking } = await auditProductForPublish({ data: { productId: p.id } });
        if (blocking.length > 0) {
          throw new Error(
            `Cannot publish — ${blocking.length} issue(s): ${blocking
              .map((b: CatalogIssue) => `${b.field}: ${b.message}`)
              .join("; ")}`,
          );
        }
      }
      const { data: before } = await supabase
        .from("products")
        .select("*")
        .eq("id", p.id)
        .maybeSingle();
      const { data: after, error } = await supabase
        .from("products")
        .update({
          is_active: next,
          published_at: next
            ? (p.published_at ?? new Date().toISOString())
            : (p.published_at ?? null),
        })
        .eq("id", p.id)
        .select("*")
        .single();
      if (error) throw error;
      await logAdminAction(next ? "product.publish" : "product.unpublish", "products", p.id, {
        name: p.name,
        before,
        after,
      });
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
      const { data: before } = await supabase
        .from("products")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
      await logAdminAction("product.delete", "products", id, {
        name: (before as { name?: string } | null)?.name ?? null,
        before,
      });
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
        <h2 className="font-serif text-2xl text-foreground">
          Products ({products.data?.length ?? 0})
        </h2>
        <button
          onClick={() => setEditing({ ...EMPTY })}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" /> New product
        </button>
      </div>
      {products.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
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
                      <SmartImage
                        src={resolveAssetUrl(p.image_url)}
                        alt={p.name}
                        className="size-10 rounded-lg object-cover"
                        loading="lazy"
                      />
                      <div>
                        <p className="font-semibold text-foreground">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-foreground">
                    {p.price_per_kg
                      ? `${formatINR(Number(p.price_per_kg))}/kg`
                      : `${formatINR(p.price_per_unit)}/${p.unit}`}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <span
                      className={
                        p.stock <= 0
                          ? "text-destructive font-semibold"
                          : p.stock < 10
                            ? "text-amber-600 font-semibold"
                            : "text-muted-foreground"
                      }
                    >
                      {p.stock <= 0 ? "Out" : p.stock < 10 ? `${p.stock} low` : p.stock}
                    </span>
                  </td>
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
                    <button
                      onClick={() =>
                        setEditing({
                          ...p,
                          description: p.description ?? "",
                          image_url: p.image_url ?? "",
                        })
                      }
                      className="mr-2 inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                    >
                      <Pencil className="size-3" /> Edit
                    </button>
                    <button
                      onClick={() => setDeleteTarget(p)}
                      className="inline-flex items-center gap-1 rounded-full border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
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
        message={
          <>
            The product <strong>{publishTarget?.name}</strong> will become visible to every shopper
            and appear in search, category, and homepage listings.
          </>
        }
        loading={toggleActive.isPending}
        onCancel={() => setPublishTarget(null)}
        onConfirm={() => publishTarget && toggleActive.mutate(publishTarget)}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this product?"
        tone="danger"
        confirmLabel="Delete permanently"
        message={
          <>
            Removes <strong>{deleteTarget?.name}</strong> from the catalog. This can't be undone and
            may break orders that reference it.
          </>
        }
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
  const [tab, setTab] = useState<"basic" | "pricing" | "inventory" | "content" | "seo">("basic");
  const [previewGrams, setPreviewGrams] = useState(value.default_qty_g || 500);

  const tabs: { id: typeof tab; label: string }[] = [
    { id: "basic", label: "Basic" },
    { id: "pricing", label: "Pricing & Weight" },
    { id: "inventory", label: "Inventory" },
    { id: "content", label: "Nutrition & Tags" },
    { id: "seo", label: "SEO" },
  ];

  const setVariants = (variants: WeightVariant[]) =>
    onChange({ ...value, weight_variants: variants });

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-3xl border border-border/60 bg-card shadow-2xl flex flex-col">
        <div className="sticky top-0 flex items-center justify-between border-b border-border/60 bg-card/95 backdrop-blur px-6 py-4">
          <div>
            <h3 className="font-serif text-2xl">{value.id ? "Edit product" : "New product"}</h3>
            <p className="text-xs text-muted-foreground">
              Changes sync live to the product page after save.
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-border/60 px-6 py-2 bg-muted/20">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition ${tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave();
          }}
          className="flex flex-1 min-h-0 flex-col"
        >
          <div className="grid flex-1 min-h-0 gap-6 overflow-y-auto p-6 lg:grid-cols-[1fr_320px]">
            <div className="space-y-4">
              {tab === "basic" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <F
                      label="Name"
                      value={value.name}
                      onChange={(v) => onChange({ ...value, name: v })}
                      required
                    />
                    <F
                      label="Slug"
                      value={value.slug}
                      onChange={(v) => onChange({ ...value, slug: v })}
                      required
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-semibold uppercase text-muted-foreground">
                        Category
                      </span>
                      <select
                        value={value.category_id ?? ""}
                        onChange={(e) =>
                          onChange({ ...value, category_id: e.target.value || null })
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                      >
                        <option value="">— None —</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <F
                      label="Tagline"
                      value={value.tagline ?? ""}
                      onChange={(v) => onChange({ ...value, tagline: v })}
                    />
                  </div>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-muted-foreground">
                      Short description
                    </span>
                    <textarea
                      value={value.short_description ?? ""}
                      onChange={(e) => onChange({ ...value, short_description: e.target.value })}
                      rows={2}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-muted-foreground">
                      Description
                    </span>
                    <textarea
                      value={value.description ?? ""}
                      onChange={(e) => onChange({ ...value, description: e.target.value })}
                      rows={4}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                    />
                  </label>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase text-muted-foreground">
                        Product image
                      </span>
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
                  <div className="flex flex-wrap gap-4 text-sm">
                    <Chk
                      checked={value.is_active}
                      onChange={(v) => onChange({ ...value, is_active: v })}
                      label="Active"
                    />
                    <Chk
                      checked={value.is_organic}
                      onChange={(v) => onChange({ ...value, is_organic: v })}
                      label="Organic"
                    />
                    <Chk
                      checked={value.is_featured}
                      onChange={(v) => onChange({ ...value, is_featured: v })}
                      label="Featured"
                    />
                    <Chk
                      checked={value.is_bestseller}
                      onChange={(v) => onChange({ ...value, is_bestseller: v })}
                      label="Bestseller"
                    />
                    <Chk
                      checked={value.is_seasonal}
                      onChange={(v) => onChange({ ...value, is_seasonal: v })}
                      label="Seasonal"
                    />
                  </div>
                </>
              )}

              {tab === "pricing" && (
                <>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-muted-foreground">
                      Pricing mode
                    </span>
                    <select
                      value={value.pricing_mode}
                      onChange={(e) =>
                        onChange({ ...value, pricing_mode: e.target.value as PricingMode })
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                    >
                      <option value="variants">Weight variants (packs)</option>
                      <option value="per_kg">Per kilogram</option>
                      <option value="per_gram">Per gram</option>
                      <option value="per_unit">Per unit / piece</option>
                    </select>
                  </label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <F
                      label="Price / kg (₹)"
                      type="number"
                      value={String(value.price_per_kg ?? "")}
                      onChange={(v) =>
                        onChange({ ...value, price_per_kg: v === "" ? null : Number(v) })
                      }
                    />
                    <F
                      label="Price / gram (₹)"
                      type="number"
                      value={String(value.price_per_gram ?? "")}
                      onChange={(v) =>
                        onChange({ ...value, price_per_gram: v === "" ? null : Number(v) })
                      }
                    />
                    <F
                      label="Price / unit (₹)"
                      type="number"
                      value={String(value.price_per_unit_each ?? "")}
                      onChange={(v) =>
                        onChange({ ...value, price_per_unit_each: v === "" ? null : Number(v) })
                      }
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <F
                      label="MRP (₹)"
                      type="number"
                      value={String(value.mrp ?? "")}
                      onChange={(v) => onChange({ ...value, mrp: v === "" ? null : Number(v) })}
                    />
                    <F
                      label="Discount price (₹)"
                      type="number"
                      value={String(value.discount_price ?? "")}
                      onChange={(v) =>
                        onChange({ ...value, discount_price: v === "" ? null : Number(v) })
                      }
                    />
                    <F
                      label="Unit label (kg / dozen / piece)"
                      value={value.unit_label ?? ""}
                      onChange={(v) => onChange({ ...value, unit_label: v })}
                    />
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-muted/20 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="font-serif text-lg">Weight range</p>
                      <Chk
                        checked={value.allow_custom_qty}
                        onChange={(v) => onChange({ ...value, allow_custom_qty: v })}
                        label="Allow custom quantity slider"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <F
                        label="Min (g)"
                        type="number"
                        value={String(value.min_qty_g)}
                        onChange={(v) => onChange({ ...value, min_qty_g: Number(v) || 0 })}
                      />
                      <F
                        label="Max (g)"
                        type="number"
                        value={String(value.max_qty_g)}
                        onChange={(v) => onChange({ ...value, max_qty_g: Number(v) || 0 })}
                      />
                      <F
                        label="Default (g)"
                        type="number"
                        value={String(value.default_qty_g)}
                        onChange={(v) => onChange({ ...value, default_qty_g: Number(v) || 0 })}
                      />
                      <F
                        label="Step (g)"
                        type="number"
                        value={String(value.step_g)}
                        onChange={(v) => onChange({ ...value, step_g: Number(v) || 1 })}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border/60 bg-muted/20 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="font-serif text-lg">Weight variants</p>
                      <button
                        type="button"
                        onClick={() =>
                          setVariants([...(value.weight_variants ?? []), { grams: 500, price: 0 }])
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted"
                      >
                        <Plus className="size-3" /> Add pack
                      </button>
                    </div>
                    {(value.weight_variants ?? []).length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No packs configured. Add one so customers can pick from your standard sizes.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {(value.weight_variants ?? []).map((v, idx) => (
                          <div
                            key={idx}
                            className="grid gap-2 sm:grid-cols-[1fr_1fr_1.2fr_auto] items-end"
                          >
                            <F
                              label="Grams"
                              type="number"
                              value={String(v.grams)}
                              onChange={(x) => {
                                const next = [...(value.weight_variants ?? [])];
                                next[idx] = { ...next[idx], grams: Number(x) || 0 };
                                setVariants(next);
                              }}
                            />
                            <F
                              label="Price (₹)"
                              type="number"
                              value={String(v.price)}
                              onChange={(x) => {
                                const next = [...(value.weight_variants ?? [])];
                                next[idx] = { ...next[idx], price: Number(x) || 0 };
                                setVariants(next);
                              }}
                            />
                            <F
                              label="Label (optional)"
                              value={v.label ?? ""}
                              onChange={(x) => {
                                const next = [...(value.weight_variants ?? [])];
                                next[idx] = { ...next[idx], label: x };
                                setVariants(next);
                              }}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setVariants(
                                  (value.weight_variants ?? []).filter((_, i) => i !== idx),
                                )
                              }
                              className="grid size-9 place-items-center rounded-full border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {tab === "inventory" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <F
                      label="Stock (units)"
                      type="number"
                      value={String(value.stock)}
                      onChange={(v) => onChange({ ...value, stock: Number(v) || 0 })}
                    />
                    <F
                      label="SKU"
                      value={value.sku ?? ""}
                      onChange={(v) => onChange({ ...value, sku: v })}
                    />
                    <F
                      label="Barcode"
                      value={value.barcode ?? ""}
                      onChange={(v) => onChange({ ...value, barcode: v })}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <F
                      label="Origin"
                      value={value.origin ?? ""}
                      onChange={(v) => onChange({ ...value, origin: v })}
                    />
                    <F
                      label="Shelf life"
                      value={value.shelf_life ?? ""}
                      onChange={(v) => onChange({ ...value, shelf_life: v })}
                    />
                    <F
                      label="Storage tips"
                      value={value.storage_tips ?? ""}
                      onChange={(v) => onChange({ ...value, storage_tips: v })}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <F
                      label="Legacy price (₹)"
                      type="number"
                      value={String(value.price_per_unit)}
                      onChange={(v) => onChange({ ...value, price_per_unit: Number(v) || 0 })}
                    />
                    <F
                      label="Legacy weight (g)"
                      type="number"
                      value={String(value.base_weight_grams)}
                      onChange={(v) => onChange({ ...value, base_weight_grams: Number(v) || 0 })}
                    />
                  </div>
                </>
              )}

              {tab === "content" && (
                <>
                  <TagList
                    label="Tags"
                    tags={value.tags ?? []}
                    onChange={(t) => onChange({ ...value, tags: t })}
                    placeholder="organic, seasonal, low-cal"
                  />
                  <TagList
                    label="Benefits"
                    tags={value.benefits ?? []}
                    onChange={(t) => onChange({ ...value, benefits: t })}
                    placeholder="High in vitamin C, boosts immunity"
                  />
                  <TagList
                    label="Cooking tips"
                    tags={value.cooking_tips_list ?? []}
                    onChange={(t) => onChange({ ...value, cooking_tips_list: t })}
                    placeholder="Best sautéed, roast at 200°C"
                  />
                  <AiNutritionButton value={value} onChange={onChange} />
                  <NutritionEditor
                    rows={value.nutrition ?? []}
                    onChange={(rows) => onChange({ ...value, nutrition: rows })}
                  />
                </>
              )}

              {tab === "seo" && (
                <>
                  <F
                    label="SEO title"
                    value={value.seo_title ?? ""}
                    onChange={(v) => onChange({ ...value, seo_title: v })}
                  />
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-muted-foreground">
                      SEO description
                    </span>
                    <textarea
                      value={value.seo_description ?? ""}
                      onChange={(e) => onChange({ ...value, seo_description: e.target.value })}
                      rows={3}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {(value.seo_description ?? "").length}/160 chars
                    </p>
                  </label>
                </>
              )}
            </div>

            {/* Live preview column */}
            <aside className="hidden lg:block">
              <div className="sticky top-0 space-y-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Live preview
                </p>
                {value.image_url && (
                  <img
                    src={value.image_url}
                    alt=""
                    className="aspect-[4/3] w-full rounded-xl object-cover"
                  />
                )}
                <p className="font-serif text-lg leading-tight">
                  {value.name || "Untitled product"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {value.tagline || value.short_description || ""}
                </p>
                <QuantitySelector
                  product={editorToPreviewProduct(value)}
                  grams={previewGrams}
                  onGramsChange={setPreviewGrams}
                  compact
                />
              </div>
            </aside>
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

          <div className="flex justify-end gap-2 border-t border-border/60 bg-card/95 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {saving && <Loader2 className="size-4 animate-spin" />} Save & sync
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Chk({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{" "}
      {label}
    </label>
  );
}

function TagList({
  label,
  tags,
  onChange,
  placeholder,
}: {
  label: string;
  tags: string[];
  onChange: (t: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    if (!tags.includes(v)) onChange([...tags, v]);
    setDraft("");
  };
  return (
    <div>
      <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      <div className="mt-1 flex flex-wrap gap-1.5 rounded-xl border border-border bg-background p-2">
        {tags.map((t, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
          >
            {t}
            <button
              type="button"
              onClick={() => onChange(tags.filter((_, j) => j !== i))}
              className="hover:text-destructive"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder={placeholder}
          className="flex-1 min-w-[140px] bg-transparent px-1 text-sm outline-none"
        />
      </div>
    </div>
  );
}

function NutritionEditor({
  rows,
  onChange,
}: {
  rows: Nutrient[];
  onChange: (r: Nutrient[]) => void;
}) {
  const update = (idx: number, patch: Partial<Nutrient>) => {
    const next = [...rows];
    next[idx] = { ...next[idx], ...patch };
    onChange(next);
  };
  return (
    <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-serif text-lg">Nutrition (per 100g)</p>
        <button
          type="button"
          onClick={() => onChange([...rows, { label: "", value: 0, unit: "g" }])}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted"
        >
          <Plus className="size-3" /> Add nutrient
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No nutrients yet.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((n, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto] items-end">
              <F label="Nutrient" value={n.label} onChange={(v) => update(i, { label: v })} />
              <F
                label="Value"
                type="number"
                value={String(n.value)}
                onChange={(v) => update(i, { value: Number(v) || 0 })}
              />
              <F label="Unit" value={n.unit} onChange={(v) => update(i, { unit: v })} />
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, j) => j !== i))}
                className="grid size-9 place-items-center rounded-full border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function editorToPreviewProduct(v: Partial<Product> & Omit<Product, "id">): CatalogProduct {
  return {
    slug: v.slug || "preview",
    name: v.name || "Preview",
    tagline: v.tagline ?? "",
    description: v.description ?? "",
    category: "preview",
    price: v.price_per_unit || 0,
    defaultWeight: v.base_weight_grams || v.default_qty_g || 500,
    weights: (v.weight_variants ?? []).map((x) => x.grams),
    unit: v.unit,
    pricingMode: v.pricing_mode,
    pricePerKg: v.price_per_kg ?? undefined,
    pricePerGram: v.price_per_gram ?? undefined,
    pricePerUnit: v.price_per_unit_each ?? undefined,
    minQtyG: v.min_qty_g,
    maxQtyG: v.max_qty_g,
    defaultQtyG: v.default_qty_g,
    stepG: v.step_g,
    weightVariants: v.weight_variants ?? [],
    allowCustomQty: v.allow_custom_qty,
    unitLabel: v.unit_label ?? undefined,
    stockUnits: v.stock,
    stockG: v.stock * (v.default_qty_g || 500),
    emoji: "🥬",
    image: v.image_url || "",
    color: "from-emerald-50 to-lime-50",
    origin: v.origin ?? "",
    shelfLife: v.shelf_life ?? "",
    storage: v.storage_tips ?? "",
    organic: v.is_organic,
    bestSeller: v.is_bestseller,
    seasonal: v.is_seasonal,
    rating: 0,
    reviews: 0,
    nutrition: v.nutrition ?? [],
    benefits: v.benefits ?? [],
    cookingTips: v.cooking_tips_list ?? [],
  };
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

/**
 * Fills the nutrition chart (plus benefits, cooking tips, storage and shelf
 * life) from the AI generator. Results land in the form so the admin can edit
 * them before saving.
 */
function AiNutritionButton({
  value,
  onChange,
}: {
  value: Partial<Product> & Omit<Product, "id">;
  onChange: (v: Partial<Product> & Omit<Product, "id">) => void;
}) {
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!value.name?.trim()) {
      toast.error("Add a product name first");
      return;
    }
    setBusy(true);
    try {
      const facts = await draftProductNutrition({
        data: {
          name: value.name,
          description: value.description ?? null,
          origin: value.origin ?? null,
        },
      });
      onChange({
        ...value,
        nutrition: facts.nutrition,
        benefits: (value.benefits ?? []).length ? value.benefits : facts.benefits,
        cooking_tips_list: (value.cooking_tips_list ?? []).length
          ? value.cooking_tips_list
          : facts.cookingTips,
        storage_tips: value.storage_tips?.trim() ? value.storage_tips : facts.storage,
        shelf_life: value.shelf_life?.trim() ? value.shelf_life : facts.shelfLife,
      });
      toast.success("Nutrition chart generated — review and save");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={run}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
      {busy ? "Generating…" : "Generate nutrition with AI"}
    </button>
  );
}
