import { Link } from "@tanstack/react-router";
import { Star, Plus, Heart } from "lucide-react";
import { motion } from "framer-motion";
import { memo } from "react";
import type { Product } from "@/lib/veggie-data";
import { formatWeight } from "@/lib/veggie-data";

function ProductCardImpl({ product, index = 0 }: { product: Product; index?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, delay: Math.min(index * 0.05, 0.4), ease: "easeOut" }}
    >
      <Link
        to="/product/$slug"
        params={{ slug: product.slug }}
        className="group relative flex flex-col overflow-hidden rounded-3xl bg-card ring-1 ring-border/70 transition-all hover:-translate-y-1.5 hover:ring-primary/40 h-full"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          <img
            src={product.image}
            alt={product.name}
            width={800}
            height={800}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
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
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
            className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-background/90 text-muted-foreground opacity-0 backdrop-blur transition-all group-hover:opacity-100 hover:text-rose-500"
            aria-label="Add to wishlist"
          >
            <Heart className="size-4" />
          </button>
        </div>
        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-base font-semibold text-foreground truncate tracking-tight">{product.name}</h3>
            <span className="font-serif text-xl font-normal text-primary shrink-0 tracking-tight leading-none">${product.price.toFixed(2)}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground truncate">
            {product.unit ?? formatWeight(product.defaultWeight)} · {product.origin.split(",")[0]}
          </p>
          <div className="mt-auto flex items-center justify-between gap-3 pt-4">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Star className="size-3 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-foreground">{product.rating}</span>
              <span>({product.reviews})</span>
            </div>
            <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <Plus className="size-3" /> Add
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export const ProductCard = memo(ProductCardImpl);