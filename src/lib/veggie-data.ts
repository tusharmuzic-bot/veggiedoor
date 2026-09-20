// Types + helpers + a mutable in-memory cache of the product / category
// catalog. The cache is populated by `hydrateCatalog()` from the CMS
// (Supabase) at app boot — see <CatalogHydrator/> in src/routes/__root.tsx.
// Consumers keep the same synchronous API (PRODUCTS, CATEGORIES,
// getProduct, searchProducts, BESTSELLERS, SEASONAL_PICKS, …) so no page
// or component needed to change when we moved to database-backed content.
import type { DbProduct, DbCategory, PublicCatalog } from "@/lib/catalog.functions";
import { resolveAssetUrl } from "@/lib/asset-url";
import { computePriceForGrams } from "@/lib/price-for-grams";
import { formatINR as formatMoneyINR } from "@/lib/utils";

export type Nutrient = { label: string; value: number; unit: string };

export type PricingMode = "variants" | "per_kg" | "per_gram" | "per_unit";
export type WeightVariant = { grams: number; price: number; label?: string };

export type Product = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  price: number;
  defaultWeight: number;
  weights: number[];
  unit?: string;
  // ---- Flexible pricing (V2) ----
  pricingMode: PricingMode;
  pricePerKg?: number;
  pricePerGram?: number;
  pricePerUnit?: number;
  minQtyG: number;
  maxQtyG: number;
  defaultQtyG: number;
  stepG: number;
  weightVariants: WeightVariant[];
  allowCustomQty: boolean;
  unitLabel?: string;
  /** Total available grams, derived from db stock × defaultQtyG. */
  stockG: number;
  /** Units in stock as tracked in the CMS. */
  stockUnits: number;
  emoji: string;
  image: string;
  color: string;
  origin: string;
  shelfLife: string;
  storage: string;
  organic?: boolean;
  bestSeller?: boolean;
  seasonal?: boolean;
  rating: number;
  reviews: number;
  nutrition: Nutrient[];
  benefits: string[];
  cookingTips: string[];
  /** Alternate names / keywords used by search (e.g. "baingan", "eggplant"). */
  tags?: string[];
};

export type Category = {
  slug: string;
  name: string;
  short: string;
  emoji: string;
  gradient: string;
  image?: string;
};

// Live, mutable arrays — filled by hydrateCatalog(). They stay referentially
// stable across hydrations so React components with cached refs still work.
export const CATEGORIES: Category[] = [];
export const PRODUCTS: Product[] = [];
export const BESTSELLERS: Product[] = [];
export const SEASONAL_PICKS: Product[] = [];

// ----------------------------------------------------------------------------
// Lookups
// ----------------------------------------------------------------------------

export const getProduct = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const getCategory = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const productsByCategory = (slug: string) => PRODUCTS.filter((p) => p.category === slug);

// ----------------------------------------------------------------------------
// Formatting / pricing helpers
// ----------------------------------------------------------------------------

export function scaleNutrition(nutrition: Nutrient[], grams: number): Nutrient[] {
  const factor = grams / 100;
  return nutrition.map((nutrient) => ({
    ...nutrient,
    value: Math.round(nutrient.value * factor * 10) / 10,
  }));
}

export function formatWeight(g: number): string {
  return g >= 1000 ? `${g / 1000}kg` : `${g}g`;
}

// Legacy USD-ish base price scaled to rupees for the older seed data,
// preserved so existing components continue to display consistent totals.
export const INR_RATE = 82;

export function priceFor(product: Product, grams: number): number {
  return priceForGrams(product, grams);
}

/**
 * Canonical price calculator. Honours the CMS-configured `pricingMode`:
 *  - variants → look up exact grams in weightVariants (linear interp fallback)
 *  - per_kg / per_gram → linear on the configured unit price
 *  - per_unit → treat product as a countable item; grams collapses to 1 unit
 * Falls back to the legacy ratio math so any unmigrated seed row still works.
 */
export function priceForGrams(product: Product, grams: number): number {
  // Delegates to the shared pure helper so the server's authoritative
  // recompute in checkout.functions.ts uses the exact same math.
  return computePriceForGrams(
    {
      pricingMode: product.pricingMode,
      pricePerKg: product.pricePerKg,
      pricePerGram: product.pricePerGram,
      pricePerUnit: product.pricePerUnit,
      weightVariants: product.weightVariants,
      legacyPricePerUnit: product.price,
      legacyBaseWeightGrams: product.defaultWeight,
    },
    grams,
  );
}

/** Savings vs the notional per-kg base, used by the slider callout. */
export function savingsAt(product: Product, grams: number): number {
  if (!product.pricePerKg) return 0;
  const baseline = (product.pricePerKg * grams) / 1000;
  const actual = priceForGrams(product, grams);
  return Math.max(0, Math.round(baseline - actual));
}

export function basePriceINR(product: Product): number {
  return Math.round(product.price);
}

export function formatINR(rupees: number): string {
  return formatMoneyINR(rupees);
}

export const FREE_DELIVERY_THRESHOLD = 499;
export const DELIVERY_FEE = 39;

// ----------------------------------------------------------------------------
// Search — rebuilt from the current PRODUCTS/CATEGORIES arrays after each
// hydration so admins editing content in the CMS see search results update
// without a page reload.
// ----------------------------------------------------------------------------

export type ProductMatchField = "name" | "category" | "description";
export type ProductSearchHit = { product: Product; matchedIn: ProductMatchField };

type SearchEntry = {
  product: Product;
  nameLc: string;
  categoryLc: string;
  categoryNameLc: string;
  haystack: string;
};

let SEARCH_INDEX: SearchEntry[] = [];

// Small LRU-ish cache so repeated / incremental typing ("to", "tom", "toma")
// does not re-scan the whole catalogue on every keystroke. Cleared whenever
// the catalogue is re-hydrated so results can never go stale.
const SEARCH_CACHE = new Map<string, ProductSearchHit[]>();
const SEARCH_CACHE_MAX = 120;

function cacheGet(key: string): ProductSearchHit[] | undefined {
  const hit = SEARCH_CACHE.get(key);
  if (!hit) return undefined;
  // Refresh recency.
  SEARCH_CACHE.delete(key);
  SEARCH_CACHE.set(key, hit);
  return hit;
}

function cacheSet(key: string, value: ProductSearchHit[]) {
  SEARCH_CACHE.set(key, value);
  if (SEARCH_CACHE.size > SEARCH_CACHE_MAX) {
    const oldest = SEARCH_CACHE.keys().next().value;
    if (oldest !== undefined) SEARCH_CACHE.delete(oldest);
  }
}

function rebuildSearchIndex() {
  SEARCH_CACHE.clear();
  SEARCH_INDEX = PRODUCTS.map((p) => {
    const cat = CATEGORIES.find((c) => c.slug === p.category);
    const nameLc = p.name.toLowerCase();
    const categoryLc = p.category.toLowerCase();
    const categoryNameLc = (cat?.name ?? "").toLowerCase();
    return {
      product: p,
      nameLc,
      categoryLc,
      categoryNameLc,
      haystack: `${nameLc} ${p.tagline.toLowerCase()} ${p.description.toLowerCase()} ${categoryLc} ${categoryNameLc} ${(p.tags ?? []).join(" ").toLowerCase()}`,
    };
  });
}

export function searchProducts(query: string): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: Product[] = [];
  for (let i = 0; i < SEARCH_INDEX.length && out.length < 8; i++) {
    if (SEARCH_INDEX[i].haystack.includes(q)) out.push(SEARCH_INDEX[i].product);
  }
  return out;
}

export function searchProductsRanked(query: string, limit = 8): ProductSearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const key = `${limit}:${q}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const nameHits: ProductSearchHit[] = [];
  const catHits: ProductSearchHit[] = [];
  const descHits: ProductSearchHit[] = [];
  for (const entry of SEARCH_INDEX) {
    if (entry.nameLc.includes(q)) {
      nameHits.push({ product: entry.product, matchedIn: "name" });
      continue;
    }
    if (entry.categoryLc.includes(q) || entry.categoryNameLc.includes(q)) {
      catHits.push({ product: entry.product, matchedIn: "category" });
      continue;
    }
    if (entry.haystack.includes(q)) {
      descHits.push({ product: entry.product, matchedIn: "description" });
    }
  }
  const out = [...nameHits, ...catHits, ...descHits].slice(0, limit);
  cacheSet(key, out);
  return out;
}

// ----------------------------------------------------------------------------
// Hydration — mapping DB rows into the legacy Product / Category shape.
// ----------------------------------------------------------------------------

function safeArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function mapDbCategory(c: DbCategory): Category {
  return {
    slug: c.slug,
    name: c.name,
    short: c.short_description ?? c.description ?? "",
    emoji: c.emoji ?? "🥬",
    gradient: c.gradient ?? "from-emerald-100 to-lime-100",
    image: resolveAssetUrl(c.hero_image_url),
  };
}

function mapDbProduct(p: DbProduct, cats: DbCategory[]): Product {
  const cat = cats.find((c) => c.id === p.category_id);
  const weights = safeArray<number>(p.weights);
  // The extended pricing columns are added via migration but not yet reflected
  // in the generated Database types — read them defensively.
  const px = p as unknown as Record<string, unknown>;
  const pricingMode = (px.pricing_mode as PricingMode) ?? "variants";
  const pricePerKg = numOrUndef(px.price_per_kg);
  const pricePerGram = numOrUndef(px.price_per_gram);
  const pricePerUnit = numOrUndef(px.price_per_unit_each);
  const rawVariants = Array.isArray(px.weight_variants) ? (px.weight_variants as unknown[]) : [];
  const weightVariants: WeightVariant[] = [];
  for (const v of rawVariants) {
    const o = v as Record<string, unknown>;
    const grams = Number(o.grams);
    const price = Number(o.price);
    if (!Number.isFinite(grams) || !Number.isFinite(price)) continue;
    const wv: WeightVariant = { grams, price };
    if (typeof o.label === "string") wv.label = o.label;
    weightVariants.push(wv);
  }
  const baseWeight = p.base_weight_grams ?? 250;
  return {
    slug: p.slug,
    name: p.name,
    tagline: p.tagline ?? p.short_description ?? "",
    description: p.description ?? "",
    category: cat?.slug ?? "essentials",
    price: Number(p.price_per_unit) || 0,
    defaultWeight: baseWeight,
    weights: weights.length ? weights : weightVariants.map((v) => v.grams).slice() || [baseWeight],
    unit: p.unit ?? undefined,
    pricingMode,
    pricePerKg,
    pricePerGram,
    pricePerUnit,
    minQtyG: numOrUndef(px.min_qty_g) ?? 100,
    maxQtyG: numOrUndef(px.max_qty_g) ?? 5000,
    defaultQtyG: numOrUndef(px.default_qty_g) ?? baseWeight,
    stepG: numOrUndef(px.step_g) ?? 50,
    weightVariants,
    allowCustomQty: px.allow_custom_qty !== false,
    unitLabel: typeof px.unit_label === "string" ? px.unit_label : undefined,
    stockUnits: Math.max(0, Number(p.stock ?? 0)),
    stockG: Math.max(0, Number(p.stock ?? 0)) * (numOrUndef(px.default_qty_g) ?? baseWeight),
    emoji: p.emoji ?? "🥬",
    image: resolveAssetUrl(p.image_url),
    color: p.color_gradient ?? "from-emerald-50 to-lime-50",
    origin: p.origin ?? "",
    shelfLife: p.shelf_life ?? "",
    storage: p.storage_tips ?? "",
    organic: p.is_organic ?? false,
    bestSeller: p.is_bestseller ?? false,
    seasonal: p.is_seasonal ?? false,
    rating: Number(p.rating ?? 0) || 0,
    reviews: p.reviews_count ?? 0,
    nutrition: safeArray<Nutrient>(p.nutrition),
    benefits: safeArray<string>(p.benefits),
    cookingTips: safeArray<string>(p.cooking_tips_list),
    tags: safeArray<string>(p.tags),
  };
}

function numOrUndef(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

let _hydrated = false;

export function isCatalogHydrated() {
  return _hydrated;
}

export function hydrateCatalog(payload: PublicCatalog) {
  const nextCategories = payload.categories.map(mapDbCategory);
  const nextProducts = payload.products.map((p) => mapDbProduct(p, payload.categories));

  CATEGORIES.length = 0;
  CATEGORIES.push(...nextCategories);

  PRODUCTS.length = 0;
  PRODUCTS.push(...nextProducts);

  BESTSELLERS.length = 0;
  BESTSELLERS.push(...PRODUCTS.filter((p) => p.bestSeller).slice(0, 8));

  SEASONAL_PICKS.length = 0;
  SEASONAL_PICKS.push(...PRODUCTS.filter((p) => p.seasonal).slice(0, 4));

  rebuildSearchIndex();
  _hydrated = true;
}
