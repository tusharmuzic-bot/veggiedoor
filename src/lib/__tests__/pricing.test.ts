import { describe, expect, it } from "vitest";
import {
  computeTotals,
  deliveryFeeFor,
  platformFeeFor,
  pricingSettingsFromRow,
  DEFAULT_PRICING_SETTINGS,
  type AppliedDiscount,
  type PricingSettings,
} from "@/lib/pricing";
import { computeTotals as cartExtrasComputeTotals } from "@/lib/cart-extras";

const S: PricingSettings = DEFAULT_PRICING_SETTINGS;
const pct = (code: string, subtotal: number, off: number): AppliedDiscount => ({
  code,
  amount: Math.round(subtotal * off),
  freeDelivery: false,
  label: `${off * 100}% off`,
});

describe("pricing.computeTotals", () => {
  it("returns zeros for an empty basket", () => {
    expect(computeTotals(0, null, S)).toEqual({
      subtotal: 0,
      delivery: 0,
      platformFee: 0,
      taxes: 0,
      discount: 0,
      couponCode: null,
      total: 0,
    });
  });

  it("charges the admin-configured delivery + platform fee below the threshold", () => {
    const sub = 200;
    const t = computeTotals(sub, null, S);
    expect(t.delivery).toBe(S.deliveryFee);
    expect(t.platformFee).toBe(S.platformFeeValue);
    expect(t.discount).toBe(0);
    expect(t.total).toBe(sub + S.deliveryFee + S.platformFeeValue + t.taxes);
  });

  it("scenario A: ₹100 + ₹39 delivery + ₹9 platform fee = ₹148", () => {
    const t = computeTotals(100, null, S);
    expect(t.total).toBe(148);
  });

  it("scenario B: a 10% product-only coupon on ₹100 gives ₹138", () => {
    const t = computeTotals(100, pct("SAVE10", 100, 0.1), S);
    expect(t.discount).toBe(10);
    expect(t.delivery).toBe(39);
    expect(t.platformFee).toBe(9);
    expect(t.total).toBe(138);
  });

  it("waives delivery at or above the free-delivery threshold", () => {
    const t = computeTotals(S.freeDeliveryThreshold, null, S);
    expect(t.delivery).toBe(0);
    expect(t.total).toBe(S.freeDeliveryThreshold + S.platformFeeValue + t.taxes);
  });

  it("never discounts delivery or platform fees", () => {
    const sub = 1000;
    const t = computeTotals(sub, pct("HALF", sub, 0.5), S);
    expect(t.discount).toBe(500);
    expect(t.delivery).toBe(0); // above free-delivery threshold on the gross subtotal
    expect(t.platformFee).toBe(S.platformFeeValue);
    expect(t.total).toBe(sub - 500 + t.delivery + t.platformFee + t.taxes);
  });

  it("clamps a huge discount so the total never goes negative", () => {
    const t = computeTotals(10, { code: "X", amount: 999, freeDelivery: false }, S);
    expect(t.total).toBeGreaterThanOrEqual(0);
    expect(t.discount).toBe(10);
  });

  it("supports free-delivery coupons", () => {
    const t = computeTotals(200, { code: "FREESHIP", amount: 0, freeDelivery: true }, S);
    expect(t.delivery).toBe(0);
    expect(t.couponCode).toBe("FREESHIP");
  });

  it("supports percentage platform fees with min/max clamps", () => {
    const s: PricingSettings = {
      ...S,
      platformFeeType: "percent",
      platformFeeValue: 5,
      platformFeeMin: 5,
      platformFeeMax: 20,
    };
    expect(platformFeeFor(50, s)).toBe(5);
    expect(platformFeeFor(200, s)).toBe(10);
    expect(platformFeeFor(1000, s)).toBe(20);
  });

  it("honours disabled delivery / platform fee / tax switches", () => {
    const s: PricingSettings = {
      ...S,
      deliveryEnabled: false,
      platformFeeEnabled: false,
      taxEnabled: false,
    };
    expect(deliveryFeeFor(100, s)).toBe(0);
    expect(computeTotals(100, null, s).total).toBe(100);
  });

  it("applies tax on the discounted product subtotal when enabled", () => {
    const s: PricingSettings = { ...S, taxEnabled: true, taxRate: 0.05 };
    const t = computeTotals(1000, pct("SAVE10", 1000, 0.1), s);
    expect(t.taxes).toBe(Math.round(900 * 0.05));
  });

  it("maps a settings row from the database", () => {
    const s = pricingSettingsFromRow({
      delivery_enabled: true,
      delivery_fee: 25,
      free_delivery_threshold: 300,
      platform_fee_enabled: true,
      platform_fee_type: "fixed",
      platform_fee_value: 7,
      tax_enabled: false,
    });
    expect(s.deliveryFee).toBe(25);
    expect(s.freeDeliveryThreshold).toBe(300);
    expect(s.platformFeeValue).toBe(7);
  });

  it("cart-extras re-exports the same computeTotals implementation", () => {
    expect(cartExtrasComputeTotals).toBe(computeTotals);
  });
});
