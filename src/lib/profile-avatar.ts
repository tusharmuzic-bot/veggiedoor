import { centerCrop, loadImage } from "@/lib/image-variants";
import { parseStorageUrl, publicUrl } from "@/lib/storage-url";

/** Persist object identity, never an expiring download token. */
export function canonicalAvatarUrl(url: string | null): string | null {
  if (!url) return null;
  const parsed = parseStorageUrl(url);
  return parsed ? publicUrl(parsed.bucket, parsed.path) : url;
}

export async function prepareAvatar(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const img = await loadImage(file).catch(() => {
    throw new Error("This photo could not be opened. Please choose a JPEG, PNG or WebP photo.");
  });
  const crop = centerCrop(img, { id: "avatar", label: "Avatar", aspect: 1, widths: [320], sizes: "44px" });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Photo processing is unavailable. Please try another browser.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, 320, 320);
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
    if (!blob) throw new Error("Photo conversion failed. Please try another photo.");
    return blob;
  } finally {
    canvas.width = canvas.height = 0;
  }
}