import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ImageUpload } from "@/components/veggie/ImageUpload";
import { SmartImage } from "@/components/veggie/SmartImage";
import { resolveAssetUrl } from "@/lib/asset-url";
import { toast } from "sonner";
import { Plus, Trash2, Save, Eye, FileText, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export const Route = createFileRoute("/admin/blog")({
  component: BlogAdmin,
  head: () => ({
    meta: [{ title: "Blog CMS · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body_md: string;
  hero_image_url: string | null;
  category: string | null;
  tags: string[] | null;
  is_published: boolean;
  published_at: string | null;
  reading_time_min: number | null;
  seo_title?: string | null;
  seo_description?: string | null;
  og_image_url?: string | null;
};

function BlogAdmin() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Partial<Post> | null>(null);
  const [preview, setPreview] = useState(false);

  const { data: posts } = useQuery({
    queryKey: ["admin-blog"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Post[];
    },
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
      body_md: editing.body_md ?? "",
      hero_image_url: editing.hero_image_url ?? null,
      category: editing.category ?? null,
      tags: editing.tags ?? null,
      is_published: editing.is_published ?? false,
      published_at: editing.is_published
        ? (editing.published_at ?? new Date().toISOString())
        : null,
      reading_time_min:
        editing.reading_time_min ??
        Math.max(1, Math.round((editing.body_md ?? "").split(/\s+/).length / 200)),
      seo_title: editing.seo_title ?? null,
      seo_description: editing.seo_description ?? null,
      og_image_url: editing.og_image_url ?? null,
    };
    const { error } = editing.id
      ? await supabase.from("blog_posts").update(payload).eq("id", editing.id)
      : await supabase.from("blog_posts").insert(payload);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(editing.id ? "Post updated" : "Post created");
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["admin-blog"] });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this post?")) return;
    const { error } = await supabase.from("blog_posts").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Deleted");
    qc.invalidateQueries({ queryKey: ["admin-blog"] });
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl md:text-4xl">Blog</h1>
          <p className="mt-1 text-sm text-muted-foreground">Draft, publish, and manage articles.</p>
        </div>
        <button
          onClick={() => setEditing({ is_published: false, tags: [] })}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-4" /> New post
        </button>
      </div>

      <div className="grid gap-3">
        {(posts ?? []).length === 0 && (
          <div className="rounded-3xl border border-dashed border-border/60 bg-card p-10 text-center">
            <FileText className="mx-auto mb-2 size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No posts yet — click "New post" to write your first article.
            </p>
          </div>
        )}
        {(posts ?? []).map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4"
          >
            {p.hero_image_url ? (
              <SmartImage
                src={resolveAssetUrl(p.hero_image_url)}
                alt={p.title}
                className="size-16 flex-none rounded-lg object-cover"
                loading="lazy"
              />
            ) : (
              <div className="grid size-16 flex-none place-items-center rounded-lg bg-muted">
                <FileText className="size-5 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate font-semibold">{p.title}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${p.is_published ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {p.is_published ? "Published" : "Draft"}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                /blog/{p.slug} · {p.category ?? "Uncategorized"} · {p.reading_time_min ?? 1} min
              </p>
            </div>
            <button
              onClick={() => setEditing(p)}
              className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              Edit
            </button>
            <button
              onClick={() => remove(p.id)}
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
              <h2 className="font-serif text-2xl">{editing.id ? "Edit post" : "New post"}</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPreview(!preview)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  <Eye className="size-3.5" /> {preview ? "Edit" : "Preview"}
                </button>
                <button
                  onClick={() => setEditing(null)}
                  className="grid size-9 place-items-center rounded-full hover:bg-muted"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {preview ? (
              <div>
                <div className="mb-4 rounded-2xl border border-border/60 bg-muted/30 p-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Search / Social preview
                  </p>
                  <p className="truncate text-xs text-emerald-700 dark:text-emerald-400">
                    veggiedoor.com › blog › {editing.slug || "…"}
                  </p>
                  <p className="mt-1 text-lg font-semibold text-blue-700 dark:text-blue-400">
                    {editing.seo_title || editing.title || "Untitled"}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground line-clamp-2">
                    {editing.seo_description || editing.excerpt || "—"}
                  </p>
                  {(editing.og_image_url || editing.hero_image_url) && (
                    <SmartImage
                      src={resolveAssetUrl(editing.og_image_url || editing.hero_image_url)}
                      alt=""
                      className="mt-3 aspect-[1.91/1] w-full max-w-md rounded-xl object-cover"
                    />
                  )}
                  <div className="mt-3 flex flex-wrap gap-2 text-[10px]">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold uppercase ${editing.is_published ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-600"}`}
                    >
                      {editing.is_published ? "Ready to publish" : "Draft"}
                    </span>
                    {editing.category && (
                      <span className="rounded-full bg-muted px-2 py-0.5 font-semibold text-muted-foreground">
                        {editing.category}
                      </span>
                    )}
                    {(editing.tags ?? []).map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
                <article className="prose prose-sm max-w-none dark:prose-invert md:prose-base">
                  {editing.hero_image_url && (
                    <SmartImage
                      src={resolveAssetUrl(editing.hero_image_url)}
                      alt=""
                      className="mb-6 aspect-[16/9] w-full rounded-2xl object-cover"
                    />
                  )}
                  <h1 className="!font-serif">{editing.title || "Untitled"}</h1>
                  {editing.excerpt && (
                    <p className="lead text-lg text-muted-foreground">{editing.excerpt}</p>
                  )}
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{editing.body_md ?? ""}</ReactMarkdown>
                </article>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <ImageUpload
                    value={editing.hero_image_url}
                    onChange={(u) => setEditing({ ...editing, hero_image_url: u })}
                    folder="blog"
                    label="Featured image"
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
                <Field label="Category">
                  <input
                    value={editing.category ?? ""}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    className={input}
                    placeholder="e.g. Tips"
                  />
                </Field>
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
                <div className="md:col-span-2">
                  <Field label="Body (Markdown supported)">
                    <div className="mb-1 flex flex-wrap gap-1 rounded-t-xl border border-b-0 border-border bg-muted/30 p-1.5 text-xs">
                      {[
                        ["**Bold**", "**text**"],
                        ["*Italic*", "*text*"],
                        ["# H1", "\n# Heading\n"],
                        ["## H2", "\n## Heading\n"],
                        ["Link", "[text](url)"],
                        ["List", "\n- item\n- item\n"],
                        ["Quote", "\n> quote\n"],
                        ["Code", "`code`"],
                      ].map(([label, snip]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() =>
                            setEditing({ ...editing, body_md: (editing.body_md ?? "") + snip })
                          }
                          className="rounded px-2 py-1 font-mono hover:bg-muted"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={14}
                      value={editing.body_md ?? ""}
                      onChange={(e) => setEditing({ ...editing, body_md: e.target.value })}
                      className="w-full rounded-b-xl border border-border bg-background px-3 py-2 font-mono text-sm outline-none focus:border-primary"
                    />
                  </Field>
                </div>

                <details className="md:col-span-2 rounded-xl border border-border p-4">
                  <summary className="cursor-pointer text-sm font-semibold">SEO metadata</summary>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <Field label="SEO title">
                      <input
                        value={editing.seo_title ?? ""}
                        onChange={(e) => setEditing({ ...editing, seo_title: e.target.value })}
                        className={input}
                        placeholder="Defaults to title"
                      />
                    </Field>
                    <Field label="SEO description">
                      <input
                        value={editing.seo_description ?? ""}
                        onChange={(e) =>
                          setEditing({ ...editing, seo_description: e.target.value })
                        }
                        className={input}
                        placeholder="Defaults to excerpt"
                      />
                    </Field>
                    <div className="md:col-span-2">
                      <ImageUpload
                        value={editing.og_image_url ?? null}
                        onChange={(u) => setEditing({ ...editing, og_image_url: u })}
                        folder="blog-og"
                        label="Social share image (og:image)"
                      />
                    </div>
                  </div>
                </details>

                <label className="flex items-center gap-2 text-sm md:col-span-2">
                  <input
                    type="checkbox"
                    checked={editing.is_published ?? false}
                    onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
                  />
                  Publish this post
                </label>
              </div>
            )}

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
