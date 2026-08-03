import { describe, expect, it } from "vitest";
import {
  computeTotals,
  normalizeCoupon,
  COUPONS,
  PLATFORM_FEE,
  TAX_RATE,
  DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
} from "@/lib/pricing";
import { computeTotals as cartExtrasComputeTotals } from "@/lib/cart-extras";

describe("pricing.computeTotals", () => {
  it("returns zeros for an empty basket", () => {
    const t = computeTotals(0, null);
    expect(t).toEqual({
      subtotal: 0,
      delivery: 0,
      platformFee: 0,
      taxes: 0,
      discount: 0,
      couponCode: null,
      total: 0,
    });
  });

  it("charges delivery + platform fee + tax below the free-delivery threshold", () => {
    const sub = 200;
    const t = computeTotals(sub, null);
    expect(t.delivery).toBe(DELIVERY_FEE);
    expect(t.platformFee).toBe(PLATFORM_FEE);
    expect(t.taxes).toBe(Math.round(sub * TAX_RATE));
    expect(t.discount).toBe(0);
    expect(t.total).toBe(sub + DELIVERY_FEE + PLATFORM_FEE + t.taxes);
  });

  it("waives delivery at or above the free-delivery threshold", () => {
    const t = computeTotals(FREE_DELIVERY_THRESHOLD, null);
    expect(t.delivery).toBe(0);
    expect(t.total).toBe(FREE_DELIVERY_THRESHOLD + PLATFORM_FEE + t.taxes);
  });

  it("applies known coupons and rejects unknown ones", () => {
    const sub = 1000;
    for (const [code, info] of Object.entries(COUPONS)) {
      const t = computeTotals(sub, code);
      expect(t.couponCode).toBe(code);
      expect(t.discount).toBe(Math.round(sub * info.off));
      expect(t.total).toBe(sub + t.delivery + PLATFORM_FEE + t.taxes - t.discount);
    }
    const bogus = computeTotals(sub, "NOPE");
    expect(bogus.couponCode).toBeNull();
    expect(bogus.discount).toBe(0);
  });

  it("clamps totals so a huge discount can't drive the total negative", () => {
    const t = computeTotals(10, "VEGGIE20");
    expect(t.total).toBeGreaterThanOrEqual(0);
  });

  it("is normalized case-insensitively", () => {
    expect(normalizeCoupon("fresh10")).toBe("FRESH10");
    expect(normalizeCoupon("  Veggie20 ")).toBe("VEGGIE20");
    expect(normalizeCoupon("bogus")).toBeNull();
    expect(normalizeCoupon(null)).toBeNull();
  });

  it("cart-extras re-exports the same computeTotals implementation", () => {
    // Cart and checkout both import via cart-extras; server via pricing.
    // Any divergence would silently break the basket ↔ checkout parity
    // this test suite is here to protect.
    expect(cartExtrasComputeTotals).toBe(computeTotals);
  });

  it("keeps cart and checkout totals identical across every coupon", () => {
    const scenarios = [
      { sub: 0, code: null },
      { sub: 150, code: null },
      { sub: 499, code: null },
      { sub: 750, code: "FRESH10" },
      { sub: 1234, code: "VEGGIE20" },
      { sub: 2000, code: "HARVEST50" },
      { sub: 2000, code: "NOTACODE" },
    ] as const;
    for (const s of scenarios) {
      expect(cartExtrasComputeTotals(s.sub, s.code)).toEqual(computeTotals(s.sub, s.code));
    }
  });
});
