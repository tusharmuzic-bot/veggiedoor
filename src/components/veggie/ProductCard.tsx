import { Link } from "@tanstack/react-router";
import { Star, Plus, Heart, Minus } from "lucide-react";
import { motion } from "framer-motion";
import { memo, useRef, useState } from "react";
import type { Product } from "@/lib/veggie-data";
import { formatWeight, formatINR, basePriceINR } from "@/lib/veggie-data";
import { useCart, useWishlist } from "@/lib/store";
import { flyToCart } from "@/lib/fly-to-cart";
import { playSfx } from "@/lib/sfx";
import { useTilt } from "@/lib/use-tilt";
import { Button } from "@/components/ui/button";
import { productImageSrcSet } from "@/lib/asset-url";

function ProductCardImpl({ product, index = 0 }: { product: Product; index?: number }) {
  const addToCart = useCart((s) => s.add);
  const setQty = useCart((s) => s.setQty);
  const quantity = useCart(
    (s) => s.items.find((item) => item.slug === product.slug && item.weightGrams === product.defaultWeight)?.qty ?? 0,
  );
  const toggleWish = useWishlist((s) => s.toggle);
  const wished = useWishlist((s) => s.has(product.slug));
  const [imageLoaded, setImageLoaded] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const tiltRef = useTilt<HTMLAnchorElement>({ max: 5, scale: 1.01 });

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    playSfx("add");
    flyToCart(btnRef.current, product.image);
    addToCart(product.slug, product.defaultWeight, 1);
  };

  const changeQuantity = (e: React.MouseEvent, next: number) => {
    e.preventDefault();
    e.stopPropagation();
    playSfx("click");
    setQty(product.slug, product.defaultWeight, next);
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
      <article
        data-image-entity="product"
        data-image-slug={product.slug}
        data-image-surface="product-card"
        className="group relative flex h-full flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border/70 will-change-transform [transform-style:preserve-3d] transition-[box-shadow,ring-color,transform] duration-300 hover:ring-primary/40 sm:rounded-3xl"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        {/* Floating glass sheen — hover only, pointer-events off */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity duration-500 group-hover:opacity-100 sm:rounded-3xl [background:radial-gradient(120%_60%_at_50%_-10%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent_60%)]"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-[inherit] opacity-0 ring-1 ring-white/20 transition-opacity duration-500 group-hover:opacity-100"
        />
        <Link
          ref={tiltRef}
          to="/product/$slug"
          params={{ slug: product.slug }}
          data-image-entity="product"
          data-image-slug={product.slug}
          data-image-surface="product-card"
          className="relative block aspect-square overflow-hidden bg-muted sm:aspect-[4/3]"
          aria-label={`View ${product.name}`}
        >
          {!imageLoaded ? (
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-muted"
            />
          ) : null}
          <img
            src={product.image}
            srcSet={productImageSrcSet(product.image)}
            alt={product.name}
            width={600}
            height={600}
            sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw"
            loading="lazy"
            fetchPriority="auto"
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
          <Button
            type="button"
            onClick={handleWish}
            variant="ghost"
            size="icon"
            className={`absolute right-2 top-2 size-9 rounded-full bg-background/90 backdrop-blur transition-all hover:text-destructive sm:right-3 sm:top-3 ${wished ? "text-destructive opacity-100" : "text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100"}`}
            aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={wished}
          >
            <Heart className={`size-4 ${wished ? "fill-current" : ""}`} />
          </Button>
        </Link>
        <div className="flex flex-1 flex-col p-3 sm:p-4">
          <Link to="/product/$slug" params={{ slug: product.slug }} className="min-w-0">
            <h3 className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-foreground sm:min-h-0 sm:text-base sm:leading-normal">
              {product.name}
            </h3>
          </Link>
          <p className="mt-1 text-[10px] sm:text-xs text-muted-foreground truncate">
            {product.unit ?? formatWeight(product.defaultWeight)} · {product.origin.split(",")[0]}
          </p>
          <div className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground sm:text-xs">
              <Star className="size-3 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-foreground">{product.rating}</span>
              <span className="hidden xs:inline">({product.reviews})</span>
          </div>
          <div className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 pt-3">
            <span className="min-w-0 font-serif text-lg font-normal leading-none text-primary sm:text-xl">
              {formatINR(basePriceINR(product))}
            </span>
            {quantity > 0 ? (
              <div className="grid h-10 grid-cols-[2.5rem_2rem_2.5rem] items-center overflow-hidden rounded-lg bg-primary text-primary-foreground" aria-label={`${product.name} quantity controls`}>
                <Button variant="ghost" size="icon" onClick={(event) => changeQuantity(event, quantity - 1)} className="size-10 rounded-none text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground" aria-label={`Remove one ${product.name}`}><Minus /></Button>
                <span className="text-center text-sm font-bold tabular-nums" aria-live="polite">{quantity}</span>
                <Button variant="ghost" size="icon" onClick={handleAdd} ref={btnRef} className="size-10 rounded-none text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground" aria-label={`Add another ${product.name}`}><Plus /></Button>
              </div>
            ) : (
              <Button type="button" ref={btnRef} onClick={handleAdd} variant="outline" className="h-10 min-w-20 rounded-lg border-primary/40 px-3 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground"><Plus /> Add</Button>
            )}
          </div>
        </div>
      </article>
    </motion.div>
  );
}

export const ProductCard = memo(ProductCardImpl);
