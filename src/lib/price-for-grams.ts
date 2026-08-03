// Single source of truth for "how many rupees for N grams of this product".
//
// The client (basket / product page) and the server (authoritative
// checkout recompute) both need to answer this identically — any drift
// between the two shows up as the amber "Your basket total has changed"
// banner on /checkout even when nothing actually changed. This module is
// intentionally dependency-free (no React / DOM / Supabase) so it can be
// imported from a server function.

export type PricingMode = "variants" | "per_kg" | "per_gram" | "per_unit";

export type PricingSpec = {
  pricingMode: PricingMode;
  pricePerKg?: number | null;
  pricePerGram?: number | null;
  pricePerUnit?: number | null;
  weightVariants?: Array<{ grams: number; price: number }> | null;
  /** Legacy fallback — used when none of the mode-specific fields are set. */
  legacyPricePerUnit?: number | null;
  legacyBaseWeightGrams?: number | null;
};

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function computePriceForGrams(spec: PricingSpec, grams: number): number {
  const g = Math.max(1, Math.round(grams));
  const mode = spec.pricingMode;
  const perKg = num(spec.pricePerKg);
  const perGram = num(spec.pricePerGram);
  const perUnit = num(spec.pricePerUnit);
  const variants = (spec.weightVariants ?? [])
    .map((v) => ({ grams: num(v.grams), price: num(v.price) }))
    .filter((v): v is { grams: number; price: number } => v.grams != null && v.price != null);

  if (mode === "per_kg" && perKg != null) return Math.round((perKg * g) / 1000);
  if (mode === "per_gram" && perGram != null) return Math.round(perGram * g);
  if (mode === "per_unit" && perUnit != null) return Math.round(perUnit);
  if (mode === "variants" && variants.length > 0) {
    const exact = variants.find((v) => v.grams === g);
    if (exact) return Math.round(exact.price);
    const sorted = [...variants].sort((a, b) => a.grams - b.grams);
    const anchor = sorted.find((v) => v.grams >= g) ?? sorted[sorted.length - 1];
    return Math.round((anchor.price / anchor.grams) * g);
  }

  const legacyBase = num(spec.legacyPricePerUnit) ?? 0;
  const bwg = Math.max(num(spec.legacyBaseWeightGrams) ?? 1000, 1);
  return Math.round((legacyBase * g) / bwg);
}

/** Normalize a raw DB `products` row into a PricingSpec. */
export function pricingSpecFromDbRow(row: Record<string, unknown>): PricingSpec {
  const rawVariants = Array.isArray(row.weight_variants) ? (row.weight_variants as unknown[]) : [];
  const weightVariants: Array<{ grams: number; price: number }> = [];
  for (const v of rawVariants) {
    const o = v as Record<string, unknown>;
    const vg = Number(o.grams);
    const vp = Number(o.price);
    if (Number.isFinite(vg) && Number.isFinite(vp)) weightVariants.push({ grams: vg, price: vp });
  }
  return {
    pricingMode: ((row.pricing_mode as string | null) ?? "variants") as PricingMode,
    pricePerKg: num(row.price_per_kg),
    pricePerGram: num(row.price_per_gram),
    pricePerUnit: num(row.price_per_unit_each),
    weightVariants,
    legacyPricePerUnit: num(row.price_per_unit),
    legacyBaseWeightGrams: num(row.base_weight_grams),
  };
}
