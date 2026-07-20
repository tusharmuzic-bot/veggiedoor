import { Link } from "@tanstack/react-router";
import { Star, Plus } from "lucide-react";
import type { Product } from "@/lib/veggie-data";
import { formatWeight } from "@/lib/veggie-data";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      to="/product/$slug"
      params={{ slug: product.slug }}
      className="group relative flex flex-col overflow-hidden rounded-3xl bg-card ring-1 ring-border/70 transition-all hover:-translate-y-1 hover:ring-primary/30"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <div className={`relative aspect-[4/3] overflow-hidden bg-gradient-to-br ${product.color}`}>
        <div className="absolute inset-0 grid place-items-center text-7xl transition-transform duration-500 group-hover:scale-110">
          <span aria-hidden>{product.emoji}</span>
        </div>
        <div className="absolute left-3 top-3 flex gap-1.5">
          {product.organic && (
            <span className="rounded-full bg-background/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary backdrop-blur">
              Organic
            </span>
          )}
          {product.bestSeller && (
            <span className="rounded-full bg-primary px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground">
              Bestseller
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-foreground truncate">{product.name}</h3>
          <span className="text-sm font-semibold text-foreground shrink-0">${product.price.toFixed(2)}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground truncate">
          {product.unit ?? formatWeight(product.defaultWeight)} · {product.origin.split(",")[0]}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Star className="size-3 fill-amber-400 text-amber-400" />
            <span className="font-medium text-foreground">{product.rating}</span>
            <span>({product.reviews})</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <Plus className="size-3" /> Add
          </span>
        </div>
      </div>
    </Link>
  );
}