// Server-authoritative recompute of checkout totals so the amount the
// user sees on the basket / checkout screen matches what gets persisted.
// Prices come from the products table (never the client), and the
// coupon + fee + tax math runs through the shared pricing module.
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { computeTotals, normalizeCoupon, type OrderTotals } from "@/lib/pricing";

type LineInput = { slug: string; weightGrams: number; qty: number };
type Input = { items: LineInput[]; couponCode: string | null };

export type ServerTotals = OrderTotals & {
  itemBreakdown: Array<{ slug: string; unitPrice: number; lineTotal: number; weightGrams: number; qty: number }>;
  couponRejected: boolean;
};

function makeClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function validate(input: unknown): Input {
  if (!input || typeof input !== "object") throw new Error("Invalid input");
  const raw = input as { items?: unknown; couponCode?: unknown };
  if (!Array.isArray(raw.items)) throw new Error("items must be an array");
  const items: LineInput[] = raw.items.map((r, i) => {
    if (!r || typeof r !== "object") throw new Error(`items[${i}] invalid`);
    const it = r as Record<string, unknown>;
    const slug = typeof it.slug === "string" ? it.slug : "";
    const weightGrams = Number(it.weightGrams);
    const qty = Number(it.qty);
    if (!slug) throw new Error(`items[${i}].slug required`);
    if (!Number.isFinite(weightGrams) || weightGrams <= 0) throw new Error(`items[${i}].weightGrams invalid`);
    if (!Number.isFinite(qty) || qty <= 0) throw new Error(`items[${i}].qty invalid`);
    return { slug, weightGrams: Math.round(weightGrams), qty: Math.round(qty) };
  });
  const couponCode = typeof raw.couponCode === "string" ? raw.couponCode : null;
  return { items, couponCode };
}

export const computeOrderTotals = createServerFn({ method: "POST" })
  .inputValidator(validate)
  .handler(async ({ data }): Promise<ServerTotals> => {
    if (data.items.length === 0) {
      return {
        ...computeTotals(0, null),
        itemBreakdown: [],
        couponRejected: !!data.couponCode && !normalizeCoupon(data.couponCode),
      };
    }

    const supabase = makeClient();
    const slugs = Array.from(new Set(data.items.map((i) => i.slug)));
    const { data: rows, error } = await supabase
      .from("products")
      .select("slug, price_per_unit, discount_price, base_weight_grams, is_active, pricing_mode, price_per_kg, price_per_gram, price_per_unit_each, weight_variants")
      .in("slug", slugs);
    if (error) throw new Error(error.message);
    const bySlug = new Map((rows ?? []).map((r) => [r.slug, r]));

    let subtotal = 0;
    const itemBreakdown: ServerTotals["itemBreakdown"] = [];
    for (const i of data.items) {
      const p = bySlug.get(i.slug);
      if (!p || p.is_active === false) throw new Error(`Product "${i.slug}" is not available`);
      const unitPrice = priceForGramsServer(p, i.weightGrams);
      const lineTotal = Math.round(unitPrice * i.qty * 100) / 100;
      subtotal += lineTotal;
      itemBreakdown.push({ slug: i.slug, unitPrice, lineTotal, weightGrams: i.weightGrams, qty: i.qty });
    }

    const normalized = normalizeCoupon(data.couponCode);
    const totals = computeTotals(subtotal, normalized);
    return {
      ...totals,
      itemBreakdown,
      couponRejected: !!data.couponCode && !normalized,
    };
  });

// Mirror of the client's `priceForGrams` in src/lib/veggie-data.ts so the
// server-authoritative total always matches the on-screen basket total.
// If the two ever diverge, checkout blocks the customer on every attempt.
function priceForGramsServer(p: Record<string, unknown>, grams: number): number {
  const g = Math.max(1, Math.round(grams));
  const mode = (p.pricing_mode as string | null) ?? "variants";
  const pricePerKg = numOrNull(p.price_per_kg);
  const pricePerGram = numOrNull(p.price_per_gram);
  const pricePerUnitEach = numOrNull(p.price_per_unit_each);
  const rawVariants = Array.isArray(p.weight_variants) ? (p.weight_variants as unknown[]) : [];
  const variants: Array<{ grams: number; price: number }> = [];
  for (const v of rawVariants) {
    const o = v as Record<string, unknown>;
    const vg = Number(o.grams);
    const vp = Number(o.price);
    if (Number.isFinite(vg) && Number.isFinite(vp)) variants.push({ grams: vg, price: vp });
  }

  if (mode === "per_kg" && pricePerKg != null) return Math.round((pricePerKg * g) / 1000);
  if (mode === "per_gram" && pricePerGram != null) return Math.round(pricePerGram * g);
  if (mode === "per_unit" && pricePerUnitEach != null) return Math.round(pricePerUnitEach);
  if (mode === "variants" && variants.length > 0) {
    const exact = variants.find((v) => v.grams === g);
    if (exact) return Math.round(exact.price);
    const sorted = [...variants].sort((a, b) => a.grams - b.grams);
    const anchor = sorted.find((v) => v.grams >= g) ?? sorted[sorted.length - 1];
    return Math.round((anchor.price / anchor.grams) * g);
  }
  // Legacy fallback — matches client which uses price_per_unit (ignores discount_price).
  const base = Number(p.price_per_unit ?? 0);
  const bwg = Math.max(Number(p.base_weight_grams ?? 1000), 1);
  return Math.round((base * g) / bwg);
}

function numOrNull(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}