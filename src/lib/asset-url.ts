// Shared asset URL resolver used by both the storefront and the admin CMS.
//
// Legacy seed data stores image references as source paths like
// "/src/assets/products/tuscan-kale.jpg". Vite hashes those files at build
// time, so the raw path 404s in production and inside the CMS previews.
// This resolver maps every bundled asset under src/assets/{products,
// categories} back to its production URL, and passes external URLs
// (Supabase Storage, CDNs) through unchanged.
//
// A tiny inline SVG placeholder is returned when the input is empty so
// admin previews and product cards never show a broken <img> icon.
const PRODUCT_MAP = import.meta.glob("/src/assets/products/*.{jpg,jpeg,png,webp}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const CATEGORY_MAP = import.meta.glob("/src/assets/categories/*.{jpg,jpeg,png,webp}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const BUNDLED: Record<string, string> = { ...PRODUCT_MAP, ...CATEGORY_MAP };

/** 1x1 tinted svg — tiny, encodable, cache-friendly. */
const PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
      <defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stop-color="#e8f5e9"/><stop offset="1" stop-color="#c8e6c9"/>
      </linearGradient></defs>
      <rect width="160" height="120" fill="url(#g)"/>
      <text x="50%" y="55%" font-family="system-ui,sans-serif" font-size="14"
            fill="#4a7a4a" text-anchor="middle" font-weight="600">VeggieDoor</text>
    </svg>`,
  );

/**
 * Resolve any image reference to a URL usable in `<img src>`:
 *   - empty / null            → tinted placeholder
 *   - bundled /src/assets/... → hashed production URL
 *   - http(s):// or data:     → passthrough
 *   - anything else           → passthrough (best-effort)
 */
export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return PLACEHOLDER;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (url.startsWith("/src/assets/")) return BUNDLED[url] ?? PLACEHOLDER;
  return url;
}

/** True when a `/src/assets/...` reference resolves to a real built asset. */
export function isBundledAsset(url: string): boolean {
  return url.startsWith("/src/assets/") && Boolean(BUNDLED[url]);
}

/** Every bundled asset path the build knows about (audit/diagnostics use). */
export const BUNDLED_ASSET_PATHS: string[] = Object.keys(BUNDLED);

export const ASSET_PLACEHOLDER = PLACEHOLDER;
