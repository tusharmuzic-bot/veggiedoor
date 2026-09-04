// Pure, dependency-free computation of the exact amount that gets sent to
// Razorpay, plus a human-readable audit of HOW it was computed (pricing mode
// per line, quantities, rounding, currency). Shared by the checkout server
// function, the admin repricing action and the tests.
import { computePriceForGrams, type PricingMode, type PricingSpec } from "./price-for-grams";
import {
  computeTotals,
  DEFAULT_PRICING_SETTINGS,
  type AppliedDiscount,
  type OrderTotals,
  type PricingSettings,
} from "./pricing";

export type AmountLineInput = {
  slug: string;
  name?: string | null;
  spec: PricingSpec;
  weightGrams: number;
  qty: number;
};

export type AmountLine = {
  slug: string;
  name: string | null;
  pricingMode: PricingMode;
  weightGrams: number;
  qty: number;
  unitPrice: number;
  lineTotal: number;
};

export type AmountAudit = {
  lines: AmountLine[];
  totals: OrderTotals;
  amountPaise: number;
  currency: "INR";
  rounding: string;
};

export const ROUNDING_NOTE =
  "unit price rounded to whole rupees per pricing mode; line = unit x qty; total x 100 -> integer paise";

export function buildAmountAudit(
  inputs: AmountLineInput[],
  discount: AppliedDiscount | null,
  settings: PricingSettings = DEFAULT_PRICING_SETTINGS,
): AmountAudit {
  const lines: AmountLine[] = inputs.map((i) => {
    const weightGrams = Math.max(1, Math.round(Number(i.weightGrams) || 0));
    const qty = Math.max(1, Math.round(Number(i.qty) || 0));
    const unitPrice = computePriceForGrams(i.spec, weightGrams);
    return {
      slug: i.slug,
      name: i.name ?? null,
      pricingMode: i.spec.pricingMode,
      weightGrams,
      qty,
      unitPrice,
      lineTotal: Math.round(unitPrice * qty * 100) / 100,
    };
  });
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const totals = computeTotals(subtotal, discount, settings);
  return {
    lines,
    totals,
    amountPaise: Math.round(totals.total * 100),
    currency: "INR",
    rounding: ROUNDING_NOTE,
  };
}

/** Compact metadata blob written to payment_events / admin audit. */
export function amountAuditMetadata(audit: AmountAudit) {
  return {
    currency: audit.currency,
    rounding: audit.rounding,
    amount_paise: audit.amountPaise,
    subtotal: audit.totals.subtotal,
    delivery_fee: audit.totals.delivery,
    platform_fee: audit.totals.platformFee,
    taxes: audit.totals.taxes,
    discount: audit.totals.discount,
    coupon_code: audit.totals.couponCode,
    total: audit.totals.total,
    lines: audit.lines.map((l) => ({
      slug: l.slug,
      pricing_mode: l.pricingMode,
      weight_grams: l.weightGrams,
      quantity: l.qty,
      unit_price: l.unitPrice,
      line_total: l.lineTotal,
    })),
  };
}

/** Throws when an amount could never be charged (₹0, NaN, below Razorpay's ₹1 floor). */
export function assertPayablePaise(amountPaise: number, context?: string): number {
  if (!Number.isFinite(amountPaise) || !Number.isSafeInteger(amountPaise) || amountPaise < 100) {
    throw new Error(
      `INVALID_AMOUNT: the payable total is ${Number.isFinite(amountPaise) ? amountPaise / 100 : "not a number"} ` +
        `which Razorpay cannot charge (minimum ₹1).${context ? ` ${context}` : ""}`,
    );
  }
  return amountPaise;
}
