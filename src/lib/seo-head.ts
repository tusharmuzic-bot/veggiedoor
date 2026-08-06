// Shared head-metadata builder so every public route emits a consistent set of
// title / description / Open Graph / Twitter tags plus a self-referencing
// canonical URL.
export const SITE_URL = "https://www.veggiedoor.com";

export type SeoHeadInput = {
  /** Route path beginning with "/" (no domain). */
  path: string;
  title: string;
  description: string;
  /** Absolute or root-relative image URL used for social previews. */
  image?: string;
  type?: "website" | "article" | "product";
  robots?: string;
  /** Cache-busting version for social image (e.g. "2") */
  v?: string;
};

export function absUrl(pathOrUrl: string, version?: string): string {
  let url = /^https?:\/\//i.test(pathOrUrl)
    ? pathOrUrl
    : `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
  if (version) {
    url += (url.includes("?") ? "&" : "?") + `v=${version}`;
  }
  return url;
}

export function seoHead({
  path,
  title,
  description,
  image,
  type = "website",
  robots,
  v,
}: SeoHeadInput) {
  const url = absUrl(path);
  const meta: Array<Record<string, string>> = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: type },
    { property: "og:url", content: url },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];
  if (image) {
    const abs = absUrl(image, v || "2026.1"); // Use passed version or default cache-buster
    meta.push({ property: "og:image", content: abs });
    meta.push({ name: "twitter:image", content: abs });
  }
  if (robots) meta.push({ name: "robots", content: robots });
  return { meta, links: [{ rel: "canonical", href: url }] };
}

/** BreadcrumbList JSON-LD script entry for deep routes. */
export function breadcrumbLd(items: Array<{ name: string; path: string }>) {
  return {
    type: "application/ld+json",
    children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        item: absUrl(item.path),
      })),
    }),
  };
}
