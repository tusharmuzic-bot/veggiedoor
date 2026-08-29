// Image load telemetry + client-side verification helpers.
//
// Broken product/category imagery is a data problem, not a rendering problem,
// so we never swallow it: every failed image is reported to the error sink
// (public.error_events, visible in /admin/errors) with enough context to name
// the exact record — slug, entity and surface.

import { captureClientError } from "./client-error-reporting";

const reported = new Set<string>();

export type ImageFailureContext = {
  /** Where the image was rendered: "product-card", "cart", "checkout", … */
  surface?: string;
  entity?: "product" | "category" | "media" | "unknown";
  slug?: string;
  recordId?: string;
};

/** Report a broken image once per session per (url + surface). */
export function reportImageFailure(url: string, ctx: ImageFailureContext = {}): void {
  if (typeof window === "undefined" || !url) return;
  const key = `${url}::${ctx.surface ?? "unknown"}`;
  if (reported.has(key)) return;
  reported.add(key);

  void captureClientError(new Error(`Image failed to load: ${url}`), {
    mechanism: "image-load",
    context: {
      imageUrl: url,
      surface: ctx.surface ?? "unknown",
      entity: ctx.entity ?? "unknown",
      slug: ctx.slug,
      recordId: ctx.recordId,
      route: window.location.pathname,
    },
  });
}

/**
 * Resolve the audit metadata for a broken <img> by walking up to the nearest
 * element carrying `data-image-entity` / `data-image-slug`.
 */
export function contextFromElement(el: Element | null): ImageFailureContext {
  const host = el?.closest<HTMLElement>("[data-image-entity],[data-image-slug]");
  if (!host) return {};
  return {
    entity: (host.dataset.imageEntity as ImageFailureContext["entity"]) ?? "unknown",
    slug: host.dataset.imageSlug,
    surface: host.dataset.imageSurface,
  };
}

/** Client-side check that a URL really decodes as an image. */
export function verifyImageLoads(url: string, timeoutMs = 15_000): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(true);
  return new Promise((resolve) => {
    const img = new Image();
    const done = (ok: boolean) => {
      img.onload = null;
      img.onerror = null;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    img.onload = () => done(img.naturalWidth > 0);
    img.onerror = () => done(false);
    img.src = url;
  });
}
