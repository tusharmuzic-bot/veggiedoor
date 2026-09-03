// Pure pricing rules shared by client (cart + checkout UI) and server
// (authoritative totals recompute during checkout). No React / DOM /
// Supabase imports so it is safe to import from a server function.
//
// All money rules are DATA, not code: the numbers come from the
// admin-controlled `pricing_settings` row and from `coupons` (validated by
// the `validate_coupon` database function). The constants below exist only
// as a safe fallback when the settings row cannot be read.

export type PlatformFeeType = "fixed" | "percent";

export type PricingSettings = {
  deliveryEnabled: boolean;
  deliveryFee: number;
  expressDeliveryFee: number;
  freeDeliveryThreshold: number;
  platformFeeEnabled: boolean;
  platformFeeType: PlatformFeeType;
  platformFeeValue: number;
  platformFeeMin: number;
  platformFeeMax: number | null;
  taxEnabled: boolean;
  taxRate: number;
};

/** Fallback used only when the pricing settings row is unreachable. */
export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  deliveryEnabled: true,
  deliveryFee: 39,
  expressDeliveryFee: 59,
  freeDeliveryThreshold: 499,
  platformFeeEnabled: true,
  platformFeeType: "fixed",
  platformFeeValue: 9,
  platformFeeMin: 0,
  platformFeeMax: null,
  taxEnabled: false,
  taxRate: 0,
};

const num = (v: unknown, fallback: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/** Maps a `pricing_settings` database row onto the shared settings shape. */
export function pricingSettingsFromRow(row: unknown): PricingSettings {
  if (!row || typeof row !== "object") return DEFAULT_PRICING_SETTINGS;
  const r = row as Record<string, unknown>;
  const d = DEFAULT_PRICING_SETTINGS;
  return {
    deliveryEnabled: r["delivery_enabled"] !== false,
    deliveryFee: num(r["delivery_fee"], d.deliveryFee),
    expressDeliveryFee: num(r["express_delivery_fee"], d.expressDeliveryFee),
    freeDeliveryThreshold: num(r["free_delivery_threshold"], d.freeDeliveryThreshold),
    platformFeeEnabled: r["platform_fee_enabled"] !== false,
    platformFeeType: r["platform_fee_type"] === "percent" ? "percent" : "fixed",
    platformFeeValue: num(r["platform_fee_value"], d.platformFeeValue),
    platformFeeMin: num(r["platform_fee_min"], 0),
    platformFeeMax: r["platform_fee_max"] == null ? null : num(r["platform_fee_max"], 0),
    taxEnabled: r["tax_enabled"] === true,
    taxRate: num(r["tax_rate"], 0),
  };
}

/** Result of validating a coupon server-side. Never produced on the client. */
export type AppliedDiscount = {
  code: string;
  amount: number;
  freeDelivery: boolean;
  label?: string | null;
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

export type TotalsOptions = {
  /** Express / instant delivery uses the separate admin-configured fee. */
  express?: boolean;
};

export function platformFeeFor(subtotal: number, s: PricingSettings): number {
  if (!s.platformFeeEnabled || subtotal <= 0) return 0;
  let fee =
    s.platformFeeType === "percent" ? (subtotal * s.platformFeeValue) / 100 : s.platformFeeValue;
  if (s.platformFeeMin > 0) fee = Math.max(fee, s.platformFeeMin);
  if (s.platformFeeMax != null) fee = Math.min(fee, s.platformFeeMax);
  return Math.round(Math.max(0, fee));
}

export function deliveryFeeFor(
  subtotal: number,
  s: PricingSettings,
  opts: TotalsOptions = {},
): number {
  if (!s.deliveryEnabled || subtotal <= 0) return 0;
  if (s.freeDeliveryThreshold > 0 && subtotal >= s.freeDeliveryThreshold) return 0;
  return Math.round(Math.max(0, opts.express ? s.expressDeliveryFee : s.deliveryFee));
}

/**
 * The single calculation sequence used by cart, checkout, the server
 * recompute and the Razorpay amount:
 *   subtotal -> discount (product subtotal only) -> delivery -> platform fee
 *   -> tax -> payable total.
 */
export function computeTotals(
  subtotal: number,
  discount: AppliedDiscount | null,
  settings: PricingSettings = DEFAULT_PRICING_SETTINGS,
  opts: TotalsOptions = {},
): OrderTotals {
  const sub = Math.max(0, Math.round(subtotal));
  // A coupon can never discount more than the product subtotal, and never
  // touches delivery / platform / tax lines.
  const discountAmount = discount ? Math.min(sub, Math.max(0, Math.round(discount.amount))) : 0;
  const freeDelivery = discount?.freeDelivery === true;
  const delivery = freeDelivery ? 0 : deliveryFeeFor(sub, settings, opts);
  const platformFee = platformFeeFor(sub, settings);
  const taxable = Math.max(0, sub - discountAmount);
  const taxes = settings.taxEnabled ? Math.round(taxable * settings.taxRate) : 0;
  const total = Math.max(0, taxable + delivery + platformFee + taxes);
  return {
    subtotal: sub,
    delivery,
    platformFee,
    taxes,
    discount: discountAmount,
    couponCode: discountAmount > 0 || freeDelivery ? (discount?.code ?? null) : null,
    total,
  };
}
