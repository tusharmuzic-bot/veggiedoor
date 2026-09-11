import { Link } from "@tanstack/react-router";
import { Star, Plus, Heart, Check } from "lucide-react";
import { motion } from "framer-motion";
import { memo, useRef, useState } from "react";
import type { Product } from "@/lib/veggie-data";
import { formatWeight, formatINR, basePriceINR } from "@/lib/veggie-data";
import { useCart, useWishlist } from "@/lib/store";
import { flyToCart } from "@/lib/fly-to-cart";
import { playSfx } from "@/lib/sfx";
import { useTilt } from "@/lib/use-tilt";

function ProductCardImpl({ product, index = 0 }: { product: Product; index?: number }) {
  const addToCart = useCart((s) => s.add);
  const toggleWish = useWishlist((s) => s.toggle);
  const wished = useWishlist((s) => s.has(product.slug));
  const [added, setAdded] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const tiltRef = useTilt<HTMLAnchorElement>({ max: 5, scale: 1.01 });

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    playSfx("add");
    flyToCart(btnRef.current, product.image);
    addToCart(product.slug, product.defaultWeight, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  const handleWish = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    playSfx("click");
    toggleWish(product.slug);
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, delay: Math.min(index * 0.05, 0.4), ease: "easeOut" }}
      style={{ perspective: 1000 }}
      className="[content-visibility:auto] [contain-intrinsic-size:340px]"
    >
      <Link
        ref={tiltRef}
        to="/product/$slug"
        params={{ slug: product.slug }}
        data-image-entity="product"
        data-image-slug={product.slug}
        data-image-surface="product-card"
        className="group relative flex flex-col overflow-hidden rounded-3xl bg-card ring-1 ring-border/70 h-full will-change-transform [transform-style:preserve-3d] transition-[box-shadow,ring-color,transform] duration-300 hover:ring-primary/40"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        {/* Floating glass sheen — hover only, pointer-events off */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100 [background:radial-gradient(120%_60%_at_50%_-10%,hsl(var(--primary)/0.18),transparent_60%)]"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-[inherit] opacity-0 ring-1 ring-white/20 transition-opacity duration-500 group-hover:opacity-100"
        />
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          {!imageLoaded ? (
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-muted"
            />
          ) : null}
          <img
            src={product.image}
            alt={product.name}
            width={800}
            height={800}
            loading={index < 4 ? "eager" : "lazy"}
            fetchPriority={index < 2 ? "high" : "auto"}
            decoding="async"
            onLoad={() => setImageLoaded(true)}
            className={`h-full w-full object-cover transition-[opacity,transform] duration-500 group-hover:scale-110 ${imageLoaded ? "opacity-100" : "opacity-0"}`}
          />
          <div className="absolute left-3 top-3 flex gap-1.5">
            {product.organic && (
              <span className="rounded-full bg-background/95 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary backdrop-blur">
                Organic
              </span>
            )}
            {product.bestSeller && (
              <span className="rounded-full bg-primary px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground">
                Bestseller
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleWish}
            className={`absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-background/90 backdrop-blur transition-all hover:text-rose-500 ${wished ? "text-rose-500 opacity-100" : "text-muted-foreground opacity-0 group-hover:opacity-100"}`}
            aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={wished}
          >
            <Heart className={`size-4 ${wished ? "fill-current" : ""}`} />
          </button>
        </div>
        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-foreground truncate tracking-tight">
              {product.name}
            </h3>
            <span className="font-serif text-lg sm:text-xl font-normal text-primary shrink-0 tracking-tight leading-none">
              {formatINR(basePriceINR(product))}
            </span>
          </div>
          <p className="mt-1 text-[10px] sm:text-xs text-muted-foreground truncate">
            {product.unit ?? formatWeight(product.defaultWeight)} · {product.origin.split(",")[0]}
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-4">
            <div className="flex items-center gap-1 text-[10px] sm:text-xs text-muted-foreground">
              <Star className="size-3 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-foreground">{product.rating}</span>
              <span className="hidden xs:inline">({product.reviews})</span>
            </div>

            <button
              type="button"
              ref={btnRef}
              onClick={handleAdd}
              className={`inline-flex min-h-8 sm:min-h-9 items-center gap-1 rounded-full px-2.5 sm:px-3 py-1.5 text-[10px] sm:text-xs font-semibold transition-all active:scale-90 ${added ? "bg-primary text-primary-foreground scale-110" : "bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground hover:scale-105"}`}
            >

              {added ? (
                <>
                  <Check className="size-3" /> Added
                </>
              ) : (
                <>
                  <Plus className="size-3" /> Add
                </>
              )}
            </button>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export const ProductCard = memo(ProductCardImpl);
