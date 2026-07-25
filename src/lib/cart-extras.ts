// Shared cart extras (coupon + fees + taxes) used by both the basket
// page and the checkout flow so totals stay consistent end-to-end.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { FREE_DELIVERY_THRESHOLD, DELIVERY_FEE } from "@/lib/veggie-data";

export const PLATFORM_FEE = 9;
export const TAX_RATE = 0.05;

export const COUPONS: Record<string, { off: number; label: string }> = {
  FRESH10: { off: 0.1, label: "10% off your basket" },
  VEGGIE20: { off: 0.2, label: "20% off — first order" },
  HARVEST50: { off: 0.05, label: "5% off harvest special" },
};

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

export type OrderTotals = {
  subtotal: number;
  delivery: number;
  platformFee: number;
  taxes: number;
  discount: number;
  couponCode: string | null;
  total: number;
};

export function computeTotals(subtotal: number, couponCode: string | null): OrderTotals {
  const delivery = subtotal > 0 ? (subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE) : 0;
  const platformFee = subtotal > 0 ? PLATFORM_FEE : 0;
  const taxes = Math.round(subtotal * TAX_RATE);
  const info = couponCode ? COUPONS[couponCode] : null;
  const discount = info ? Math.round(subtotal * info.off) : 0;
  const total = Math.max(0, subtotal + delivery + platformFee + taxes - discount);
  return { subtotal, delivery, platformFee, taxes, discount, couponCode: info ? couponCode : null, total };
}