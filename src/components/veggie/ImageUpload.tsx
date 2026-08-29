import { useCallback, useRef, useState } from "react";
import { Upload, X, Loader2, ImageIcon, GripVertical } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { verifyUploadedImage } from "@/lib/catalog-audit.functions";
import { verifyImageLoads } from "@/lib/image-health";

type Props = {
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  folder?: string;
  bucket?: string;
  label?: string;
  aspect?: string; // e.g. "aspect-video"
};

/**
 * Single-image drag/drop uploader. Writes to Supabase Storage
 * (default bucket `product-images`) and returns the public URL.
 * Never asks the user for a URL.
 */
export function ImageUpload({
  value,
  onChange,
  folder = "misc",
  bucket = "product-images",
  label = "Image",
  aspect = "aspect-video",
}: Props) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast.error("Only images allowed");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Max 10 MB");
        return;
      }
      setUploading(true);
      try {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${folder}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from(bucket)
          .upload(path, file, { cacheControl: "31536000", upsert: false, contentType: file.type });
        if (error) throw error;
        const { data } = supabase.storage.from(bucket).getPublicUrl(path);

        // Consistency gate: the stored object, the URL we are about to save
        // and what a browser can actually fetch must all agree. Anything else
        // is rejected instead of writing a broken reference to the database.
        const check = await verifyUploadedImage({
          data: { bucket, path, url: data.publicUrl },
        });
        let finalUrl = data.publicUrl;
        if (!check.ok) {
          if (check.signedUrl) {
            finalUrl = check.signedUrl;
            toast.warning("Public URL is blocked — saved a signed URL instead");
          } else {
            await supabase.storage
              .from(bucket)
              .remove([path])
              .catch(() => {});
            throw new Error(check.reason ?? "Uploaded image could not be verified");
          }
        }
        if (!(await verifyImageLoads(finalUrl))) {
          await supabase.storage
            .from(bucket)
            .remove([path])
            .catch(() => {});
          throw new Error("Uploaded file did not decode as an image in the browser");
        }

        onChange(finalUrl);
        // Best-effort media library entry (ignore failures)
        supabase
          .from("media_files" as never)
          .insert({
            bucket,
            path,
            url: finalUrl,
            file_name: file.name,
            mime_type: file.type,
            size_bytes: file.size,
            folder,
          } as never)
          .then(() => {});
        toast.success("Uploaded and verified");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Upload failed");
      } finally {
        setUploading(false);
      }
    },
    [bucket, folder, onChange],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) upload(f);
  };

  return (
    <div>
      <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      {value ? (
        <div
          className={`relative mt-1 ${aspect} w-full overflow-hidden rounded-xl border border-border bg-muted`}
        >
          <img src={value} alt="" className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/70 text-white hover:bg-black"
          >
            <X className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="absolute bottom-2 right-2 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white hover:bg-black"
          >
            Replace
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={`mt-1 grid w-full ${aspect} place-items-center rounded-xl border-2 border-dashed transition-colors ${dragOver ? "border-primary bg-primary/5" : "border-border bg-muted/30 hover:bg-muted/50"}`}
        >
          {uploading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Uploading…
            </div>
          ) : (
            <div className="text-center text-sm text-muted-foreground">
              <Upload className="mx-auto mb-1 size-6 text-primary" />
              <p className="font-semibold text-foreground">Drop image or click to upload</p>
              <p className="text-xs">PNG, JPG, WebP up to 10 MB</p>
            </div>
          )}
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

type GalleryProps = {
  value: string[];
  onChange: (urls: string[]) => void;
  folder?: string;
  bucket?: string;
};

export function GalleryUpload({
  value,
  onChange,
  folder = "gallery",
  bucket = "product-images",
}: GalleryProps) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadMany = async (files: FileList) => {
    setUploading(true);
    try {
      const urls: string[] = [];
      const rejected: string[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${folder}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from(bucket)
          .upload(path, file, { cacheControl: "31536000", contentType: file.type });
        if (error) throw error;
        const publicUrl = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
        const check = await verifyUploadedImage({ data: { bucket, path, url: publicUrl } });
        const candidate = check.ok ? publicUrl : (check.signedUrl ?? "");
        if (!candidate || !(await verifyImageLoads(candidate))) {
          rejected.push(file.name);
          await supabase.storage
            .from(bucket)
            .remove([path])
            .catch(() => {});
          continue;
        }
        urls.push(candidate);
      }
      if (rejected.length) {
        toast.error(`Rejected ${rejected.length} unverifiable image(s): ${rejected.join(", ")}`);
      }
      onChange([...value, ...urls]);
      toast.success(`Uploaded ${urls.length} image${urls.length === 1 ? "" : "s"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase text-muted-foreground">
          Gallery ({value.length})
        </span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
        >
          {uploading ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />}{" "}
          Add images
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) uploadMany(e.target.files);
          e.target.value = "";
        }}
      />
      {value.length === 0 ? (
        <div className="mt-2 grid place-items-center rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-xs text-muted-foreground">
          <ImageIcon className="mb-1 size-5 text-primary" /> No gallery images yet
        </div>
      ) : (
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {value.map((url, i) => (
            <div
              key={url}
              className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
            >
              <img src={url} alt="" className="h-full w-full object-cover" />
              <div className="absolute inset-0 flex items-end justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-1 opacity-0 transition-opacity group-hover:opacity-100">
                <div className="flex gap-0.5">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    className="grid size-6 place-items-center rounded bg-white/90 text-foreground disabled:opacity-40"
                  >
                    <GripVertical className="size-3 rotate-90" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="grid size-6 place-items-center rounded bg-destructive text-destructive-foreground"
                >
                  <X className="size-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
