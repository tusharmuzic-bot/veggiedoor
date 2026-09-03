// Shared cart extras used by both the basket page and the checkout flow.
// The store keeps ONLY the coupon code the shopper typed — the discount
// itself is always computed server-side (see `checkCoupon`), so a shopper
// cannot invent a discount by editing localStorage.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { computeTotals, type OrderTotals, type AppliedDiscount } from "@/lib/pricing";

export { computeTotals };
export type { OrderTotals, AppliedDiscount };

type CouponState = {
  code: string | null;
  set: (code: string | null) => void;
  clear: () => void;
};

export const useCoupon = create<CouponState>()(
  persist(
    (set) => ({
      code: null,
      set: (code) => set({ code: code ? code.trim().toUpperCase() : null }),
      clear: () => set({ code: null }),
    }),
    { name: "veggiedoor:coupon", storage: createJSONStorage(() => localStorage) },
  ),
);
