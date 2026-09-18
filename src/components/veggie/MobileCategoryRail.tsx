import { Link } from "@tanstack/react-router";
import { Leaf, Salad, Carrot, Sprout, Grape, Apple, Flower2, Wheat } from "lucide-react";
import { CATEGORIES } from "@/lib/veggie-data";

const ICONS: Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  leafy: Salad,
  root: Carrot,
  seasonal: Wheat,
  organic: Sprout,
  exotic: Grape,
  fruits: Apple,
  herbs: Leaf,
  essentials: Flower2,
};

/**
 * Mobile-only quick category rail. Horizontally scrollable, never widens the
 * page, and links straight into the real category routes.
 */
export function MobileCategoryRail() {
  return (
    <nav aria-label="Shop by category" className="w-full overflow-hidden md:hidden">
      <ul className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto px-3 pb-1 pt-2">
        <li className="snap-start">
          <Link
            to="/shop"
            search={{ q: undefined, category: undefined, mode: "instant" }}

            className="flex min-h-11 w-16 flex-col items-center gap-1 rounded-lg px-1 py-1 text-[10px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
              <Leaf className="size-5" aria-hidden />
            </span>
            <span className="truncate">All</span>
          </Link>
        </li>
        {CATEGORIES.map((c) => {
          const Icon = ICONS[c.slug] ?? Leaf;
          return (
            <li key={c.slug} className="snap-start">
              <Link
                to="/category/$slug"
                params={{ slug: c.slug }}
                className="flex min-h-11 w-16 flex-col items-center gap-1 rounded-lg px-1 py-1 text-[10px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="grid size-11 place-items-center overflow-hidden rounded-xl bg-muted text-primary">
                  {c.image ? (
                    <img
                      src={c.image}
                      alt=""
                      width={88}
                      height={88}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  ) : (
                    <Icon className="size-5" aria-hidden />
                  )}
                </span>
                <span className="w-full truncate text-center">{c.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
