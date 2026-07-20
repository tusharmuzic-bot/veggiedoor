import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { getProduct, type Product, priceForWeight } from "@/lib/veggie-data";

export type CartItem = {
  slug: string;
  weightGrams: number;
  qty: number;
};

type CartState = {
  items: CartItem[];
  add: (slug: string, weightGrams?: number, qty?: number) => void;
  remove: (slug: string, weightGrams: number) => void;
  setQty: (slug: string, weightGrams: number, qty: number) => void;
  clear: () => void;
  count: () => number;
  subtotal: () => number;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (slug, weightGrams, qty = 1) => {
        const product = getProduct(slug);
        if (!product) return;
        const w = weightGrams ?? product.defaultWeight;
        const items = [...get().items];
        const idx = items.findIndex((i) => i.slug === slug && i.weightGrams === w);
        if (idx >= 0) items[idx] = { ...items[idx], qty: items[idx].qty + qty };
        else items.push({ slug, weightGrams: w, qty });
        set({ items });
      },
      remove: (slug, weightGrams) =>
        set({ items: get().items.filter((i) => !(i.slug === slug && i.weightGrams === weightGrams)) }),
      setQty: (slug, weightGrams, qty) => {
        if (qty <= 0) return get().remove(slug, weightGrams);
        set({
          items: get().items.map((i) =>
            i.slug === slug && i.weightGrams === weightGrams ? { ...i, qty } : i,
          ),
        });
      },
      clear: () => set({ items: [] }),
      count: () => get().items.reduce((s, i) => s + i.qty, 0),
      subtotal: () =>
        get().items.reduce((s, i) => {
          const p = getProduct(i.slug);
          if (!p) return s;
          return s + priceForWeight(p, i.weightGrams) * i.qty;
        }, 0),
    }),
    { name: "veggiedoor:cart", storage: createJSONStorage(() => localStorage) },
  ),
);

type WishlistState = {
  slugs: string[];
  toggle: (slug: string) => void;
  has: (slug: string) => boolean;
  clear: () => void;
};

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      slugs: [],
      toggle: (slug) => {
        const has = get().slugs.includes(slug);
        set({ slugs: has ? get().slugs.filter((s) => s !== slug) : [...get().slugs, slug] });
      },
      has: (slug) => get().slugs.includes(slug),
      clear: () => set({ slugs: [] }),
    }),
    { name: "veggiedoor:wishlist", storage: createJSONStorage(() => localStorage) },
  ),
);

type Theme = "light" | "dark";
type ThemeState = {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
};

export const useTheme = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: "light",
      setTheme: (t) => {
        set({ theme: t });
        if (typeof document !== "undefined") document.documentElement.classList.toggle("dark", t === "dark");
      },
      toggle: () => get().setTheme(get().theme === "dark" ? "light" : "dark"),
    }),
    {
      name: "veggiedoor:theme",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (typeof document !== "undefined" && state) {
          document.documentElement.classList.toggle("dark", state.theme === "dark");
        }
      },
    },
  ),
);

export function totalOf(product: Product, weightGrams: number, qty: number) {
  return priceForWeight(product, weightGrams) * qty;
}