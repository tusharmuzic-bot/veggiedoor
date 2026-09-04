// Client-side pricing hook. The browser NEVER decides fees or discounts —
// it asks the server for the admin-configured pricing settings and for the
// authoritative coupon validation, then renders the resulting totals.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPricingSettings, checkCoupon } from "@/lib/pricing.functions";
import { useCoupon } from "@/lib/cart-extras";
import {
  computeTotals,
  DEFAULT_PRICING_SETTINGS,
  type AppliedDiscount,
  type OrderTotals,
  type PricingSettings,
  type TotalsOptions,
} from "@/lib/pricing";

export function usePricingSettings(): PricingSettings {
  const fetchSettings = useServerFn(getPricingSettings);
  const { data } = useQuery({
    queryKey: ["pricing-settings"],
    queryFn: () => fetchSettings(),
    staleTime: 60_000,
  });
  return data ?? DEFAULT_PRICING_SETTINGS;
}

export type CartPricing = {
  settings: PricingSettings;
  totals: OrderTotals;
  discount: AppliedDiscount | null;
  couponCode: string | null;
  couponError: string | null;
  couponPending: boolean;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => void;
};

/**
 * Resolves the coupon stored in the cart against the live server rules and
 * returns the settings-driven totals for the given product subtotal.
 */
export function useCartPricing(subtotal: number, opts: TotalsOptions = {}): CartPricing {
  const settings = usePricingSettings();
  const couponCode = useCoupon((s) => s.code);
  const setCode = useCoupon((s) => s.set);
  const clearCode = useCoupon((s) => s.clear);
  const validate = useServerFn(checkCoupon);

  const [discount, setDiscount] = useState<AppliedDiscount | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponPending, setCouponPending] = useState(false);

  // Re-validate whenever the code or the subtotal changes (minimum-order rules
  // mean a coupon can stop being valid when items are removed).
  useEffect(() => {
    let cancelled = false;
    if (!couponCode || subtotal <= 0) {
      setDiscount(null);
      setCouponError(null);
      return;
    }
    setCouponPending(true);
    validate({ data: { code: couponCode, subtotal } })
      .then((res) => {
        if (cancelled) return;
        setDiscount(res.ok ? res.discount : null);
        setCouponError(res.ok ? null : res.message);
      })
      .catch(() => {
        if (!cancelled) {
          setDiscount(null);
          setCouponError("Coupon could not be checked right now.");
        }
      })
      .finally(() => {
        if (!cancelled) setCouponPending(false);
      });
    return () => {
      cancelled = true;
    };
  }, [couponCode, subtotal, validate]);

  const applyCoupon = useCallback(
    async (raw: string): Promise<boolean> => {
      const code = raw.trim().toUpperCase();
      if (!code) {
        setCouponError("Enter a coupon code.");
        return false;
      }
      setCouponPending(true);
      try {
        const res = await validate({ data: { code, subtotal } });
        if (!res.ok) {
          setDiscount(null);
          setCouponError(res.message ?? "This coupon is not valid.");
          return false;
        }
        setDiscount(res.discount);
        setCouponError(null);
        setCode(code);
        return true;
      } catch {
        setCouponError("Coupon could not be checked right now.");
        return false;
      } finally {
        setCouponPending(false);
      }
    },
    [setCode, subtotal, validate],
  );

  const removeCoupon = useCallback(() => {
    clearCode();
    setDiscount(null);
    setCouponError(null);
  }, [clearCode]);

  const totals = useMemo(
    () => computeTotals(subtotal, discount, settings, opts),
    [subtotal, discount, settings, opts.express],
  );

  return {
    settings,
    totals,
    discount,
    couponCode,
    couponError,
    couponPending,
    applyCoupon,
    removeCoupon,
  };
}
