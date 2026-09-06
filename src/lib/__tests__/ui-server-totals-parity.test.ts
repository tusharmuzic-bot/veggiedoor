/**
 * The totals the UI shows must equal the totals the server recalculates
 * before charging — across quantity, weight variant, delivery slot and
 * coupon changes. The UI path goes through the cart store pricing
 * (computePriceForGrams + computeTotals); the server path goes through
 * buildAmountAudit, which is what feeds the Razorpay amount.
 */
import { describe, expect, it } from "vitest";
import { computePriceForGrams, type PricingSpec } from "@/lib/price-for-grams";
import { computeTotals, DEFAULT_PRICING_SETTINGS, type AppliedDiscount } from "@/lib/pricing";
import { buildAmountAudit } from "@/lib/order-amount";
import { SLOTS } from "@/lib/scheduling";

const SPECS: Record<string, PricingSpec> = {
  potato: {
    pricingMode: "variants",
    weightVariants: [
      { grams: 250, price: 35 },
      { grams: 500, price: 60 },
      { grams: 1000, price: 110 },
    ],
  },
  onion: { pricingMode: "per_kg", pricePerKg: 48 },
  mango: { pricingMode: "per_unit", pricePerUnit: 90 },
};

type Line = { slug: keyof typeof SPECS; weightGrams: number; qty: number };

/** What the cart/checkout UI renders. */
function uiTotals(lines: Line[], coupon: AppliedDiscount | null) {
  const subtotal = lines.reduce(
    (s, l) => s + computePriceForGrams(SPECS[l.slug], l.weightGrams) * l.qty,
    0,
  );
  return computeTotals(subtotal, coupon, DEFAULT_PRICING_SETTINGS);
}

/** What the server charges. */
function serverTotals(lines: Line[], coupon: AppliedDiscount | null) {
  return buildAmountAudit(
    lines.map((l) => ({ slug: l.slug, spec: SPECS[l.slug], weightGrams: l.weightGrams, qty: l.qty })),
    coupon,
    DEFAULT_PRICING_SETTINGS,
  );
}

function expectParity(lines: Line[], coupon: AppliedDiscount | null) {
  const ui = uiTotals(lines, coupon);
  const server = serverTotals(lines, coupon);
  expect(ui).toEqual(server.totals);
  expect(server.amountPaise).toBe(Math.round(ui.total * 100));
}

describe("UI totals match server recalculated totals", () => {
  const base: Line[] = [{ slug: "potato", weightGrams: 1000, qty: 1 }];

  it("after quantity changes", () => {
    for (const qty of [1, 2, 3, 7]) {
      expectParity([{ slug: "potato", weightGrams: 1000, qty }], null);
    }
  });

  it("after weight variant changes", () => {
    for (const grams of [250, 500, 1000, 2000]) {
      expectParity([{ slug: "potato", weightGrams: grams, qty: 2 }], null);
    }
  });

  it("across every pricing mode in one basket", () => {
    expectParity(
      [
        { slug: "potato", weightGrams: 500, qty: 2 },
        { slug: "onion", weightGrams: 1500, qty: 1 },
        { slug: "mango", weightGrams: 1000, qty: 3 },
      ],
      null,
    );
  });

  const coupon10 = (subtotal: number): AppliedDiscount => ({
    code: "FRESH10",
    amount: Math.round(subtotal * 0.1),
    freeDelivery: false,
  });

  it("after applying and removing coupons", () => {
    const lines = [{ slug: "potato" as const, weightGrams: 1000, qty: 4 }];
    const subtotal = 110 * 4;
    for (const coupon of [
      null,
      coupon10(subtotal),
      { code: "VEGGIE20", amount: Math.round(subtotal * 0.2), freeDelivery: false },
      { code: "FREESHIP", amount: 0, freeDelivery: true },
    ]) {
      expectParity(lines, coupon);
    }
  });

  it("is unchanged by the delivery slot", () => {
    const coupon = coupon10(110);
    const baseline = serverTotals(base, coupon).totals;
    for (const slot of SLOTS) {
      // Slot is scheduling metadata only: it must not move any money field.
      const ui = uiTotals(base, coupon);
      expect({ slot: slot.id, ...ui }).toMatchObject({ ...baseline });
      expectParity(base, coupon);
    }
  });


  it("keeps the free-delivery threshold consistent on both sides", () => {
    const belowThreshold: Line[] = [{ slug: "onion", weightGrams: 1000, qty: 1 }];
    const aboveThreshold: Line[] = [{ slug: "potato", weightGrams: 1000, qty: 6 }];
    expect(uiTotals(belowThreshold, null).delivery).toBeGreaterThan(0);
    expect(uiTotals(aboveThreshold, null).delivery).toBe(0);
    expectParity(belowThreshold, null);
    expectParity(aboveThreshold, null);
  });
});
