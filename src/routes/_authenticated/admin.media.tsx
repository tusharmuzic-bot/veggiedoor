import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Loader2, Upload, Trash2, Copy, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/media")({ component: AdminMedia });

type File = { id: string; url: string; file_name: string; folder: string; size_bytes: number | null; mime_type: string | null; bucket: string; path: string; created_at: string };

function AdminMedia() {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [folder, setFolder] = useState("general");
  const [uploading, setUploading] = useState(false);

  const q = useQuery({
    queryKey: ["admin-media", folder],
    queryFn: async () => {
      const query = supabase.from("media_files" as never).select("*").order("created_at", { ascending: false }).limit(500);
      const { data, error } = folder === "all" ? await query : await query.eq("folder", folder);
      if (error) throw error;
      return data as unknown as File[];
    },
  });

  const del = useMutation({
    mutationFn: async (f: File) => {
      await supabase.storage.from(f.bucket).remove([f.path]);
      const { error } = await supabase.from("media_files" as never).delete().eq("id", f.id); if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-media"] }); toast.success("Deleted"); },
  });

  const upload = async (files: FileList) => {
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
        const path = `${folder}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("cms-media").upload(path, file, { cacheControl: "31536000", contentType: file.type });
        if (error) throw error;
        const url = supabase.storage.from("cms-media").getPublicUrl(path).data.publicUrl;
        await supabase.from("media_files" as never).insert({ bucket: "cms-media", path, url, file_name: file.name, mime_type: file.type, size_bytes: file.size, folder } as never);
      }
      qc.invalidateQueries({ queryKey: ["admin-media"] });
      toast.success("Uploaded");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setUploading(false); }
  };

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Media Library ({q.data?.length ?? 0})</h2>
        <div className="flex items-center gap-2">
          <select value={folder} onChange={(e) => setFolder(e.target.value)} className="rounded-full border border-border bg-background px-4 py-2 text-sm">
            {["all", "general", "hero", "banner", "blog", "recipe", "product"].map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <button onClick={() => inputRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Upload
          </button>
          <input ref={inputRef} type="file" multiple accept="image/*" className="hidden" onChange={(e) => { if (e.target.files?.length) upload(e.target.files); e.target.value = ""; }} />
        </div>
      </div>

      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
      ) : q.data?.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground"><ImageIcon className="mx-auto size-8 text-primary" /><p className="mt-2">No files. Drop images to upload.</p></div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {q.data?.map((f) => (
            <div key={f.id} className="group relative aspect-square overflow-hidden rounded-2xl border border-border/60 bg-muted">
              <img src={f.url} alt={f.file_name} loading="lazy" className="h-full w-full object-cover" />
              <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/80 via-transparent to-black/40 p-2 opacity-0 transition-opacity group-hover:opacity-100">
                <p className="truncate text-[10px] font-semibold text-white">{f.file_name}</p>
                <div className="flex justify-between">
                  <button onClick={() => { navigator.clipboard.writeText(f.url); toast.success("URL copied"); }} className="grid size-7 place-items-center rounded-full bg-white text-foreground"><Copy className="size-3" /></button>
                  <button onClick={() => confirm("Delete?") && del.mutate(f)} className="grid size-7 place-items-center rounded-full bg-destructive text-destructive-foreground"><Trash2 className="size-3" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}