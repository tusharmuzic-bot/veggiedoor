import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { getProduct, type Product, priceFor } from "@/lib/veggie-data";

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
        set({
          items: get().items.filter((i) => !(i.slug === slug && i.weightGrams === weightGrams)),
        }),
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
          return s + priceFor(p, i.weightGrams) * i.qty;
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

// -----------------------------------------------------------
// Save for later — items pulled out of the cart to keep for another day.
// -----------------------------------------------------------

export type SavedItem = { slug: string; weightGrams: number };

type SavedState = {
  items: SavedItem[];
  save: (slug: string, weightGrams: number) => void;
  restore: (slug: string, weightGrams: number) => void;
  remove: (slug: string, weightGrams: number) => void;
  has: (slug: string, weightGrams: number) => boolean;
};

export const useSaved = create<SavedState>()(
  persist(
    (set, get) => ({
      items: [],
      save: (slug, weightGrams) => {
        if (get().has(slug, weightGrams)) return;
        set({ items: [{ slug, weightGrams }, ...get().items] });
      },
      restore: (slug, weightGrams) =>
        set({
          items: get().items.filter((i) => !(i.slug === slug && i.weightGrams === weightGrams)),
        }),
      remove: (slug, weightGrams) =>
        set({
          items: get().items.filter((i) => !(i.slug === slug && i.weightGrams === weightGrams)),
        }),
      has: (slug, weightGrams) =>
        get().items.some((i) => i.slug === slug && i.weightGrams === weightGrams),
    }),
    { name: "veggiedoor:saved", storage: createJSONStorage(() => localStorage) },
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
        if (typeof document !== "undefined")
          document.documentElement.classList.toggle("dark", t === "dark");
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
  return priceFor(product, weightGrams) * qty;
}

// -----------------------------------------------------------
// Orders
// -----------------------------------------------------------

export type DeliveryMode = "instant" | "scheduled";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "out_for_delivery"
  | "arriving"
  | "delivered"
  | "cancelled";

export type Order = {
  id: string;
  createdAt: number;
  items: CartItem[];
  address: {
    name: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    pincode: string;
    latitude?: number;
    longitude?: number;
  };
  delivery: {
    mode: DeliveryMode;
    // For scheduled orders: ISO date + slot label; for instant: eta minutes.
    date?: string; // "YYYY-MM-DD"
    slot?: string; // e.g. "10:00 – 10:20 AM"
    etaMinutes?: number;
    cutoffAt?: number; // ms epoch; edits/cancel allowed before this
  };
  payment: {
    method: "razorpay" | "cod";
    reference?: string;
  };
  totals: {
    subtotal: number;
    delivery: number;
    platformFee?: number;
    taxes?: number;
    discount?: number;
    couponCode?: string | null;
    total: number;
  };
  status: OrderStatus;
  /** Timestamp (ms) each status was first entered, for the tracking timeline. */
  statusHistory?: Partial<Record<OrderStatus, number>>;
};

type OrdersState = {
  orders: Order[];
  place: (order: Order) => void;
  get: (id: string) => Order | undefined;
  cancel: (id: string) => void;
  reschedule: (id: string, date: string, slot: string) => void;
  advance: (id: string, status: OrderStatus) => void;
};

export const useOrders = create<OrdersState>()(
  persist(
    (set, g) => ({
      orders: [],
      place: (order) => {
        const stamped: Order = {
          ...order,
          statusHistory: { ...(order.statusHistory ?? {}), [order.status]: order.createdAt },
        };
        set({ orders: [stamped, ...g().orders] });
        void import("@/lib/order-realtime").then((m) =>
          m.broadcastOrderPatch(order.id, {
            status: order.status,
            delivery: order.delivery,
            statusHistory: stamped.statusHistory,
          }),
        );
      },
      get: (id) => g().orders.find((o) => o.id === id),
      cancel: (id) => {
        const now = Date.now();
        set({
          orders: g().orders.map((o) =>
            o.id === id
              ? {
                  ...o,
                  status: "cancelled" as OrderStatus,
                  statusHistory: { ...(o.statusHistory ?? {}), cancelled: now },
                }
              : o,
          ),
        });
        void import("@/lib/order-realtime").then((m) =>
          m.broadcastOrderPatch(id, { status: "cancelled", statusHistory: { cancelled: now } }),
        );
      },
      reschedule: (id, date, slot) => {
        set({
          orders: g().orders.map((o) =>
            o.id === id ? { ...o, delivery: { ...o.delivery, date, slot } } : o,
          ),
        });
        void import("@/lib/order-realtime").then((m) =>
          m.broadcastOrderPatch(id, { delivery: { date, slot } }),
        );
      },
      advance: (id, status) => {
        const now = Date.now();
        set({
          orders: g().orders.map((o) =>
            o.id === id
              ? {
                  ...o,
                  status,
                  statusHistory: {
                    ...(o.statusHistory ?? {}),
                    [status]: o.statusHistory?.[status] ?? now,
                  },
                }
              : o,
          ),
        });
        void import("@/lib/order-realtime").then((m) =>
          m.broadcastOrderPatch(id, { status, statusHistory: { [status]: now } }),
        );
      },
    }),
    { name: "veggiedoor:orders", storage: createJSONStorage(() => localStorage) },
  ),
);

export function newOrderId(): string {
  const n = Math.floor(10000 + Math.random() * 90000);
  return `VG-${n}`;
}
