// Types + helpers + a mutable in-memory cache of the product / category
// catalog. The cache is populated by `hydrateCatalog()` from the CMS
// (Supabase) at app boot — see <CatalogHydrator/> in src/routes/__root.tsx.
// Consumers keep the same synchronous API (PRODUCTS, CATEGORIES,
// getProduct, searchProducts, BESTSELLERS, SEASONAL_PICKS, …) so no page
// or component needed to change when we moved to database-backed content.
import type { DbProduct, DbCategory, PublicCatalog } from "@/lib/catalog.functions";

// Vite resolves bundled asset URLs at build time. DB rows store the source
// path (`/src/assets/products/tuscan-kale.jpg`); we map that back to the
// hashed production URL here. Falls back to the raw string when the asset
// isn't bundled (external URLs uploaded via the CMS).
const PRODUCT_IMG_MAP = import.meta.glob("/src/assets/products/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
const CATEGORY_IMG_MAP = import.meta.glob("/src/assets/categories/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

function resolveImage(path: string | null | undefined, map: Record<string, string>): string {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  return map[path] ?? path;
}

export type Nutrient = { label: string; value: number; unit: string };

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
export const productsByCategory = (slug: string) =>
  PRODUCTS.filter((p) => p.category === slug);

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
  const ratio = grams / product.defaultWeight;
  return Math.round(product.price * ratio);
}

export function basePriceINR(product: Product): number {
  return Math.round(product.price);
}

export function formatINR(rupees: number): string {
  return `₹${Math.round(rupees).toLocaleString("en-IN")}`;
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

function rebuildSearchIndex() {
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
      haystack: `${nameLc} ${p.tagline.toLowerCase()} ${p.description.toLowerCase()} ${categoryLc} ${categoryNameLc}`,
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
  return [...nameHits, ...catHits, ...descHits].slice(0, limit);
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
    image: resolveImage(c.hero_image_url, CATEGORY_IMG_MAP),
  };
}

function mapDbProduct(p: DbProduct, cats: DbCategory[]): Product {
  const cat = cats.find((c) => c.id === p.category_id);
  const weights = safeArray<number>(p.weights);
  return {
    slug: p.slug,
    name: p.name,
    tagline: p.tagline ?? p.short_description ?? "",
    description: p.description ?? "",
    category: cat?.slug ?? "essentials",
    price: Number(p.price_per_unit) || 0,
    defaultWeight: p.base_weight_grams ?? 250,
    weights: weights.length ? weights : [p.base_weight_grams ?? 250],
    unit: p.unit ?? undefined,
    emoji: p.emoji ?? "🥬",
    image: resolveImage(p.image_url, PRODUCT_IMG_MAP),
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
  };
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

