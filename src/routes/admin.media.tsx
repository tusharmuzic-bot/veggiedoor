import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Upload,
  Search,
  Trash2,
  Copy,
  Tag,
  Folder,
  Loader2,
  Pencil,
  Check,
  X,
  Image as ImageIcon,
  RefreshCw,
  CheckSquare,
  Square,
} from "lucide-react";
import { SmartImage } from "@/components/veggie/SmartImage";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ImageEditor } from "@/components/admin/ImageEditor";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { logAdminAction } from "@/lib/admin-audit";
import type { VariantsMeta } from "@/lib/image-variants";
import { enqueueMediaJob } from "@/lib/media-jobs";
import { useAdminRoles } from "@/hooks/use-admin-roles";
import { canPerform } from "@/lib/admin-permissions";
import { resignBatch, resolveSignedUrl } from "@/lib/storage-url";
import { playSfx } from "@/lib/sfx";

export const Route = createFileRoute("/admin/media")({
  component: MediaLibrary,
  head: () => ({
    meta: [{ title: "Media library · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

type MediaRow = {
  id: string;
  file_name: string;
  path: string;
  mime_type: string | null;
  size_bytes: number | null;
  folder: string | null;
  alt_text: string | null;
  tags: string[] | null;
  width: number | null;
  height: number | null;
  created_at: string;
  variants?: VariantsMeta | null;
  preset?: string | null;
};

const BUCKET = "cms-media";

function parseVariants(value: unknown): VariantsMeta | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.preset !== "string" ||
    typeof candidate.sizes !== "string" ||
    !Array.isArray(candidate.srcset)
  ) {
    return null;
  }

  const srcset: VariantsMeta["srcset"] = [];
  for (const item of candidate.srcset) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return null;
    const variant = item as Record<string, unknown>;
    if (
      typeof variant.w !== "number" ||
      typeof variant.h !== "number" ||
      typeof variant.url !== "string"
    ) {
      return null;
    }
    srcset.push({ w: variant.w, h: variant.h, url: variant.url });
  }

  return { preset: candidate.preset, sizes: candidate.sizes, srcset };
}

function publicUrl(path: string): string {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/** The bucket is private: previews work through SmartImage's signed-URL
 *  fallback, and copy/display resolve a signed URL on demand. */
function SignedUrlText({ path }: { path: string }) {
  const [url, setUrl] = useState<string>(path);
  useMemo(() => {
    let alive = true;
    resolveSignedUrl(BUCKET, path)
      .then((u) => {
        if (alive) setUrl(u);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [path]);
  return <span className="font-mono break-all">{url}</span>;
}

function bytes(n: number | null): string {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function MediaLibrary() {
  const qc = useQueryClient();
  const { roles } = useAdminRoles();
  const allowDelete = canPerform(roles, "media.delete");
  const allowReplace = canPerform(roles, "media.replace");
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState<string>("all");
  const [tag, setTag] = useState<string>("all");
  const [selected, setSelected] = useState<MediaRow | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadFolder, setUploadFolder] = useState("public");
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [resigning, setResigning] = useState(false);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["admin-media"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("media_files")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row) => ({
        ...row,
        variants: parseVariants(row.variants),
      }));
    },
  });

  const folders = useMemo(() => {
    const s = new Set<string>();
    rows.forEach((r) => r.folder && s.add(r.folder));
    return Array.from(s).sort();
  }, [rows]);
  const tags = useMemo(() => {
    const s = new Set<string>();
    rows.forEach((r) => (r.tags ?? []).forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (folder !== "all" && (r.folder ?? "") !== folder) return false;
      if (tag !== "all" && !(r.tags ?? []).includes(tag)) return false;
      if (
        query &&
        !`${r.file_name} ${r.alt_text ?? ""} ${(r.tags ?? []).join(" ")}`
          .toLowerCase()
          .includes(query)
      )
        return false;
      return true;
    });
  }, [rows, q, folder, tag]);

  const togglePick = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const pickAllVisible = () => setPicked(new Set(filtered.map((r) => r.id)));
  const clearPicks = () => setPicked(new Set());

  const resignSelected = async () => {
    const targets = rows.filter((r) => picked.has(r.id));
    if (targets.length === 0) return toast.error("Select assets first");
    setResigning(true);
    playSfx("click");
    try {
      const results = await resignBatch(targets.map((r) => ({ bucket: BUCKET, path: r.path })));
      const ok = results.filter((r) => r.ok).length;
      const fail = results.length - ok;
      qc.invalidateQueries({ queryKey: ["admin-media"] });
      if (fail === 0) {
        toast.success(`Re-signed ${ok} asset${ok === 1 ? "" : "s"}`);
        playSfx("success");
      } else {
        toast.warning(`Re-signed ${ok}, ${fail} failed`);
        playSfx("error");
      }
    } finally {
      setResigning(false);
    }
  };

  const upload = async (files: FileList) => {
    setUploading(true);
    try {
      const user = (await supabase.auth.getUser()).data.user;
      const list = Array.from(files);
      for (const file of list) {
        enqueueMediaJob(`Uploading ${file.name}`, async (onProgress) => {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const path = `${uploadFolder}/${Date.now()}-${safeName}`;
          onProgress(0.1);
          const { error: upErr } = await supabase.storage
            .from(BUCKET)
            .upload(path, file, { upsert: false, contentType: file.type });
          if (upErr) throw upErr;
          onProgress(0.7);
          const { error: dbErr } = await supabase.from("media_files").insert({
            file_name: file.name,
            path,
            mime_type: file.type,
            size_bytes: file.size,
            folder: uploadFolder,
            uploaded_by: user?.id,
          } as never);
          if (dbErr) throw dbErr;
          onProgress(1);
          qc.invalidateQueries({ queryKey: ["admin-media"] });
        });
      }
      toast.success(
        `Queued ${list.length} upload${list.length === 1 ? "" : "s"} — see status panel`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const paths = [deleteTarget.path];
      const variants = deleteTarget.variants?.srcset ?? [];
      variants.forEach((v) => {
        // Rebuild the storage path from the public URL suffix.
        const idx = v.url.indexOf(`/${BUCKET}/`);
        if (idx >= 0) paths.push(v.url.slice(idx + BUCKET.length + 2));
      });
      await supabase.storage.from(BUCKET).remove(paths);
      await supabase.from("media_files").delete().eq("id", deleteTarget.id);
      await logAdminAction("media.delete", "media_files", deleteTarget.id, {
        file: deleteTarget.file_name,
      });
      toast.success("Deleted");
      if (selected?.id === deleteTarget.id) setSelected(null);
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ["admin-media"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const copyUrl = async (row: MediaRow) => {
    try {
      const url = await resolveSignedUrl(BUCKET, row.path);
      await navigator.clipboard.writeText(url);
      toast.success("Signed URL copied");
    } catch {
      toast.error("Could not create a download link");
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl md:text-4xl">Media library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} asset{rows.length === 1 ? "" : "s"} · reuse across products, blog posts,
            hero &amp; more.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value.trim() || "public")}
            placeholder="Folder (e.g. products)"
            className="w-40 rounded-full border border-border bg-background px-3 py-2 text-xs"
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) upload(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            Upload
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-card p-3">
        <div className="relative flex-1 min-w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, alt text, tags…"
            className="w-full rounded-full border border-border bg-background py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={folder}
          onChange={(e) => setFolder(e.target.value)}
          className="rounded-full border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="all">All folders</option>
          {folders.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <select
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          className="rounded-full border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="all">All tags</option>
          {tags.map((t) => (
            <option key={t} value={t}>
              #{t}
            </option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-2">
          {picked.size > 0 && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {picked.size} selected
            </span>
          )}
          <button
            onClick={
              picked.size === filtered.length && filtered.length > 0 ? clearPicks : pickAllVisible
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs hover:bg-muted"
          >
            {picked.size === filtered.length && filtered.length > 0 ? (
              <>
                <CheckSquare className="size-3.5" /> Clear
              </>
            ) : (
              <>
                <Square className="size-3.5" /> Select visible
              </>
            )}
          </button>
          <button
            onClick={resignSelected}
            disabled={picked.size === 0 || resigning}
            title="Re-check accessibility and re-sign URLs for selected assets"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
          >
            {resigning ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
            Re-sign URLs
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 py-16 text-center">
          <ImageIcon className="mb-3 size-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No assets match — upload one above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {filtered.map((row) => (
            <div
              key={row.id}
              className={`group relative overflow-hidden rounded-2xl border bg-card text-left transition-shadow hover:shadow-lg ${picked.has(row.id) ? "border-primary ring-2 ring-primary/40" : "border-border/60"}`}
            >
              <button
                onClick={(e) => togglePick(row.id, e)}
                aria-label={picked.has(row.id) ? "Deselect" : "Select"}
                className={`absolute left-2 top-2 z-10 grid size-6 place-items-center rounded-md border backdrop-blur transition-opacity ${picked.has(row.id) ? "border-primary bg-primary text-primary-foreground opacity-100" : "border-border/80 bg-background/90 opacity-0 group-hover:opacity-100"}`}
              >
                {picked.has(row.id) ? (
                  <CheckSquare className="size-3.5" />
                ) : (
                  <Square className="size-3.5" />
                )}
              </button>
              <button onClick={() => setSelected(row)} className="block w-full text-left">
                <div className="aspect-square w-full bg-muted">
                  <SmartImage
                    src={publicUrl(row.path)}
                    alt={row.alt_text ?? row.file_name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-2">
                  <p className="truncate text-xs font-medium">{row.file_name}</p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {row.folder ? (
                      <>
                        <Folder className="mr-0.5 inline size-2.5" /> {row.folder} ·{" "}
                      </>
                    ) : null}
                    {bytes(row.size_bytes)}
                  </p>
                </div>
              </button>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <MediaDetail
          row={selected}
          onClose={() => setSelected(null)}
          onCopy={() => copyUrl(selected)}
          onDelete={
            allowDelete
              ? () => setDeleteTarget(selected)
              : () => toast.error("You don't have permission to delete media.")
          }
          onReplace={
            allowReplace
              ? () => replaceRef.current?.click()
              : () => toast.error("You don't have permission to replace media.")
          }
          canDelete={allowDelete}
          canReplace={allowReplace}
          onSaved={(updated) => {
            setSelected(updated);
            qc.invalidateQueries({ queryKey: ["admin-media"] });
          }}
        />
      )}
      <input
        ref={replaceRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (selected && e.target.files?.[0]) setReplaceFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {selected && (
        <ImageEditor
          open={!!replaceFile}
          file={replaceFile}
          mediaId={selected.id}
          basePath={selected.path}
          onClose={() => setReplaceFile(null)}
          onQueued={() => {
            setReplaceFile(null);
            qc.invalidateQueries({ queryKey: ["admin-media"] });
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this asset?"
        tone="danger"
        confirmLabel="Delete permanently"
        loading={deleting}
        message={
          <>
            Removes <strong>{deleteTarget?.file_name}</strong> and its rendered variants from
            storage. Pages or products using this URL will render a broken image.
          </>
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function MediaDetail({
  row,
  onClose,
  onCopy,
  onDelete,
  onReplace,
  onSaved,
  canDelete = true,
  canReplace = true,
}: {
  row: MediaRow;
  onClose: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onReplace: () => void;
  onSaved: (r: MediaRow) => void;
  canDelete?: boolean;
  canReplace?: boolean;
}) {
  const [alt, setAlt] = useState(row.alt_text ?? "");
  const [folder, setFolder] = useState(row.folder ?? "");
  const [tagsText, setTagsText] = useState((row.tags ?? []).join(", "));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const { data, error } = await supabase
      .from("media_files")
      .update({ alt_text: alt || null, folder: folder || null, tags } as never)
      .eq("id", row.id)
      .select()
      .single();
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    onSaved({ ...data, variants: parseVariants(data.variants) });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 p-4 backdrop-blur">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card shadow-2xl md:grid-cols-[1.2fr,1fr]">
        <div className="relative bg-muted">
          <SmartImage
            src={publicUrl(row.path)}
            alt={row.alt_text ?? row.file_name}
            className="h-full max-h-[70vh] w-full object-contain"
          />
          <button
            onClick={onClose}
            className="absolute right-3 top-3 rounded-full bg-background/80 p-1.5 backdrop-blur hover:bg-background md:hidden"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex max-h-[70vh] flex-col overflow-y-auto p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-serif text-lg" title={row.file_name}>
                {row.file_name}
              </p>
              <p className="text-xs text-muted-foreground">
                {row.mime_type ?? "—"} · {bytes(row.size_bytes)}
                {row.width && row.height ? ` · ${row.width}×${row.height}` : ""}
              </p>
            </div>
            <button onClick={onClose} className="hidden rounded-full p-1.5 hover:bg-muted md:block">
              <X className="size-4" />
            </button>
          </div>

          <label className="mt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Alt text
          </label>
          <input
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            placeholder="Describe the image for screen readers"
            className="mt-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />

          <label className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Folder
          </label>
          <div className="mt-1 flex items-center gap-2">
            <Folder className="size-4 text-muted-foreground" />
            <input
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              placeholder="e.g. products"
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <label className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Tags
          </label>
          <div className="mt-1 flex items-center gap-2">
            <Tag className="size-4 text-muted-foreground" />
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="comma, separated, tags"
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="mt-4 rounded-xl bg-muted p-2 text-[11px] text-muted-foreground">
            <SignedUrlText path={row.path} />
          </div>

          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <button
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}{" "}
              Save
            </button>
            <button
              onClick={onCopy}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm hover:bg-muted"
            >
              <Copy className="size-4" /> Copy URL
            </button>
            <button
              onClick={onReplace}
              disabled={!canReplace}
              title={canReplace ? undefined : "No permission"}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm hover:bg-muted disabled:opacity-40"
            >
              <Pencil className="size-4" /> Replace
            </button>
            <button
              onClick={onDelete}
              disabled={!canDelete}
              title={canDelete ? undefined : "No permission"}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-destructive/60 px-4 py-2 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-40"
            >
              <Trash2 className="size-4" /> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
