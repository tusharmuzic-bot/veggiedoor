// Shared cart extras (coupon + fees + taxes) used by both the basket
// page and the checkout flow so totals stay consistent end-to-end.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  COUPONS,
  PLATFORM_FEE,
  TAX_RATE,
  computeTotals,
  type OrderTotals,
} from "@/lib/pricing";

// Re-export so existing importers (`@/lib/cart-extras`) keep working.
export { COUPONS, PLATFORM_FEE, TAX_RATE, computeTotals };
export type { OrderTotals };

type CouponState = {
  code: string | null;
  apply: (code: string) => boolean;
  clear: () => void;
};

export const useCoupon = create<CouponState>()(
  persist(
    (set) => ({
      code: null,
      apply: (code) => {
        const c = code.trim().toUpperCase();
        if (!c || !COUPONS[c]) return false;
        set({ code: c });
        return true;
      },
      clear: () => set({ code: null }),
    }),
    { name: "veggiedoor:coupon", storage: createJSONStorage(() => localStorage) },
  ),
);