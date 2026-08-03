import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Pencil, Trash2, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ImageUpload } from "@/components/veggie/ImageUpload";
import { SmartImage } from "@/components/veggie/SmartImage";
import { resolveAssetUrl } from "@/lib/asset-url";

export const Route = createFileRoute("/admin/categories")({
  component: AdminCategories,
});

type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  hero_image_url: string | null;
  sort_order: number;
  is_active: boolean;
};

const EMPTY: Omit<Category, "id"> = {
  slug: "",
  name: "",
  description: "",
  hero_image_url: "",
  sort_order: 0,
  is_active: true,
};

function AdminCategories() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<(Partial<Category> & Omit<Category, "id">) | null>(null);

  const q = useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return data as Category[];
    },
  });

  const save = useMutation({
    mutationFn: async (c: Partial<Category> & Omit<Category, "id">) => {
      if (c.id) {
        const { id, ...rest } = c;
        const { error } = await supabase.from("categories").update(rest).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("categories").insert(c);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-categories"] });
      setEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-categories"] });
      toast.success("Deleted");
    },
  });

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-serif text-2xl">Categories ({q.data?.length ?? 0})</h2>
        <button
          onClick={() => setEditing({ ...EMPTY })}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" /> New category
        </button>
      </div>
      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {q.data?.map((c) => (
            <article
              key={c.id}
              className="rounded-3xl border border-border/60 bg-card p-5 card-lift"
            >
              {c.hero_image_url && (
                <SmartImage
                  src={resolveAssetUrl(c.hero_image_url)}
                  alt={c.name}
                  className="mb-3 h-32 w-full rounded-xl object-cover"
                  loading="lazy"
                />
              )}
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl">{c.name}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${c.is_active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {c.is_active ? "Active" : "Hidden"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                /{c.slug} · order {c.sort_order}
              </p>
              {c.description && (
                <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{c.description}</p>
              )}
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() =>
                    setEditing({
                      ...c,
                      description: c.description ?? "",
                      hero_image_url: c.hero_image_url ?? "",
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  <Pencil className="size-3" /> Edit
                </button>
                <button
                  onClick={() => confirm(`Delete ${c.name}?`) && del.mutate(c.id)}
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
              <h3 className="font-serif text-2xl">
                {editing.id ? "Edit category" : "New category"}
              </h3>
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
              <div className="grid gap-3 sm:grid-cols-2">
                <F
                  label="Name"
                  value={editing.name}
                  onChange={(v) => setEditing({ ...editing, name: v })}
                  required
                />
                <F
                  label="Slug"
                  value={editing.slug}
                  onChange={(v) => setEditing({ ...editing, slug: v })}
                  required
                />
              </div>
              <label className="block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">
                  Description
                </span>
                <textarea
                  value={editing.description ?? ""}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  rows={3}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
              <ImageUpload
                value={editing.hero_image_url ?? null}
                onChange={(url) => setEditing({ ...editing, hero_image_url: url ?? "" })}
                folder="categories"
                bucket="cms-media"
                label="Hero image"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <F
                  label="Sort order"
                  type="number"
                  value={String(editing.sort_order)}
                  onChange={(v) => setEditing({ ...editing, sort_order: Number(v) || 0 })}
                />
                <label className="flex items-center gap-2 pt-6 text-sm">
                  <input
                    type="checkbox"
                    checked={editing.is_active}
                    onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                  />{" "}
                  Active
                </label>
              </div>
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
