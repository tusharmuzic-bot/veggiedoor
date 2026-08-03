import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ImageUpload } from "@/components/veggie/ImageUpload";
import { SmartImage } from "@/components/veggie/SmartImage";
import { resolveAssetUrl } from "@/lib/asset-url";
import { toast } from "sonner";
import { Plus, Trash2, Save, ChefHat, X, GripVertical } from "lucide-react";

export const Route = createFileRoute("/admin/recipes")({
  component: RecipesAdmin,
  head: () => ({
    meta: [{ title: "Recipes CMS · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

type Ingredient = { name: string; quantity: string };
type Step = { instruction: string };
type Nutrition = {
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  fiber_g?: number;
};
type Recipe = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  hero_image_url: string | null;
  difficulty: string | null;
  prep_time_min: number | null;
  cook_time_min: number | null;
  servings: number | null;
  ingredients: Ingredient[];
  steps: Step[];
  tags: string[] | null;
  nutrition?: Nutrition | null;
  related_product_ids?: string[] | null;
  is_featured?: boolean;
  is_published: boolean;
  seo_title?: string | null;
  seo_description?: string | null;
  og_image_url?: string | null;
};

function RecipesAdmin() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Partial<Recipe> | null>(null);

  const { data: recipes } = useQuery({
    queryKey: ["admin-recipes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recipes")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Recipe[];
    },
  });

  const { data: products } = useQuery({
    queryKey: ["admin-products-lite"],
    queryFn: async () =>
      (await supabase.from("products").select("id, name").order("name")).data ?? [],
  });

  const save = async () => {
    if (!editing?.title || !editing?.slug) {
      toast.error("Title & slug required");
      return;
    }
    const payload = {
      slug: editing.slug,
      title: editing.title,
      excerpt: editing.excerpt ?? null,
      hero_image_url: editing.hero_image_url ?? null,
      difficulty: editing.difficulty ?? "easy",
      prep_time_min: editing.prep_time_min ?? null,
      cook_time_min: editing.cook_time_min ?? null,
      servings: editing.servings ?? 2,
      ingredients: (editing.ingredients ?? []) as never,
      steps: (editing.steps ?? []) as never,
      tags: editing.tags ?? null,
      nutrition: (editing.nutrition ?? null) as never,
      related_product_ids: editing.related_product_ids ?? null,
      is_featured: editing.is_featured ?? false,
      is_published: editing.is_published ?? false,
      published_at: editing.is_published ? new Date().toISOString() : null,
      seo_title: editing.seo_title ?? null,
      seo_description: editing.seo_description ?? null,
      og_image_url: editing.og_image_url ?? null,
    };
    const { error } = editing.id
      ? await supabase.from("recipes").update(payload).eq("id", editing.id)
      : await supabase.from("recipes").insert(payload);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(editing.id ? "Recipe updated" : "Recipe created");
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["admin-recipes"] });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this recipe?")) return;
    const { error } = await supabase.from("recipes").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["admin-recipes"] });
  };

  const setIng = (i: number, patch: Partial<Ingredient>) => {
    const arr = [...(editing?.ingredients ?? [])];
    arr[i] = { ...arr[i], ...patch };
    setEditing({ ...editing!, ingredients: arr });
  };
  const setStep = (i: number, v: string) => {
    const arr = [...(editing?.steps ?? [])];
    arr[i] = { instruction: v };
    setEditing({ ...editing!, steps: arr });
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl md:text-4xl">Recipes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cook times, ingredients, steps, nutrition, and related vegetables.
          </p>
        </div>
        <button
          onClick={() =>
            setEditing({ ingredients: [], steps: [], difficulty: "easy", is_published: false })
          }
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-4" /> New recipe
        </button>
      </div>

      <div className="grid gap-3">
        {(recipes ?? []).length === 0 && (
          <div className="rounded-3xl border border-dashed border-border/60 bg-card p-10 text-center">
            <ChefHat className="mx-auto mb-2 size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No recipes yet.</p>
          </div>
        )}
        {(recipes ?? []).map((r) => (
          <div
            key={r.id}
            className="flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4"
          >
            {r.hero_image_url ? (
              <SmartImage
                src={resolveAssetUrl(r.hero_image_url)}
                alt={r.title}
                className="size-16 flex-none rounded-lg object-cover"
                loading="lazy"
              />
            ) : (
              <div className="grid size-16 flex-none place-items-center rounded-lg bg-muted">
                <ChefHat className="size-5 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate font-semibold">{r.title}</p>
                {r.is_featured && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-600">
                    Featured
                  </span>
                )}
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${r.is_published ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {r.is_published ? "Published" : "Draft"}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                /recipes/{r.slug} · {(r.prep_time_min ?? 0) + (r.cook_time_min ?? 0)} min ·{" "}
                {r.difficulty}
              </p>
            </div>
            <button
              onClick={() => setEditing(r)}
              className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              Edit
            </button>
            <button
              onClick={() => remove(r.id)}
              className="grid size-8 place-items-center rounded-full text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4">
          <div className="my-8 w-full max-w-4xl rounded-3xl border border-border bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-2xl">{editing.id ? "Edit recipe" : "New recipe"}</h2>
              <button
                onClick={() => setEditing(null)}
                className="grid size-9 place-items-center rounded-full hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <ImageUpload
                  value={editing.hero_image_url ?? null}
                  onChange={(u) => setEditing({ ...editing, hero_image_url: u })}
                  folder="recipes"
                  label="Recipe photo"
                />
              </div>
              <Field label="Title">
                <input
                  value={editing.title ?? ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      title: e.target.value,
                      slug: editing.slug || slugify(e.target.value),
                    })
                  }
                  className={input}
                />
              </Field>
              <Field label="Slug">
                <input
                  value={editing.slug ?? ""}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  className={input}
                />
              </Field>
              <div className="md:col-span-2">
                <Field label="Excerpt">
                  <textarea
                    rows={2}
                    value={editing.excerpt ?? ""}
                    onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })}
                    className={input}
                  />
                </Field>
              </div>

              <Field label="Prep time (min)">
                <input
                  type="number"
                  value={editing.prep_time_min ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, prep_time_min: Number(e.target.value) })
                  }
                  className={input}
                />
              </Field>
              <Field label="Cook time (min)">
                <input
                  type="number"
                  value={editing.cook_time_min ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, cook_time_min: Number(e.target.value) })
                  }
                  className={input}
                />
              </Field>
              <Field label="Servings">
                <input
                  type="number"
                  value={editing.servings ?? 2}
                  onChange={(e) => setEditing({ ...editing, servings: Number(e.target.value) })}
                  className={input}
                />
              </Field>
              <Field label="Difficulty">
                <select
                  value={editing.difficulty ?? "easy"}
                  onChange={(e) => setEditing({ ...editing, difficulty: e.target.value })}
                  className={input}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </Field>
              <div className="md:col-span-2">
                <Field label="Tags (comma separated)">
                  <input
                    value={(editing.tags ?? []).join(", ")}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        tags: e.target.value
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean),
                      })
                    }
                    className={input}
                  />
                </Field>
              </div>

              {/* Ingredients */}
              <div className="md:col-span-2">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">
                    Ingredients
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        ingredients: [...(editing.ingredients ?? []), { name: "", quantity: "" }],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
                  >
                    <Plus className="size-3" /> Add
                  </button>
                </div>
                <div className="space-y-2">
                  {(editing.ingredients ?? []).map((ing, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <GripVertical className="size-4 text-muted-foreground" />
                      <input
                        placeholder="Ingredient"
                        value={ing.name}
                        onChange={(e) => setIng(i, { name: e.target.value })}
                        className={`${input} flex-1`}
                      />
                      <input
                        placeholder="Quantity"
                        value={ing.quantity}
                        onChange={(e) => setIng(i, { quantity: e.target.value })}
                        className={`${input} w-40`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            ingredients: (editing.ingredients ?? []).filter((_, j) => j !== i),
                          })
                        }
                        className="grid size-8 place-items-center rounded-full text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Steps */}
              <div className="md:col-span-2">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">
                    Steps
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        steps: [...(editing.steps ?? []), { instruction: "" }],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
                  >
                    <Plus className="size-3" /> Add step
                  </button>
                </div>
                <div className="space-y-2">
                  {(editing.steps ?? []).map((st, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="mt-2 grid size-6 flex-none place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        {i + 1}
                      </span>
                      <textarea
                        rows={2}
                        value={st.instruction}
                        onChange={(e) => setStep(i, e.target.value)}
                        className={`${input} flex-1`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            steps: (editing.steps ?? []).filter((_, j) => j !== i),
                          })
                        }
                        className="mt-2 grid size-8 place-items-center rounded-full text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Nutrition */}
              <div className="md:col-span-2 rounded-xl border border-border p-4">
                <span className="mb-2 block text-xs font-semibold uppercase text-muted-foreground">
                  Nutrition (per serving)
                </span>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
                  {(["calories", "protein_g", "carbs_g", "fat_g", "fiber_g"] as const).map((k) => (
                    <Field key={k} label={k.replace("_g", " g").replace("_", " ")}>
                      <input
                        type="number"
                        value={editing.nutrition?.[k] ?? 0}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            nutrition: {
                              ...(editing.nutrition ?? {}),
                              [k]: Number(e.target.value),
                            },
                          })
                        }
                        className={input}
                      />
                    </Field>
                  ))}
                </div>
              </div>

              {/* Related products */}
              <div className="md:col-span-2">
                <span className="mb-2 block text-xs font-semibold uppercase text-muted-foreground">
                  Related vegetables
                </span>
                <div className="flex flex-wrap gap-2 rounded-xl border border-border p-3">
                  {(products ?? []).map((p) => {
                    const on = (editing.related_product_ids ?? []).includes(p.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() =>
                          setEditing({
                            ...editing,
                            related_product_ids: on
                              ? (editing.related_product_ids ?? []).filter((i) => i !== p.id)
                              : [...(editing.related_product_ids ?? []), p.id],
                          })
                        }
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${on ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted"}`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                  {(products ?? []).length === 0 && (
                    <p className="text-xs text-muted-foreground">No products yet.</p>
                  )}
                </div>
              </div>

              <details className="md:col-span-2 rounded-xl border border-border p-4">
                <summary className="cursor-pointer text-sm font-semibold">SEO metadata</summary>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <Field label="SEO title">
                    <input
                      value={editing.seo_title ?? ""}
                      onChange={(e) => setEditing({ ...editing, seo_title: e.target.value })}
                      className={input}
                    />
                  </Field>
                  <Field label="SEO description">
                    <input
                      value={editing.seo_description ?? ""}
                      onChange={(e) => setEditing({ ...editing, seo_description: e.target.value })}
                      className={input}
                    />
                  </Field>
                  <div className="md:col-span-2">
                    <ImageUpload
                      value={editing.og_image_url ?? null}
                      onChange={(u) => setEditing({ ...editing, og_image_url: u })}
                      folder="recipes-og"
                      label="Social share image"
                    />
                  </div>
                </div>
              </details>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.is_featured ?? false}
                  onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
                />{" "}
                Featured recipe
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.is_published ?? false}
                  onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
                />{" "}
                Publish
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setEditing(null)}
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={save}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                <Save className="size-4" /> Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const input =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}
function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
