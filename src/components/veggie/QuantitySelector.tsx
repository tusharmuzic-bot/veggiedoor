import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Minus, Plus, Sparkles } from "lucide-react";
import type { Product } from "@/lib/veggie-data";
import {
  formatINR,
  formatWeight,
  priceForGrams,
  savingsAt,
} from "@/lib/veggie-data";

/**
 * Premium quantity selector shared between the product detail page,
 * cart line-items and the admin editor's live preview. Renders a variant
 * chip row when the product is priced by variant, and an interactive
 * slider + manual input when custom quantities are allowed.
 *
 * The component is fully controlled via `grams`/`onGramsChange` and
 * exposes a live-updating price so callers can compose their own
 * summary UIs without recomputing pricing themselves.
 */
export function QuantitySelector({
  product,
  grams,
  onGramsChange,
  compact = false,
}: {
  product: Product;
  grams: number;
  onGramsChange: (grams: number) => void;
  compact?: boolean;
}) {
  const variantsMode = product.pricingMode === "variants" && product.weightVariants.length > 0;
  const perUnitMode = product.pricingMode === "per_unit";
  const min = Math.max(1, product.minQtyG);
  const max = Math.max(min, product.maxQtyG);
  const step = Math.max(1, product.stepG);
  const price = useMemo(() => priceForGrams(product, grams), [product, grams]);
  const saved = useMemo(() => savingsAt(product, grams), [product, grams]);
  const perKg = product.pricePerKg
    ? Math.round((price / Math.max(1, grams)) * 1000)
    : null;

  // Local input mirror so the user can type intermediate values without
  // fighting the parent state on every keystroke.
  const [text, setText] = useState<string>(String(grams));
  const suppressSync = useRef(false);
  useEffect(() => {
    if (suppressSync.current) {
      suppressSync.current = false;
      return;
    }
    setText(String(grams));
  }, [grams]);

  const commit = (n: number) => {
    const clamped = clamp(round(n, step), min, max);
    onGramsChange(clamped);
  };

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      {variantsMode && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
            Pack size
          </p>
          <div className="flex flex-wrap gap-2">
            {product.weightVariants.map((v) => {
              const active = v.grams === grams;
              return (
                <button
                  key={v.grams}
                  type="button"
                  onClick={() => commit(v.grams)}
                  className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition-all ${
                    active
                      ? "bg-primary text-primary-foreground ring-primary shadow-[var(--shadow-soft)]"
                      : "bg-card ring-border text-muted-foreground hover:text-foreground hover:ring-primary/40"
                  }`}
                >
                  {v.label ?? formatWeight(v.grams)}
                  <span
                    className={`ml-2 text-[11px] font-normal ${active ? "text-primary-foreground/80" : "text-muted-foreground/70"}`}
                  >
                    {formatINR(v.price)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!perUnitMode && product.allowCustomQty && (
        <div className="rounded-2xl border border-border/70 bg-card/60 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {variantsMode ? "Or pick a custom amount" : "Choose quantity"}
            </p>
            <AnimatePresence>
              {saved > 0 && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <Sparkles className="size-3" /> Saving {formatINR(saved)}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => commit(grams - step)}
              className="grid size-10 place-items-center rounded-full border border-border bg-background hover:bg-muted disabled:opacity-40"
              disabled={grams <= min}
            >
              <Minus className="size-4" />
            </button>
            <div className="flex flex-1 items-center gap-2">
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={grams}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  suppressSync.current = true;
                  setText(String(n));
                  commit(n);
                }}
                className="w-full accent-primary"
                aria-label="Quantity in grams"
              />
            </div>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => commit(grams + step)}
              className="grid size-10 place-items-center rounded-full border border-border bg-background hover:bg-muted disabled:opacity-40"
              disabled={grams >= max}
            >
              <Plus className="size-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5">
              <input
                inputMode="numeric"
                value={text}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^0-9]/g, "");
                  setText(v);
                }}
                onBlur={() => {
                  const n = Number(text);
                  if (Number.isFinite(n) && n > 0) commit(n);
                  else setText(String(grams));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                }}
                className="w-16 bg-transparent text-right text-sm font-semibold tabular-nums outline-none"
                aria-label="Enter exact grams"
              />
              <span className="text-xs text-muted-foreground">g</span>
            </div>
            <div className="text-right">
              <motion.p
                key={price}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-serif text-2xl leading-none tabular-nums text-primary"
              >
                {formatINR(price)}
              </motion.p>
              {perKg && (
                <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  ≈ {formatINR(perKg)}/kg
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {perUnitMode && (
        <div className="rounded-2xl border border-border/70 bg-card/60 p-4 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Sold per {product.unitLabel ?? "unit"}
          </p>
          <p className="font-serif text-2xl text-primary tabular-nums">{formatINR(price)}</p>
        </div>
      )}
    </div>
  );
}

function round(n: number, step: number): number {
  return Math.round(n / step) * step;
}
function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}