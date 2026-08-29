// Server-only catalogue integrity auditor.
//
// Verifies, for every product and category record, that:
//   • an image reference exists at all
//   • bundled `/src/assets/...` references still resolve to a built asset
//   • remote/storage URLs actually respond with an image
//   • Supabase Storage URLs point at an object that really exists
//   • records are not duplicated (slug, sku, shared image)
//   • products are findable by the storefront search index
//
// Nothing here "repairs" data silently — it reports, so broken rows stay
// visible until an admin fixes them.
import { isBundledAsset } from "./asset-url";

export type IssueKind =
  | "missing_image"
  | "unresolved_asset"
  | "broken_url"
  | "not_an_image"
  | "missing_storage_object"
  | "duplicate_image"
  | "duplicate_slug"
  | "duplicate_sku"
  | "unsearchable"
  | "missing_category";

export type CatalogIssue = {
  entity: "product" | "category";
  recordId: string;
  slug: string;
  name: string;
  kind: IssueKind;
  severity: "error" | "warning";
  field: string;
  message: string;
  detail?: string;
};

export type CatalogAuditReport = {
  generatedAt: string;
  checkedProducts: number;
  checkedCategories: number;
  issues: CatalogIssue[];
  errorCount: number;
  warningCount: number;
};

const FETCH_TIMEOUT_MS = 8_000;
const CONCURRENCY = 8;

/** Parse a Supabase Storage public/sign URL into bucket + object path. */
export function parseStoragePath(url: string): { bucket: string; path: string } | null {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+)$/);
    if (!m) return null;
    return { bucket: decodeURIComponent(m[1]), path: decodeURIComponent(m[2].split("?")[0]) };
  } catch {
    return null;
  }
}

type UrlProbe = { ok: boolean; status?: number; contentType?: string; error?: string };

async function probeUrl(url: string): Promise<UrlProbe> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    let res = await fetch(url, { method: "HEAD", signal: controller.signal, redirect: "follow" });
    // Some CDNs reject HEAD — retry with a ranged GET before calling it broken.
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: "GET",
        headers: { Range: "bytes=0-0" },
        signal: controller.signal,
        redirect: "follow",
      });
    }
    return {
      ok: res.ok || res.status === 206,
      status: res.status,
      contentType: res.headers.get("content-type") ?? undefined,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(timer);
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

type AdminClient = Awaited<
  typeof import("@/integrations/supabase/client.server")
>["supabaseAdmin"];

/** Verify one image reference. Returns the issues found for that field. */
export async function auditImageRef(
  admin: AdminClient,
  ref: {
    entity: "product" | "category";
    recordId: string;
    slug: string;
    name: string;
    field: string;
    url: string | null | undefined;
  },
): Promise<CatalogIssue[]> {
  const base = {
    entity: ref.entity,
    recordId: ref.recordId,
    slug: ref.slug,
    name: ref.name,
    field: ref.field,
  } as const;
  const url = (ref.url ?? "").trim();

  if (!url) {
    return [
      {
        ...base,
        kind: "missing_image",
        severity: "error",
        message: "No image is set on this record.",
      },
    ];
  }

  if (url.startsWith("/src/assets/")) {
    return isBundledAsset(url)
      ? []
      : [
          {
            ...base,
            kind: "unresolved_asset",
            severity: "error",
            message: "Bundled asset path does not exist in the build.",
            detail: url,
          },
        ];
  }

  if (url.startsWith("data:image/")) return [];

  if (!/^https?:\/\//i.test(url)) {
    return [
      {
        ...base,
        kind: "broken_url",
        severity: "error",
        message: "Image reference is not a usable URL.",
        detail: url,
      },
    ];
  }

  const issues: CatalogIssue[] = [];
  const storage = parseStoragePath(url);
  if (storage) {
    const dir = storage.path.includes("/")
      ? storage.path.slice(0, storage.path.lastIndexOf("/"))
      : "";
    const file = storage.path.slice(storage.path.lastIndexOf("/") + 1);
    const { data, error } = await admin.storage
      .from(storage.bucket)
      .list(dir, { search: file, limit: 100 });
    const exists = !error && (data ?? []).some((o) => o.name === file);
    if (!exists) {
      issues.push({
        ...base,
        kind: "missing_storage_object",
        severity: "error",
        message: "Database points at a storage file that no longer exists.",
        detail: `${storage.bucket}/${storage.path}`,
      });
      return issues;
    }
  }

  const probe = await probeUrl(url);
  if (!probe.ok) {
    issues.push({
      ...base,
      kind: "broken_url",
      severity: "error",
      message: `Image URL did not load (${probe.status ?? probe.error ?? "no response"}).`,
      detail: url,
    });
  } else if (probe.contentType && !/^image\//i.test(probe.contentType)) {
    issues.push({
      ...base,
      kind: "not_an_image",
      severity: "error",
      message: `URL responded with "${probe.contentType}" instead of an image.`,
      detail: url,
    });
  }
  return issues;
}

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  image_url: string | null;
  sku: string | null;
  tags: string[] | null;
  tagline: string | null;
  short_description: string | null;
  description: string | null;
  category_id: string | null;
  is_active: boolean;
};

type CategoryRow = {
  id: string;
  slug: string;
  name: string;
  hero_image_url: string | null;
  is_active: boolean;
};

/** Search-index parity check: mirrors rebuildSearchIndex() in veggie-data.ts. */
export function searchHaystackFor(p: ProductRow): string {
  return [p.name, p.tagline ?? p.short_description ?? "", p.description ?? "", ...(p.tags ?? [])]
    .join(" ")
    .trim()
    .toLowerCase();
}

export async function runCatalogAudit(options?: {
  productId?: string;
  activeOnly?: boolean;
}): Promise<CatalogAuditReport> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let productQuery = supabaseAdmin
    .from("products")
    .select(
      "id,slug,name,image_url,sku,tags,tagline,short_description,description,category_id,is_active",
    )
    .order("name");
  if (options?.productId) productQuery = productQuery.eq("id", options.productId);
  else if (options?.activeOnly) productQuery = productQuery.eq("is_active", true);

  const categoryQuery = supabaseAdmin
    .from("categories")
    .select("id,slug,name,hero_image_url,is_active")
    .order("name");

  const [productsRes, categoriesRes] = await Promise.all([
    productQuery,
    options?.productId ? Promise.resolve({ data: [], error: null }) : categoryQuery,
  ]);
  if (productsRes.error) throw productsRes.error;
  if (categoriesRes.error) throw categoriesRes.error;

  const products = (productsRes.data ?? []) as unknown as ProductRow[];
  const categories = (categoriesRes.data ?? []) as unknown as CategoryRow[];
  const issues: CatalogIssue[] = [];

  // ---- Image reachability -------------------------------------------------
  const imageChecks = [
    ...products.map((p) => ({
      entity: "product" as const,
      recordId: p.id,
      slug: p.slug,
      name: p.name,
      field: "image_url",
      url: p.image_url,
    })),
    ...categories.map((c) => ({
      entity: "category" as const,
      recordId: c.id,
      slug: c.slug,
      name: c.name,
      field: "hero_image_url",
      url: c.hero_image_url,
    })),
  ];
  const imageIssues = await mapLimit(imageChecks, CONCURRENCY, (ref) =>
    auditImageRef(supabaseAdmin, ref),
  );
  issues.push(...imageIssues.flat());

  // ---- Duplicates ---------------------------------------------------------
  const bySlug = new Map<string, ProductRow[]>();
  const bySku = new Map<string, ProductRow[]>();
  const byImage = new Map<string, ProductRow[]>();
  for (const p of products) {
    if (!p.is_active) continue;
    bySlug.set(p.slug, [...(bySlug.get(p.slug) ?? []), p]);
    const sku = (p.sku ?? "").trim();
    if (sku) bySku.set(sku, [...(bySku.get(sku) ?? []), p]);
    const img = (p.image_url ?? "").trim();
    if (img) byImage.set(img, [...(byImage.get(img) ?? []), p]);
  }
  const pushDup = (
    map: Map<string, ProductRow[]>,
    kind: IssueKind,
    field: string,
    label: string,
    severity: "error" | "warning",
  ) => {
    for (const [value, rows] of map) {
      if (rows.length < 2) continue;
      for (const p of rows) {
        issues.push({
          entity: "product",
          recordId: p.id,
          slug: p.slug,
          name: p.name,
          kind,
          severity,
          field,
          message: `${label} is shared with ${rows.length - 1} other active product${rows.length > 2 ? "s" : ""}.`,
          detail: `${value} → ${rows.map((r) => r.slug).join(", ")}`,
        });
      }
    }
  };
  pushDup(bySlug, "duplicate_slug", "slug", "Slug", "error");
  pushDup(bySku, "duplicate_sku", "sku", "SKU", "error");
  pushDup(byImage, "duplicate_image", "image_url", "Image", "warning");

  // ---- Searchability + category wiring -----------------------------------
  const categoryIds = new Set(categories.map((c) => c.id));
  for (const p of products) {
    if (!p.is_active) continue;
    const haystack = searchHaystackFor(p);
    const hasKeywords = (p.tags ?? []).length > 0;
    const hasCopy = Boolean((p.tagline ?? p.short_description ?? "").trim() || p.description?.trim());
    if (!haystack || (!hasKeywords && !hasCopy)) {
      issues.push({
        entity: "product",
        recordId: p.id,
        slug: p.slug,
        name: p.name,
        kind: "unsearchable",
        severity: "warning",
        field: "tags",
        message: "Only the product name is indexed — add a tagline, description or search keywords.",
      });
    }
    if (!p.category_id || (categoryIds.size > 0 && !categoryIds.has(p.category_id))) {
      issues.push({
        entity: "product",
        recordId: p.id,
        slug: p.slug,
        name: p.name,
        kind: "missing_category",
        severity: "error",
        field: "category_id",
        message: "Product is not linked to an existing category.",
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    checkedProducts: products.length,
    checkedCategories: categories.length,
    issues,
    errorCount: issues.filter((i) => i.severity === "error").length,
    warningCount: issues.filter((i) => i.severity === "warning").length,
  };
}
