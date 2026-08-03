import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QuantitySelector } from "./QuantitySelector";
import type { Product } from "@/lib/veggie-data";

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    slug: "test-veg",
    name: "Test Veg",
    tagline: "",
    description: "",
    category: "leafy-greens",
    price: 200,
    defaultWeight: 500,
    weights: [250, 500, 1000],
    unit: "kg",
    pricingMode: "variants",
    pricePerKg: 400,
    minQtyG: 100,
    maxQtyG: 2000,
    defaultQtyG: 500,
    stepG: 50,
    weightVariants: [
      { grams: 250, price: 100 },
      { grams: 500, price: 200 },
      { grams: 1000, price: 400 },
    ],
    allowCustomQty: true,
    unitLabel: undefined,
    stockUnits: 10,
    stockG: 10 * 500,
    emoji: "🥬",
    image: "",
    color: "from-green-50 to-emerald-50",
    origin: "",
    shelfLife: "",
    storage: "",
    organic: false,
    bestSeller: false,
    seasonal: false,
    rating: 4.5,
    reviews: 0,
    nutrition: [],
    benefits: [],
    cookingTips: [],
    ...overrides,
  };
}

describe("QuantitySelector", () => {
  it("clamps the initial grams within min/max on mount", () => {
    const onChange = vi.fn();
    render(<QuantitySelector product={makeProduct()} grams={9999} onGramsChange={onChange} />);
    // Effect should have called onChange with the clamped max (2000).
    expect(onChange).toHaveBeenCalledWith(2000);
  });

  it("respects step increments when using +/- buttons", () => {
    const onChange = vi.fn();
    render(
      <QuantitySelector
        product={makeProduct({ stepG: 100 })}
        grams={500}
        onGramsChange={onChange}
      />,
    );
    fireEvent.click(screen.getByLabelText(/increase quantity/i));
    expect(onChange).toHaveBeenLastCalledWith(600);
    fireEvent.click(screen.getByLabelText(/decrease quantity/i));
    expect(onChange).toHaveBeenLastCalledWith(400);
  });

  it("does not go below min when decrementing", () => {
    const onChange = vi.fn();
    render(
      <QuantitySelector
        product={makeProduct({ minQtyG: 250 })}
        grams={250}
        onGramsChange={onChange}
      />,
    );
    const dec = screen.getByLabelText(/decrease quantity/i) as HTMLButtonElement;
    expect(dec.disabled).toBe(true);
  });

  it("caps quantity at available stock", () => {
    const onChange = vi.fn();
    // 2 units × 500g default = 1000g of buyable stock even though maxQtyG=2000
    render(
      <QuantitySelector
        product={makeProduct({ stockUnits: 2, stockG: 1000 })}
        grams={1500}
        onGramsChange={onChange}
      />,
    );
    // Effect should clamp the requested 1500g down to 1000g stock cap.
    expect(onChange).toHaveBeenCalledWith(1000);
    expect(screen.getByRole("status")).toHaveTextContent(/left in stock/i);
  });

  it("shows out-of-stock messaging and disables controls when stockUnits is 0", () => {
    const onChange = vi.fn();
    render(
      <QuantitySelector
        product={makeProduct({ stockUnits: 0, stockG: 0 })}
        grams={500}
        onGramsChange={onChange}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/out of stock/i);
    expect((screen.getByLabelText(/increase quantity/i) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText(/decrease quantity/i) as HTMLButtonElement).disabled).toBe(true);
  });

  it("hides the custom slider when allowCustomQty is false", () => {
    const onChange = vi.fn();
    render(
      <QuantitySelector
        product={makeProduct({ allowCustomQty: false })}
        grams={500}
        onGramsChange={onChange}
      />,
    );
    expect(screen.queryByLabelText(/quantity in grams/i)).toBeNull();
    // Variant chips should still render
    expect(screen.getByRole("button", { name: /500g/i })).toBeInTheDocument();
  });

  it("commits typed custom grams on blur, snapped to step", () => {
    const onChange = vi.fn();
    render(
      <QuantitySelector
        product={makeProduct({ stepG: 50 })}
        grams={500}
        onGramsChange={onChange}
      />,
    );
    const input = screen.getByLabelText(/enter exact grams/i);
    fireEvent.change(input, { target: { value: "733" } });
    fireEvent.blur(input);
    // 733 rounded to nearest 50 = 750
    expect(onChange).toHaveBeenLastCalledWith(750);
  });
});
