import { describe, expect, it } from "vitest";
import { assertPayablePaise, buildAmountAudit } from "../order-amount";
import { pricingSpecFromDbRow } from "../price-for-grams";
import { classifyPaymentError } from "../payment-error";

const perKg = pricingSpecFromDbRow({ pricing_mode: "per_kg", price_per_kg: 120 });
const perGram = pricingSpecFromDbRow({ pricing_mode: "per_gram", price_per_gram: 0.4 });
const perUnit = pricingSpecFromDbRow({ pricing_mode: "per_unit", price_per_unit_each: 45 });
const variants = pricingSpecFromDbRow({
  pricing_mode: "variants",
  weight_variants: [
    { grams: 250, price: 40 },
    { grams: 500, price: 75 },
    { grams: 1000, price: 140 },
  ],
});

describe("Razorpay amount audit across pricing modes", () => {
  it("prices every mode above zero and reports the mode used", () => {
    const audit = buildAmountAudit(
      [
        { slug: "tomato", spec: perKg, weightGrams: 500, qty: 2 },
        { slug: "basil", spec: perGram, weightGrams: 250, qty: 1 },
        { slug: "pumpkin", spec: perUnit, weightGrams: 1000, qty: 3 },
        { slug: "spinach", spec: variants, weightGrams: 500, qty: 1 },
      ],
      null,
    );

    expect(audit.lines.map((l) => l.pricingMode)).toEqual([
      "per_kg",
      "per_gram",
      "per_unit",
      "variants",
    ]);
    expect(audit.lines.map((l) => l.unitPrice)).toEqual([60, 100, 45, 75]);
    expect(audit.lines.map((l) => l.lineTotal)).toEqual([120, 100, 135, 75]);
    for (const line of audit.lines) expect(line.lineTotal).toBeGreaterThan(0);
    expect(audit.totals.subtotal).toBe(430);
    expect(audit.currency).toBe("INR");
  });

  it("never sends a zero or fractional amount to the gateway", () => {
    for (const spec of [perKg, perGram, perUnit, variants]) {
      const audit = buildAmountAudit([{ slug: "x", spec, weightGrams: 500, qty: 1 }], null);
      expect(audit.amountPaise).toBeGreaterThanOrEqual(100);
      expect(Number.isInteger(audit.amountPaise)).toBe(true);
      expect(audit.amountPaise).toBe(Math.round(audit.totals.total * 100));
      expect(() => assertPayablePaise(audit.amountPaise)).not.toThrow();
    }
  });

  it("interpolates an unlisted variant weight instead of falling back to zero", () => {
    const audit = buildAmountAudit(
      [{ slug: "spinach", spec: variants, weightGrams: 750, qty: 1 }],
      null,
    );
    expect(audit.lines[0].unitPrice).toBe(105);
    expect(audit.amountPaise).toBeGreaterThan(0);
  });

  it("keeps coupon and fee math consistent with the paise amount", () => {
    const audit = buildAmountAudit(
      [{ slug: "tomato", spec: perKg, weightGrams: 1000, qty: 6 }],
      { code: "FRESH10", amount: 100, freeDelivery: false },
    );
    const t = audit.totals;
    expect(t.couponCode).toBe("FRESH10");
    expect(t.discount).toBe(100);
    expect(t.total).toBe(t.subtotal + t.delivery + t.platformFee + t.taxes - t.discount);
    expect(audit.amountPaise).toBe(t.total * 100);
  });

  it("rejects an unpayable amount with an explicit reason", () => {
    const empty = buildAmountAudit([], null);
    expect(empty.amountPaise).toBe(0);
    expect(() => assertPayablePaise(empty.amountPaise)).toThrow("INVALID_AMOUNT");
    expect(() => assertPayablePaise(Number.NaN)).toThrow("INVALID_AMOUNT");
  });

  it("classifies gateway failures into actionable reasons", () => {
    expect(classifyPaymentError(new Error("INVALID_AMOUNT: no valid payable total")).code).toBe(
      "invalid_amount",
    );
    expect(classifyPaymentError(new Error("Razorpay is not configured")).code).toBe("missing_key");
    expect(classifyPaymentError(new Error("Razorpay payment does not match this order")).code).toBe(
      "order_mismatch",
    );
    expect(classifyPaymentError(new Error("Order is already paid")).code).toBe("already_paid");
    expect(classifyPaymentError({ message: "Could not load Razorpay checkout" }).code).toBe(
      "gateway_unavailable",
    );
    expect(classifyPaymentError("boom").code).toBe("unknown");
  });
});
