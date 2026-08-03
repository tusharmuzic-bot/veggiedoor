import { supabase } from "@/integrations/supabase/client";

/**
 * Compares parsed CSV rows against the current database state and produces
 * an explicit plan the admin can review before committing anything. The
 * planner is a pure client-side simulation — it never writes.
 */
export type PlanOp = "insert" | "update" | "unchanged";

export type FieldChange = { field: string; from: unknown; to: unknown };

export type PlanRow = {
  index: number; // 0-based row index in the source parse
  slug: string;
  name: string;
  op: PlanOp;
  existingId?: string | null;
  changes: FieldChange[];
};

export type Plan = {
  mode: "products" | "categories";
  total: number;
  inserts: number;
  updates: number;
  unchanged: number;
  rows: PlanRow[];
};

function normalize(v: unknown): unknown {
  if (v === undefined || v === "") return null;
  return v;
}

function stringifyForDiff(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
}

function eq(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((x, i) => x === b[i]);
  return String(normalize(a) ?? "") === String(normalize(b) ?? "");
}

/**
 * Builds a plan for products or categories. Only compares fields that appear
 * in the payload; ignores server-managed fields like `id`, timestamps.
 */
export async function buildPlan(
  mode: "products" | "categories",
  payloadRows: { index: number; payload: Record<string, unknown> }[],
): Promise<Plan> {
  const slugs = payloadRows.map((r) => String(r.payload.slug ?? "")).filter(Boolean);
  const table = mode;
  const { data: existing } = await supabase
    .from(table)
    .select("*")
    .in("slug", slugs.length ? slugs : ["__none__"]);
  const bySlug = new Map<string, Record<string, unknown>>();
  (existing ?? []).forEach((row) =>
    bySlug.set(String((row as Record<string, unknown>).slug), row as Record<string, unknown>),
  );

  const rows: PlanRow[] = payloadRows.map(({ index, payload }) => {
    const slug = String(payload.slug ?? "");
    const name = String(payload.name ?? "");
    const prev = bySlug.get(slug);
    if (!prev) return { index, slug, name, op: "insert", changes: [], existingId: null };
    const changes: FieldChange[] = [];
    for (const [field, next] of Object.entries(payload)) {
      if (["id", "created_at", "updated_at", "published_at"].includes(field)) continue;
      const before = (prev as Record<string, unknown>)[field];
      if (!eq(before, next)) changes.push({ field, from: before ?? null, to: next ?? null });
    }
    return {
      index,
      slug,
      name,
      op: changes.length ? "update" : "unchanged",
      existingId: (prev as { id?: string }).id ?? null,
      changes,
    };
  });

  return {
    mode,
    total: rows.length,
    inserts: rows.filter((r) => r.op === "insert").length,
    updates: rows.filter((r) => r.op === "update").length,
    unchanged: rows.filter((r) => r.op === "unchanged").length,
    rows,
  };
}

export const fmtDiff = stringifyForDiff;
