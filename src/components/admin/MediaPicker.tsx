import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Loader2, Upload, X, Search, ImageIcon, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SmartImage } from "@/components/veggie/SmartImage";
import { verifyUploadedImage } from "@/lib/catalog-audit.functions";
import { verifyImageLoads } from "@/lib/image-health";

type Media = {
  id: string;
  url: string;
  file_name: string;
  folder: string;
  alt_text: string | null;
  mime_type: string | null;
};

const FOLDERS = ["all", "public", "hero", "banner", "blog", "recipe", "product"] as const;

export function MediaPicker({
  open,
  onClose,
  onSelect,
  defaultFolder = "public",
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string, media: Media) => void;
  defaultFolder?: string;
}) {
  const [folder, setFolder] = useState<string>(defaultFolder);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const q = useQuery({
    queryKey: ["media-picker", folder],
    queryFn: async () => {
      let query = supabase
        .from("media_files" as never)
        .select("id,url,file_name,folder,alt_text,mime_type")
        .order("created_at", { ascending: false })
        .limit(500);
      if (folder !== "all") query = query.eq("folder", folder);
      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as Media[];
    },
    enabled: open,
  });

  const filtered = (q.data ?? []).filter((m) =>
    !search
      ? true
      : m.file_name.toLowerCase().includes(search.toLowerCase()) ||
        (m.alt_text ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  const upload = async (files: FileList) => {
    setUploading(true);
    try {
      const target = folder === "all" ? defaultFolder : folder;
      const rejected: string[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
        const path = `${target}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("cms-media")
          .upload(path, file, { cacheControl: "31536000", contentType: file.type });
        if (upErr) throw upErr;
        const publicUrl = supabase.storage.from("cms-media").getPublicUrl(path).data.publicUrl;
        // Storage object, saved URL and browser-fetchable URL must agree
        // before the media row is written.
        const check = await verifyUploadedImage({
          data: { bucket: "cms-media", path, url: publicUrl },
        });
        const url = check.ok ? publicUrl : (check.signedUrl ?? "");
        if (!url || !(await verifyImageLoads(url))) {
          rejected.push(`${file.name} — ${check.reason ?? "did not load"}`);
          await supabase.storage
            .from("cms-media")
            .remove([path])
            .catch(() => {});
          continue;
        }
        await supabase.from("media_files" as never).insert({
          bucket: "cms-media",
          path,
          url,
          file_name: file.name,
          mime_type: file.type,
          size_bytes: file.size,
          folder: target,
        } as never);
      }
      q.refetch();
      if (rejected.length) toast.error(`Rejected: ${rejected.join("; ")}`);
      else toast.success("Uploaded and verified");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110] grid place-items-center bg-black/60 p-4">
      <div className="flex w-full max-w-5xl max-h-[92vh] flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          <h3 className="font-serif text-2xl">Media Library</h3>
          <button
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-muted/30 px-6 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className="w-56 rounded-full border border-border bg-background pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="rounded-full border border-border bg-background px-3 py-2 text-sm"
          >
            {FOLDERS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="ml-auto inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}{" "}
            Upload new
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) upload(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          {q.isLoading ? (
            <div className="grid place-items-center py-16">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="grid place-items-center rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
              <ImageIcon className="size-8 text-primary" />
              <p className="mt-2 text-sm">
                No media in this folder. Upload something to get started.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {filtered.map((m) => {
                const isSelected = selected === m.id;
                return (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => setSelected(m.id)}
                    onDoubleClick={() => onSelect(m.url, m)}
                    className={`group relative aspect-square overflow-hidden rounded-2xl border-2 bg-muted transition ${isSelected ? "border-primary ring-2 ring-primary/40" : "border-border/60 hover:border-primary/50"}`}
                  >
                    <SmartImage
                      src={m.url}
                      alt={m.alt_text ?? m.file_name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {isSelected && (
                      <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3.5" />
                      </span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-2 py-1 text-left text-[10px] font-medium text-white">
                      {m.file_name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-border/60 bg-muted/30 px-6 py-3">
          <p className="text-xs text-muted-foreground">
            {filtered.length} file{filtered.length === 1 ? "" : "s"} · double-click or press Select
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selected}
              onClick={() => {
                const m = filtered.find((x) => x.id === selected);
                if (m) onSelect(m.url, m);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              Select
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
