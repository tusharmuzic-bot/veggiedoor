import { supabase } from "@/integrations/supabase/client";
import type { CsvMode } from "@/lib/csv-validation";
import { logAdminAction } from "@/lib/admin-audit";

/**
 * Shared CSV-commit logic used by both the interactive Bulk Import screen
 * and the background import scheduler. Kept side-effect free apart from
 * the intended Supabase writes so callers can wrap it in progress panels,
 * background jobs, or scheduled runs without duplication.
 */

export type RowResult = { row: number; status: "ok" | "error"; slug?: string; message?: string };

function boolish(v: unknown): boolean | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const s = String(v).trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(s)) return true;
  if (["false", "0", "no", "n"].includes(s)) return false;
  return undefined;
}
function num(v: unknown): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}
function arr(v: unknown): string[] | undefined {
  if (!v) return undefined;
  const s = String(v).trim();
  if (!s) return undefined;
  return s
    .split(/[|;,]/)
    .map((x) => x.trim())
    .filter(Boolean);
}
function str(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  const s = String(v).trim();
  return s === "" ? undefined : s;
}

export function buildPayload(
  mode: CsvMode,
  r: Record<string, string>,
  catBySlug: Map<string, string>,
): Record<string, unknown> {
  if (mode === "products") {
    const catSlug = str(r.category_slug);
    const category_id = catSlug ? (catBySlug.get(catSlug) ?? null) : null;
    return {
      slug: str(r.slug),
      name: str(r.name),
      category_id,
      description: str(r.description) ?? null,
      short_description: str(r.short_description) ?? null,
      price_per_unit: num(r.price_per_unit) ?? 0,
      mrp: num(r.mrp) ?? null,
      discount_price: num(r.discount_price) ?? null,
      unit: str(r.unit) ?? "kg",
      base_weight_grams: num(r.base_weight_grams) ?? 500,
      stock: num(r.stock) ?? 0,
      sku: str(r.sku) ?? null,
      barcode: str(r.barcode) ?? null,
      is_organic: boolish(r.is_organic) ?? false,
      is_active: boolish(r.is_active) ?? true,
      is_featured: boolish(r.is_featured) ?? false,
      is_bestseller: boolish(r.is_bestseller) ?? false,
      is_seasonal: boolish(r.is_seasonal) ?? false,
      image_url: str(r.image_url) ?? null,
      gallery: arr(r.gallery) ?? null,
      tags: arr(r.tags) ?? null,
      origin: str(r.origin) ?? null,
      shelf_life: str(r.shelf_life) ?? null,
      emoji: str(r.emoji) ?? null,
      sort_order: num(r.sort_order) ?? 0,
    };
  }
  return {
    slug: str(r.slug),
    name: str(r.name),
    description: str(r.description) ?? null,
    short_description: str(r.short_description) ?? null,
    hero_image_url: str(r.hero_image_url) ?? null,
    emoji: str(r.emoji) ?? null,
    gradient: str(r.gradient) ?? null,
    sort_order: num(r.sort_order) ?? 0,
    is_active: boolish(r.is_active) ?? true,
  };
}

export async function fetchCategorySlugMap(): Promise<Map<string, string>> {
  const { data } = await supabase.from("categories").select("id,slug");
  return new Map((data ?? []).map((c) => [c.slug as string, c.id as string]));
}

export type CommitOptions = {
  fileName?: string | null;
  onRowDone?: (i: number, total: number) => void;
  signal?: AbortSignal;
};

/**
 * Runs the actual upserts, persists an `import_runs` row, and writes an
 * audit entry. Returns the per-row results.
 */
export async function commitRows(
  mode: CsvMode,
  rows: Record<string, string>[],
  opts: CommitOptions = {},
): Promise<RowResult[]> {
  const catBySlug = await fetchCategorySlugMap();
  const out: RowResult[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (opts.signal?.aborted) break;
    const r = rows[i];
    try {
      const slug = str(r.slug);
      const name = str(r.name);
      if (!slug || !name) throw new Error("slug and name are required");
      if (mode === "products") {
        const catSlug = str(r.category_slug);
        if (catSlug && !catBySlug.get(catSlug))
          throw new Error(`Unknown category_slug: ${catSlug}`);
        const payload = buildPayload("products", r, catBySlug);
        if ((payload as { is_active?: boolean }).is_active)
          (payload as Record<string, unknown>).published_at = new Date().toISOString();
        const { error } = await supabase
          .from("products")
          .upsert(payload as never, { onConflict: "slug" });
        if (error) throw error;
      } else {
        const payload = buildPayload("categories", r, catBySlug);
        const { error } = await supabase
          .from("categories")
          .upsert(payload as never, { onConflict: "slug" });
        if (error) throw error;
      }
      out.push({ row: i + 1, status: "ok", slug });
    } catch (e) {
      out.push({ row: i + 1, status: "error", message: e instanceof Error ? e.message : "Failed" });
    }
    opts.onRowDone?.(i + 1, rows.length);
  }
  const ok = out.filter((x) => x.status === "ok").length;
  const err = out.length - ok;
  const failedRows = out
    .filter((x) => x.status === "error")
    .map((x) => rows[x.row - 1])
    .filter(Boolean);
  const user = (await supabase.auth.getUser()).data.user;
  await supabase.from("import_runs" as never).insert({
    actor_id: user?.id ?? null,
    mode,
    file_name: opts.fileName ?? null,
    total: out.length,
    ok_count: ok,
    error_count: err,
    results: out,
    failed_rows: failedRows,
  } as never);
  await logAdminAction("import.run", mode, null, {
    total: out.length,
    ok,
    err,
    file: opts.fileName ?? null,
  });
  return out;
}
