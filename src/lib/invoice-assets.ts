// Browser-side helpers that turn remote assets into data URLs so jsPDF can
// embed them. jsPDF cannot fetch a URL by itself — passing a raw https URL to
// addImage() silently fails, which is why product photos and the QR code were
// missing from generated invoices.

const cache = new Map<string, string | null>();

async function blobToDataUrl(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(blob);
  });
}

/** Fetches an image and returns a data URL, or null when it can't be embedded. */
export async function toDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith("data:")) return url;
  if (cache.has(url)) return cache.get(url) ?? null;
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error(String(res.status));
    const dataUrl = await blobToDataUrl(await res.blob());
    cache.set(url, dataUrl);
    return dataUrl;
  } catch {
    cache.set(url, null);
    return null;
  }
}

/** QR code (as a data URL) pointing at the given link. */
export async function qrDataUrl(link: string, size = 180): Promise<string | null> {
  return toDataUrl(
    `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=0&data=${encodeURIComponent(link)}`,
  );
}

/** Resolves several image URLs in parallel, keyed by the original URL. */
export async function preloadImages(
  urls: Array<string | null | undefined>,
): Promise<Record<string, string>> {
  const unique = Array.from(new Set(urls.filter(Boolean) as string[]));
  const pairs = await Promise.all(unique.map(async (u) => [u, await toDataUrl(u)] as const));
  return Object.fromEntries(pairs.filter(([, v]) => v) as Array<[string, string]>);
}
