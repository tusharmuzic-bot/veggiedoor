// Server-side loaders for the admin-controlled pricing settings and for
// server-validated coupon discounts. Everything that decides money on the
// server goes through here so cart, checkout, repricing, retry links and the
// Razorpay amount all agree.
import {
  DEFAULT_PRICING_SETTINGS,
  pricingSettingsFromRow,
  type AppliedDiscount,
  type PricingSettings,
} from "@/lib/pricing";

export async function loadPricingSettings(): Promise<PricingSettings> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("pricing_settings").select("*").limit(1).maybeSingle();
    return pricingSettingsFromRow(data);
  } catch {
    return DEFAULT_PRICING_SETTINGS;
  }
}

export type CouponResolution = {
  discount: AppliedDiscount | null;
  /** Present when a code was supplied but rejected. */
  reason: string | null;
};

/**
 * Authoritative coupon check. Delegates to the `validate_coupon` SQL function
 * (active flag, date window, minimum order, global + per-customer usage caps,
 * percentage/fixed value, maximum discount cap) and clamps the discount to the
 * eligible product subtotal.
 */
export async function resolveCouponDiscount(
  code: string | null | undefined,
  subtotal: number,
  userId?: string | null,
  eligibleSubtotal?: number,
): Promise<CouponResolution> {
  const raw = (code ?? "").trim().toUpperCase();
  if (!raw) return { discount: null, reason: null };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("validate_coupon", {
    _code: raw,
    _subtotal: subtotal,
    _user_id: userId ?? undefined,
    _eligible_subtotal: eligibleSubtotal ?? subtotal,
  });
  if (error) return { discount: null, reason: "Coupon could not be validated right now." };
  const res = (data ?? {}) as {
    valid?: boolean;
    code?: string;
    discount?: number;
    free_delivery?: boolean;
    label?: string;
    reason?: string;
  };
  if (!res.valid) return { discount: null, reason: res.reason ?? "This coupon is not valid." };
  return {
    discount: {
      code: res.code ?? raw,
      amount: Number(res.discount ?? 0),
      freeDelivery: res.free_delivery === true,
      label: res.label ?? null,
    },
    reason: null,
  };
}
