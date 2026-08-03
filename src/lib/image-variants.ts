/**
 * Client-side image processing for the media library. Given a source File
 * and a preset, produces cropped JPEG blobs at multiple widths so we can
 * emit proper `srcset`/`sizes` on the storefront without any server work.
 */

export type Preset = {
  id: string;
  label: string;
  aspect: number; // width / height
  widths: number[];
  sizes: string; // <img sizes> hint
};

export const PRESETS: Record<string, Preset> = {
  hero: {
    id: "hero",
    label: "Hero · 16:9",
    aspect: 16 / 9,
    widths: [1920, 1280, 640],
    sizes: "100vw",
  },
  product: {
    id: "product",
    label: "Product · 1:1",
    aspect: 1,
    widths: [1200, 800, 400],
    sizes: "(min-width: 1024px) 400px, 50vw",
  },
  thumb: {
    id: "thumb",
    label: "Thumb · 1:1",
    aspect: 1,
    widths: [600, 300, 150],
    sizes: "(min-width: 640px) 200px, 33vw",
  },
  og: {
    id: "og",
    label: "OG · 1200×630",
    aspect: 1200 / 630,
    widths: [1200, 600],
    sizes: "1200px",
  },
};

export type Crop = { x: number; y: number; w: number; h: number };

export async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not decode image"));
      img.src = url;
    });
  } finally {
    // Revoke on next tick so the browser has decoded it.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Default center-crop that matches the preset's aspect. */
export function centerCrop(img: HTMLImageElement, preset: Preset): Crop {
  const srcAspect = img.naturalWidth / img.naturalHeight;
  if (srcAspect > preset.aspect) {
    const h = img.naturalHeight;
    const w = h * preset.aspect;
    return { x: (img.naturalWidth - w) / 2, y: 0, w, h };
  }
  const w = img.naturalWidth;
  const h = w / preset.aspect;
  return { x: 0, y: (img.naturalHeight - h) / 2, w, h };
}

export type Variant = { w: number; h: number; blob: Blob };

export async function renderVariants(
  img: HTMLImageElement,
  crop: Crop,
  preset: Preset,
  quality = 0.85,
): Promise<Variant[]> {
  const out: Variant[] = [];
  for (const w of preset.widths) {
    const h = Math.round(w / preset.aspect);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D not available");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob) throw new Error("Could not encode JPEG");
    out.push({ w, h, blob });
  }
  return out;
}

export type VariantRecord = { w: number; h: number; url: string };
export type VariantsMeta = { preset: string; sizes: string; srcset: VariantRecord[] };

/** Build an <img>-friendly srcset attribute string from a variants record. */
export function srcsetFrom(v: VariantsMeta | null | undefined): string | undefined {
  if (!v?.srcset?.length) return undefined;
  return v.srcset.map((s) => `${s.url} ${s.w}w`).join(", ");
}

export function largestSrc(v: VariantsMeta | null | undefined): string | undefined {
  if (!v?.srcset?.length) return undefined;
  return [...v.srcset].sort((a, b) => b.w - a.w)[0]?.url;
}
