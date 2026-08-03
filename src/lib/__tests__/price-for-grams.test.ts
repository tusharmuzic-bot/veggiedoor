import { describe, expect, it } from "vitest";
import {
  computePriceForGrams,
  pricingSpecFromDbRow,
  type PricingSpec,
} from "@/lib/price-for-grams";
import { priceForGrams, type Product } from "@/lib/veggie-data";

function makeProduct(overrides: Partial<Product>): Product {
  return {
    slug: "x",
    name: "x",
    tagline: "",
    description: "",
    category: "veg",
    price: 100,
    defaultWeight: 1000,
    weights: [500, 1000],
    pricingMode: "variants",
    pricePerKg: undefined,
    pricePerGram: undefined,
    pricePerUnit: undefined,
    minQtyG: 100,
    maxQtyG: 5000,
    defaultQtyG: 500,
    stepG: 100,
    weightVariants: [],
    allowCustomQty: true,
    stockG: 10000,
    stockUnits: 20,
    emoji: "🥬",
    image: "",
    color: "",
    origin: "",
    shelfLife: "",
    storage: "",
    rating: 4.5,
    reviews: 10,
    nutrition: [],
    benefits: [],
    cookingTips: [],
    ...overrides,
  };
}

describe("computePriceForGrams", () => {
  it("per_kg scales linearly and rounds", () => {
    const spec: PricingSpec = { pricingMode: "per_kg", pricePerKg: 200 };
    expect(computePriceForGrams(spec, 500)).toBe(100);
    expect(computePriceForGrams(spec, 1000)).toBe(200);
    expect(computePriceForGrams(spec, 250)).toBe(50);
  });

  it("per_gram scales linearly", () => {
    expect(computePriceForGrams({ pricingMode: "per_gram", pricePerGram: 0.5 }, 200)).toBe(100);
  });

  it("per_unit ignores grams — a bunch is a bunch", () => {
    const spec: PricingSpec = { pricingMode: "per_unit", pricePerUnit: 49 };
    expect(computePriceForGrams(spec, 1)).toBe(49);
    expect(computePriceForGrams(spec, 9999)).toBe(49);
  });

  it("variants: exact match wins; otherwise interpolates from nearest anchor", () => {
    const spec: PricingSpec = {
      pricingMode: "variants",
      weightVariants: [
        { grams: 250, price: 90 },
        { grams: 500, price: 160 },
        { grams: 1000, price: 300 },
      ],
    };
    expect(computePriceForGrams(spec, 500)).toBe(160);
    // 750g anchors on the 1000g variant → 300/1000 * 750
    expect(computePriceForGrams(spec, 750)).toBe(225);
    // 100g anchors on the 250g variant → 90/250 * 100
    expect(computePriceForGrams(spec, 100)).toBe(36);
  });

  it("falls back to legacy per_unit / base_weight math when no mode-specific fields exist", () => {
    const spec: PricingSpec = {
      pricingMode: "variants",
      legacyPricePerUnit: 100,
      legacyBaseWeightGrams: 1000,
    };
    expect(computePriceForGrams(spec, 500)).toBe(50);
  });

  it("stays consistent with the client priceForGrams for every pricing mode", () => {
    const cases: Array<{ label: string; product: Partial<Product>; grams: number[] }> = [
      {
        label: "variants",
        product: {
          pricingMode: "variants",
          weightVariants: [
            { grams: 250, price: 80 },
            { grams: 500, price: 150 },
            { grams: 1000, price: 280 },
          ],
        },
        grams: [250, 500, 750, 1000],
      },
      {
        label: "per_kg",
        product: { pricingMode: "per_kg", pricePerKg: 240 },
        grams: [125, 500, 1000, 2000],
      },
      {
        label: "per_gram",
        product: { pricingMode: "per_gram", pricePerGram: 0.3 },
        grams: [100, 500, 1000],
      },
      {
        label: "per_unit",
        product: { pricingMode: "per_unit", pricePerUnit: 79 },
        grams: [1, 500, 1000],
      },
    ];
    for (const c of cases) {
      const p = makeProduct(c.product);
      const spec: PricingSpec = {
        pricingMode: p.pricingMode,
        pricePerKg: p.pricePerKg,
        pricePerGram: p.pricePerGram,
        pricePerUnit: p.pricePerUnit,
        weightVariants: p.weightVariants,
        legacyPricePerUnit: p.price,
        legacyBaseWeightGrams: p.defaultWeight,
      };
      for (const g of c.grams) {
        expect(priceForGrams(p, g), `${c.label} @${g}g`).toBe(computePriceForGrams(spec, g));
      }
    }
  });
});

describe("pricingSpecFromDbRow", () => {
  it("normalizes discounted variant products correctly", () => {
    const row = {
      pricing_mode: "variants",
      weight_variants: [
        { grams: 500, price: 120 },
        { grams: 1000, price: 220 },
      ],
      price_per_unit: 250,
      base_weight_grams: 1000,
      discount_price: 199, // must be ignored by the pure helper
    };
    const spec = pricingSpecFromDbRow(row);
    // 500g resolves to the exact variant, not price_per_unit or discount_price
    expect(computePriceForGrams(spec, 500)).toBe(120);
  });

  it("normalizes per_unit rows using price_per_unit_each", () => {
    const row = { pricing_mode: "per_unit", price_per_unit_each: 59 };
    expect(computePriceForGrams(pricingSpecFromDbRow(row), 500)).toBe(59);
  });
});
