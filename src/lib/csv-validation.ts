/**
 * Client-side CSV row validator for the bulk importer. Returns per-row,
 * per-column error messages plus a serializable failure payload that can
 * be re-run or downloaded as an error report.
 */

export type CsvMode = "products" | "categories";
export type RowErrors = Record<string, string>;
export type ValidatedRow = {
  index: number; // 0-based index in the parsed rows
  raw: Record<string, string>;
  errors: RowErrors;
};

const REQUIRED: Record<CsvMode, string[]> = {
  products: ["slug", "name"],
  categories: ["slug", "name"],
};

const NUMERIC: Record<CsvMode, string[]> = {
  products: ["price_per_unit", "mrp", "discount_price", "base_weight_grams", "stock", "sort_order"],
  categories: ["sort_order"],
};

const BOOLISH: Record<CsvMode, string[]> = {
  products: ["is_organic", "is_active", "is_featured", "is_bestseller", "is_seasonal"],
  categories: ["is_active"],
};

const URLISH: Record<CsvMode, string[]> = {
  products: ["image_url"],
  categories: ["hero_image_url"],
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isBoolLike(v: string): boolean {
  const s = v.trim().toLowerCase();
  return ["true", "false", "yes", "no", "y", "n", "1", "0"].includes(s);
}

function isUrlLike(v: string): boolean {
  const s = v.trim();
  if (!s) return true;
  try {
    new URL(s);
    return true;
  } catch {
    return /^\//.test(s);
  }
}

export function validateRows(
  rows: Record<string, string>[],
  mode: CsvMode,
  ctx: { knownCategorySlugs?: Set<string> } = {},
): ValidatedRow[] {
  const seenSlugs = new Map<string, number>();
  return rows.map((raw, index) => {
    const errors: RowErrors = {};
    for (const col of REQUIRED[mode]) {
      const v = (raw[col] ?? "").trim();
      if (!v) errors[col] = `${col} is required`;
    }
    const slug = (raw.slug ?? "").trim();
    if (slug && !SLUG_RE.test(slug)) {
      errors.slug = "slug must be lowercase letters, numbers, and dashes";
    }
    if (slug) {
      const prev = seenSlugs.get(slug);
      if (prev !== undefined) errors.slug = `duplicate slug in file (also on row ${prev + 2})`;
      else seenSlugs.set(slug, index);
    }
    for (const col of NUMERIC[mode]) {
      const v = (raw[col] ?? "").trim();
      if (v && !Number.isFinite(Number(v))) errors[col] = `${col} must be a number`;
    }
    for (const col of BOOLISH[mode]) {
      const v = (raw[col] ?? "").trim();
      if (v && !isBoolLike(v)) errors[col] = `${col} must be true/false/yes/no/1/0`;
    }
    for (const col of URLISH[mode]) {
      const v = (raw[col] ?? "").trim();
      if (v && !isUrlLike(v)) errors[col] = `${col} must be a valid URL`;
    }
    if (mode === "products") {
      const cat = (raw.category_slug ?? "").trim();
      if (cat && ctx.knownCategorySlugs && !ctx.knownCategorySlugs.has(cat)) {
        errors.category_slug = `unknown category_slug: ${cat}`;
      }
      const price = Number(raw.price_per_unit ?? 0);
      if (Number.isFinite(price) && price < 0) errors.price_per_unit = "price cannot be negative";
    }
    return { index, raw, errors };
  });
}

/** Build a CSV that mirrors the source plus an `_error` column. */
export function buildErrorReport(
  rows: Record<string, string>[],
  failed: { index: number; message: string }[],
): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const errMap = new Map(failed.map((f) => [f.index, f.message]));
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const head = [...headers, "_error"].join(",");
  const body = failed.map(({ index }) => {
    const r = rows[index] ?? {};
    const cells = headers.map((h) => esc(String(r[h] ?? "")));
    cells.push(esc(errMap.get(index) ?? ""));
    return cells.join(",");
  });
  return [head, ...body].join("\n");
}

export function downloadCsv(name: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
