// Pure pricing rules shared by client (cart + checkout UI) and server
// (authoritative totals recompute during checkout). No React / DOM /
// Supabase imports so it is safe to import from a server function.

export const FREE_DELIVERY_THRESHOLD = 499;
export const DELIVERY_FEE = 29;
export const PLATFORM_FEE = 9;
export const TAX_RATE = 0.05;

export const COUPONS: Record<string, { off: number; label: string }> = {
  FRESH10: { off: 0.1, label: "10% off your basket" },
  VEGGIE20: { off: 0.2, label: "20% off — first order" },
  HARVEST50: { off: 0.05, label: "5% off harvest special" },
};

export type OrderTotals = {
  subtotal: number;
  delivery: number;
  platformFee: number;
  taxes: number;
  discount: number;
  couponCode: string | null;
  total: number;
};

export function normalizeCoupon(code: string | null | undefined): string | null {
  if (!code) return null;
  const c = code.trim().toUpperCase();
  return COUPONS[c] ? c : null;
}

export function computeTotals(
  subtotal: number,
  couponCode: string | null,
): OrderTotals {
  const sub = Math.max(0, Math.round(subtotal));
  const delivery = sub > 0 ? (sub >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE) : 0;
  const platformFee = sub > 0 ? PLATFORM_FEE : 0;
  const taxes = Math.round(sub * TAX_RATE);
  const code = normalizeCoupon(couponCode);
  const info = code ? COUPONS[code] : null;
  const discount = info ? Math.round(sub * info.off) : 0;
  const total = Math.max(0, sub + delivery + platformFee + taxes - discount);
  return { subtotal: sub, delivery, platformFee, taxes, discount, couponCode: code, total };
}