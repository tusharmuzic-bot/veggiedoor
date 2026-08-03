import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Video as VideoIcon,
  Eye,
  EyeOff,
  Star,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { logAdminAction } from "@/lib/admin-audit";
import { parseYouTubeId, youtubeThumbnail, type DbVideo } from "@/lib/videos.functions";

export const Route = createFileRoute("/admin/videos")({
  component: AdminVideos,
  head: () => ({
    meta: [{ title: "Videos CMS · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

type EditForm = Partial<DbVideo> & { tagsInput?: string };

function blank(): EditForm {
  return {
    id: undefined,
    slug: "",
    title: "",
    description: "",
    category: "",
    tags: [],
    tagsInput: "",
    provider: "youtube",
    video_id: "",
    video_url: "",
    thumbnail_url: "",
    duration_seconds: null,
    display_order: 0,
    is_featured: false,
    is_published: false,
    seo_title: "",
    seo_description: "",
    og_image_url: "",
    upload_date: null,
  };
}

function AdminVideos() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<EditForm | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");

  const videos = useQuery({
    queryKey: ["admin-videos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("videos" as never)
        .select("*")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as DbVideo[];
    },
  });

  const categories = useMemo(() => {
    const s = new Set<string>();
    for (const v of videos.data ?? []) if (v.category) s.add(v.category);
    return Array.from(s).sort();
  }, [videos.data]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const v of videos.data ?? []) for (const t of v.tags ?? []) s.add(t);
    return Array.from(s).sort();
  }, [videos.data]);

  const filtered = useMemo(() => {
    return (videos.data ?? []).filter((v) => {
      const c = filter === "all" || v.category === filter;
      const t = tagFilter === "all" || (v.tags ?? []).includes(tagFilter);
      return c && t;
    });
  }, [videos.data, filter, tagFilter]);

  const save = useMutation({
    mutationFn: async (form: EditForm) => {
      const id = parseYouTubeId(form.video_id || form.video_url || "");
      if (!id) throw new Error("Enter a valid YouTube URL or 11-character video ID.");
      const tags = (form.tagsInput ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        slug: (form.slug || "").trim(),
        title: (form.title || "").trim(),
        description: form.description || null,
        category: form.category || null,
        tags: tags.length ? tags : (form.tags ?? []),
        provider: "youtube",
        video_id: id,
        video_url: `https://www.youtube.com/watch?v=${id}`,
        thumbnail_url:
          form.thumbnail_url && form.thumbnail_url.length > 0
            ? form.thumbnail_url
            : youtubeThumbnail(id),
        duration_seconds: form.duration_seconds ?? null,
        display_order: form.display_order ?? 0,
        is_featured: !!form.is_featured,
        is_published: !!form.is_published,
        published_at: form.is_published ? (form.published_at ?? new Date().toISOString()) : null,
        seo_title: form.seo_title || null,
        seo_description: form.seo_description || null,
        og_image_url: form.og_image_url || null,
        upload_date: form.upload_date || null,
      };
      if (!payload.slug) throw new Error("Slug is required.");
      if (!payload.title) throw new Error("Title is required.");

      if (form.id) {
        const { error } = await supabase
          .from("videos" as never)
          .update(payload as never)
          .eq("id", form.id);
        if (error) throw error;
        await logAdminAction("video.update", "videos", form.id, { slug: payload.slug });
      } else {
        const { data, error } = await supabase
          .from("videos" as never)
          .insert(payload as never)
          .select("id")
          .single();
        if (error) throw error;
        await logAdminAction("video.create", "videos", (data as { id: string })?.id ?? "", {
          slug: payload.slug,
        });
      }
    },
    onSuccess: () => {
      toast.success("Video saved");
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["admin-videos"] });
      qc.invalidateQueries({ queryKey: ["public-videos"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to save"),
  });

  const togglePublish = useMutation({
    mutationFn: async (v: DbVideo) => {
      const next = !v.is_published;
      const { error } = await supabase
        .from("videos" as never)
        .update({
          is_published: next,
          published_at: next ? (v.published_at ?? new Date().toISOString()) : null,
        } as never)
        .eq("id", v.id);
      if (error) throw error;
      await logAdminAction(next ? "video.publish" : "video.unpublish", "videos", v.id, {});
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-videos"] });
      qc.invalidateQueries({ queryKey: ["public-videos"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const toggleFeatured = useMutation({
    mutationFn: async (v: DbVideo) => {
      const { error } = await supabase
        .from("videos" as never)
        .update({ is_featured: !v.is_featured } as never)
        .eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-videos"] }),
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const remove = useMutation({
    mutationFn: async (v: DbVideo) => {
      const { error } = await supabase
        .from("videos" as never)
        .delete()
        .eq("id", v.id);
      if (error) throw error;
      await logAdminAction("video.delete", "videos", v.id, { slug: v.slug });
    },
    onSuccess: () => {
      toast.success("Video deleted");
      qc.invalidateQueries({ queryKey: ["admin-videos"] });
      qc.invalidateQueries({ queryKey: ["public-videos"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div>
          <h1 className="font-serif text-3xl">Videos</h1>
          <p className="text-sm text-muted-foreground">
            Curate the /videos gallery — supports YouTube embeds.
          </p>
        </div>
        <button
          onClick={() => setEditing(blank())}
          className="ml-auto inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="size-4" /> New video
        </button>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold uppercase tracking-wider text-muted-foreground">
          Category
        </span>
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
          All
        </FilterChip>
        {categories.map((c) => (
          <FilterChip key={c} active={filter === c} onClick={() => setFilter(c)}>
            {c}
          </FilterChip>
        ))}
        <span className="ml-4 font-semibold uppercase tracking-wider text-muted-foreground">
          Tag
        </span>
        <FilterChip active={tagFilter === "all"} onClick={() => setTagFilter("all")}>
          All
        </FilterChip>
        {allTags.map((t) => (
          <FilterChip key={t} active={tagFilter === t} onClick={() => setTagFilter(t)}>
            #{t}
          </FilterChip>
        ))}
      </div>

      {videos.isLoading ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 bg-card/40 p-10 text-center">
          <VideoIcon className="mx-auto mb-2 size-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No videos yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((v) => (
            <div
              key={v.id}
              className="flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4"
            >
              <img
                src={v.thumbnail_url || youtubeThumbnail(v.video_id)}
                alt=""
                className="h-16 w-28 flex-none rounded-lg object-cover"
                loading="lazy"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-semibold">{v.title}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${v.is_published ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
                  >
                    {v.is_published ? "Published" : "Draft"}
                  </span>
                  {v.is_featured && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-600">
                      Featured
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  /videos/{v.slug} · {v.category ?? "Uncategorized"} · order {v.display_order}
                </p>
                {(v.tags ?? []).length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {v.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={() => toggleFeatured.mutate(v)}
                title={v.is_featured ? "Unmark featured" : "Mark featured"}
                className="grid size-9 place-items-center rounded-full hover:bg-muted"
              >
                <Star
                  className={`size-4 ${v.is_featured ? "fill-amber-500 text-amber-500" : "text-muted-foreground"}`}
                />
              </button>
              <button
                onClick={() => togglePublish.mutate(v)}
                title={v.is_published ? "Unpublish" : "Publish"}
                className="grid size-9 place-items-center rounded-full hover:bg-muted"
              >
                {v.is_published ? (
                  <Eye className="size-4 text-primary" />
                ) : (
                  <EyeOff className="size-4 text-muted-foreground" />
                )}
              </button>
              <button
                onClick={() => setEditing({ ...v, tagsInput: (v.tags ?? []).join(", ") })}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                <Pencil className="mr-1 inline size-3" /> Edit
              </button>
              <button
                onClick={() => {
                  if (confirm(`Delete "${v.title}"?`)) remove.mutate(v);
                }}
                className="grid size-9 place-items-center rounded-full text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4">
          <div className="my-8 w-full max-w-3xl rounded-3xl border border-border bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-2xl">{editing.id ? "Edit video" : "New video"}</h2>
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
              className="grid gap-4 md:grid-cols-2"
            >
              <Field label="Title *" className="md:col-span-2">
                <input
                  required
                  value={editing.title ?? ""}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Slug *">
                <input
                  required
                  value={editing.slug ?? ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      slug: e.target.value
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9-]+/g, "-"),
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Category">
                <input
                  list="video-categories"
                  value={editing.category ?? ""}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  placeholder="e.g. Farming, Harvesting, Packing, Delivery"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
                <datalist id="video-categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
              <Field label="YouTube URL or video ID *" className="md:col-span-2">
                <input
                  required
                  value={editing.video_id ?? ""}
                  onChange={(e) => setEditing({ ...editing, video_id: e.target.value })}
                  placeholder="https://youtu.be/… or 11-char video ID"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono"
                />
              </Field>
              <Field label="Tags (comma separated)" className="md:col-span-2">
                <input
                  value={editing.tagsInput ?? ""}
                  onChange={(e) => setEditing({ ...editing, tagsInput: e.target.value })}
                  placeholder="organic, harvest, morning"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Description" className="md:col-span-2">
                <textarea
                  rows={3}
                  value={editing.description ?? ""}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Custom thumbnail URL">
                <input
                  value={editing.thumbnail_url ?? ""}
                  onChange={(e) => setEditing({ ...editing, thumbnail_url: e.target.value })}
                  placeholder="Defaults to YouTube thumbnail"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Display order">
                <input
                  type="number"
                  value={editing.display_order ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, display_order: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Duration (seconds)">
                <input
                  type="number"
                  value={editing.duration_seconds ?? ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      duration_seconds: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Upload date">
                <input
                  type="date"
                  value={editing.upload_date ?? ""}
                  onChange={(e) => setEditing({ ...editing, upload_date: e.target.value || null })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>

              <div className="md:col-span-2 mt-2 rounded-2xl border border-border/60 bg-muted/30 p-4">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  SEO & Social
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="SEO title">
                    <input
                      value={editing.seo_title ?? ""}
                      onChange={(e) => setEditing({ ...editing, seo_title: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    />
                  </Field>
                  <Field label="Open Graph image URL">
                    <input
                      value={editing.og_image_url ?? ""}
                      onChange={(e) => setEditing({ ...editing, og_image_url: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    />
                  </Field>
                  <Field label="SEO description" className="md:col-span-2">
                    <textarea
                      rows={2}
                      value={editing.seo_description ?? ""}
                      onChange={(e) => setEditing({ ...editing, seo_description: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    />
                  </Field>
                </div>
              </div>

              <div className="md:col-span-2 flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!!editing.is_published}
                    onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
                  />
                  Publish
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!!editing.is_featured}
                    onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
                  />
                  Featured
                </label>
                <button
                  type="submit"
                  disabled={save.isPending}
                  className="ml-auto inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {save.isPending && <Loader2 className="size-4 animate-spin" />}
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block text-xs ${className ?? ""}`}>
      <span className="mb-1 block font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
        active
          ? "bg-primary text-primary-foreground"
          : "bg-muted text-muted-foreground hover:bg-muted/80"
      }`}
    >
      {children}
    </button>
  );
}
