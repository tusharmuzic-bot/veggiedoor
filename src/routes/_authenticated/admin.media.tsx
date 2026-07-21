import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload, Search, Trash2, Copy, Tag, Folder, Loader2, Pencil, Check, X, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/media")({
  component: MediaLibrary,
  head: () => ({ meta: [{ title: "Media library · Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
});

type MediaRow = {
  id: string;
  file_name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  folder: string | null;
  alt_text: string | null;
  tags: string[] | null;
  width: number | null;
  height: number | null;
  created_at: string;
};

const BUCKET = "cms-media";

function publicUrl(path: string): string {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function bytes(n: number | null): string {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function MediaLibrary() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState<string>("all");
  const [tag, setTag] = useState<string>("all");
  const [selected, setSelected] = useState<MediaRow | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadFolder, setUploadFolder] = useState("general");
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["admin-media"],
    queryFn: async () => {
      const { data, error } = await supabase.from("media_files").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MediaRow[];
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
      if (query && !`${r.file_name} ${r.alt_text ?? ""} ${(r.tags ?? []).join(" ")}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [rows, q, folder, tag]);

  const upload = async (files: FileList) => {
    setUploading(true);
    try {
      const user = (await supabase.auth.getUser()).data.user;
      for (const file of Array.from(files)) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${uploadFolder}/${Date.now()}-${safeName}`;
        const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type });
        if (upErr) throw upErr;
        const { error: dbErr } = await supabase.from("media_files").insert({
          file_name: file.name,
          file_path: path,
          file_type: file.type,
          file_size: file.size,
          folder: uploadFolder,
          uploaded_by: user?.id,
        } as never);
        if (dbErr) throw dbErr;
      }
      toast.success(`Uploaded ${files.length} file(s)`);
      qc.invalidateQueries({ queryKey: ["admin-media"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const replace = async (row: MediaRow, file: File) => {
    try {
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(row.file_path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      await supabase.from("media_files").update({ file_size: file.size, file_type: file.type, file_name: file.name } as never).eq("id", row.id);
      toast.success("Asset replaced");
      qc.invalidateQueries({ queryKey: ["admin-media"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Replace failed");
    }
  };

  const remove = async (row: MediaRow) => {
    if (!confirm(`Delete "${row.file_name}"? This can break pages that reference it.`)) return;
    await supabase.storage.from(BUCKET).remove([row.file_path]);
    await supabase.from("media_files").delete().eq("id", row.id);
    toast.success("Deleted");
    setSelected(null);
    qc.invalidateQueries({ queryKey: ["admin-media"] });
  };

  const copyUrl = (row: MediaRow) => {
    navigator.clipboard.writeText(publicUrl(row.file_path));
    toast.success("URL copied");
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl md:text-4xl">Media library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} asset{rows.length === 1 ? "" : "s"} · reuse across products, blog posts, hero &amp; more.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value.trim() || "general")}
            placeholder="Folder (e.g. products)"
            className="w-40 rounded-full border border-border bg-background px-3 py-2 text-xs"
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => { if (e.target.files?.length) upload(e.target.files); e.target.value = ""; }}
          />
          <button
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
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
        <select value={folder} onChange={(e) => setFolder(e.target.value)} className="rounded-full border border-border bg-background px-3 py-2 text-sm">
          <option value="all">All folders</option>
          {folders.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={tag} onChange={(e) => setTag(e.target.value)} className="rounded-full border border-border bg-background px-3 py-2 text-sm">
          <option value="all">All tags</option>
          {tags.map((t) => <option key={t} value={t}>#{t}</option>)}
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 py-16 text-center">
          <ImageIcon className="mb-3 size-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No assets match — upload one above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {filtered.map((row) => (
            <button
              key={row.id}
              onClick={() => setSelected(row)}
              className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card text-left transition-shadow hover:shadow-lg"
            >
              <div className="aspect-square w-full bg-muted">
                <img src={publicUrl(row.file_path)} alt={row.alt_text ?? row.file_name} loading="lazy" className="h-full w-full object-cover" />
              </div>
              <div className="p-2">
                <p className="truncate text-xs font-medium">{row.file_name}</p>
                <p className="truncate text-[10px] text-muted-foreground">
                  {row.folder ? <><Folder className="mr-0.5 inline size-2.5" /> {row.folder} · </> : null}
                  {bytes(row.file_size)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <MediaDetail
          row={selected}
          onClose={() => setSelected(null)}
          onCopy={() => copyUrl(selected)}
          onDelete={() => remove(selected)}
          onReplace={() => replaceRef.current?.click()}
          onSaved={(updated) => { setSelected(updated); qc.invalidateQueries({ queryKey: ["admin-media"] }); }}
        />
      )}
      <input
        ref={replaceRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { if (selected && e.target.files?.[0]) replace(selected, e.target.files[0]); e.target.value = ""; }}
      />
    </div>
  );
}

function MediaDetail({ row, onClose, onCopy, onDelete, onReplace, onSaved }: {
  row: MediaRow;
  onClose: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onReplace: () => void;
  onSaved: (r: MediaRow) => void;
}) {
  const [alt, setAlt] = useState(row.alt_text ?? "");
  const [folder, setFolder] = useState(row.folder ?? "");
  const [tagsText, setTagsText] = useState((row.tags ?? []).join(", "));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const tags = tagsText.split(",").map((t) => t.trim()).filter(Boolean);
    const { data, error } = await supabase
      .from("media_files")
      .update({ alt_text: alt || null, folder: folder || null, tags } as never)
      .eq("id", row.id)
      .select()
      .single();
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    onSaved(data as MediaRow);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 p-4 backdrop-blur">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card shadow-2xl md:grid-cols-[1.2fr,1fr]">
        <div className="relative bg-muted">
          <img src={publicUrl(row.file_path)} alt={row.alt_text ?? row.file_name} className="h-full max-h-[70vh] w-full object-contain" />
          <button onClick={onClose} className="absolute right-3 top-3 rounded-full bg-background/80 p-1.5 backdrop-blur hover:bg-background md:hidden">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex max-h-[70vh] flex-col overflow-y-auto p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-serif text-lg" title={row.file_name}>{row.file_name}</p>
              <p className="text-xs text-muted-foreground">
                {row.file_type ?? "—"} · {bytes(row.file_size)}
                {row.width && row.height ? ` · ${row.width}×${row.height}` : ""}
              </p>
            </div>
            <button onClick={onClose} className="hidden rounded-full p-1.5 hover:bg-muted md:block"><X className="size-4" /></button>
          </div>

          <label className="mt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Alt text</label>
          <input value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Describe the image for screen readers" className="mt-1 rounded-xl border border-border bg-background px-3 py-2 text-sm" />

          <label className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Folder</label>
          <div className="mt-1 flex items-center gap-2">
            <Folder className="size-4 text-muted-foreground" />
            <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="e.g. products" className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          </div>

          <label className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tags</label>
          <div className="mt-1 flex items-center gap-2">
            <Tag className="size-4 text-muted-foreground" />
            <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="comma, separated, tags" className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          </div>

          <div className="mt-4 rounded-xl bg-muted p-2 text-[11px] text-muted-foreground">
            <span className="font-mono break-all">{publicUrl(row.file_path)}</span>
          </div>

          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Save
            </button>
            <button onClick={onCopy} className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm hover:bg-muted"><Copy className="size-4" /> Copy URL</button>
            <button onClick={onReplace} className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm hover:bg-muted"><Pencil className="size-4" /> Replace</button>
            <button onClick={onDelete} className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-destructive/60 px-4 py-2 text-sm text-destructive hover:bg-destructive/10"><Trash2 className="size-4" /> Delete</button>
          </div>
        </div>
      </div>
    </div>
  );
}