import { useEffect, useMemo, useRef, useState } from "react";
import { Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PRESETS, centerCrop, loadImage, renderVariants, type Crop } from "@/lib/image-variants";
import { logAdminAction } from "@/lib/admin-audit";
import { enqueueMediaJob } from "@/lib/media-jobs";

/**
 * Preset-driven image replacement. The actual variant render + upload runs
 * in the background queue (MediaJobsPanel) so admins can keep working.
 */
export function ImageEditor({
  open,
  file,
  mediaId,
  basePath,
  onClose,
  onQueued,
}: {
  open: boolean;
  file: File | null;
  mediaId: string;
  basePath: string;
  onClose: () => void;
  onQueued: () => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [presetId, setPresetId] = useState<string>("product");
  const [crop, setCrop] = useState<Crop | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const preset = PRESETS[presetId] ?? PRESETS.product;

  useEffect(() => {
    if (!open || !file) return;
    let cancelled = false;
    loadImage(file)
      .then((i) => {
        if (!cancelled) {
          setImg(i);
          setCrop(centerCrop(i, PRESETS[presetId] ?? PRESETS.product));
        }
      })
      .catch((e) => toast.error(e.message));
    return () => {
      cancelled = true;
    };
  }, [open, file, presetId]);

  useEffect(() => {
    if (img) setCrop(centerCrop(img, preset));
  }, [preset, img]);

  useEffect(() => {
    const cvs = previewRef.current;
    if (!cvs || !img || !crop) return;
    const W = 480;
    const H = Math.round(W / preset.aspect);
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#0002";
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, W, H);
  }, [img, crop, preset]);

  const offsets = useMemo(() => {
    if (!img || !crop) return { xMax: 0, yMax: 0 };
    return {
      xMax: Math.max(0, img.naturalWidth - crop.w),
      yMax: Math.max(0, img.naturalHeight - crop.h),
    };
  }, [img, crop]);

  const dispatch = () => {
    if (!img || !crop || !file) return;
    const currentImg = img;
    const currentCrop = crop;
    const currentPreset = preset;
    const label = `${currentPreset.label} · ${file.name}`;
    enqueueMediaJob(label, async (onProgress) => {
      const variants = await renderVariants(currentImg, currentCrop, currentPreset);
      const baseNoExt = basePath.replace(/\.[a-z0-9]+$/i, "");
      const srcset: { w: number; h: number; url: string }[] = [];
      for (let i = 0; i < variants.length; i++) {
        const v = variants[i];
        const path = `${baseNoExt}--${currentPreset.id}-${v.w}.jpg`;
        const { error } = await supabase.storage.from("cms-media").upload(path, v.blob, {
          upsert: true,
          contentType: "image/jpeg",
          cacheControl: "31536000",
        });
        if (error) throw error;
        // Private bucket: store a long-lived signed URL so the variant
        // resolves without a public-read policy.
        const { data: signed, error: signErr } = await supabase.storage
          .from("cms-media")
          .createSignedUrl(path, 60 * 60 * 24 * 365);
        if (signErr || !signed) throw signErr ?? new Error("Sign failed");
        srcset.push({ w: v.w, h: v.h, url: signed.signedUrl });
        onProgress((i + 1) / (variants.length + 1));
      }
      const primary = [...srcset].sort((a, b) => b.w - a.w)[0];
      // Replace canonical asset with the largest rendered blob so old URLs update.
      const largestBlob = variants.slice().sort((a, b) => b.w - a.w)[0]?.blob;
      if (largestBlob) {
        await supabase.storage.from("cms-media").upload(basePath, largestBlob, {
          upsert: true,
          contentType: "image/jpeg",
          cacheControl: "31536000",
        });
      }
      await supabase
        .from("media_files" as never)
        .update({
          variants: { preset: currentPreset.id, sizes: currentPreset.sizes, srcset },
          preset: currentPreset.id,
          width: primary.w,
          height: primary.h,
          mime_type: "image/jpeg",
        } as never)
        .eq("id", mediaId);
      await logAdminAction("media.replace", "media_files", mediaId, {
        preset: currentPreset.id,
        widths: currentPreset.widths,
      });
      onProgress(1);
    });
    toast.success(`Queued — ${label}`);
    onQueued();
  };

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[120] grid place-items-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-3xl border border-border/60 bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          <div>
            <h3 className="font-serif text-2xl">Replace &amp; render variants</h3>
            <p className="text-xs text-muted-foreground">
              Rendering runs in the background — feel free to keep working.
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="grid gap-4 p-6 md:grid-cols-[1fr,240px]">
          <div className="grid place-items-center rounded-2xl bg-muted/60 p-3">
            <canvas
              ref={previewRef}
              className="max-h-[50vh] w-full rounded-xl bg-black/5 object-contain"
            />
          </div>
          <div className="space-y-3">
            <label className="block text-xs font-semibold uppercase text-muted-foreground">
              Preset
            </label>
            <select
              value={presetId}
              onChange={(e) => setPresetId(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            >
              {Object.values(PRESETS).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            {img && crop && (
              <>
                <label className="block text-xs font-semibold uppercase text-muted-foreground">
                  Horizontal offset
                </label>
                <input
                  type="range"
                  min={0}
                  max={offsets.xMax}
                  value={crop.x}
                  onChange={(e) => setCrop({ ...crop, x: Number(e.target.value) })}
                  className="w-full"
                />
                <label className="block text-xs font-semibold uppercase text-muted-foreground">
                  Vertical offset
                </label>
                <input
                  type="range"
                  min={0}
                  max={offsets.yMax}
                  value={crop.y}
                  onChange={(e) => setCrop({ ...crop, y: Number(e.target.value) })}
                  className="w-full"
                />
                <p className="text-[11px] text-muted-foreground">
                  Widths: {preset.widths.join(" · ")}px
                </p>
              </>
            )}
            <button
              disabled={!img}
              onClick={dispatch}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              <Wand2 className="size-4" /> Queue background render
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
