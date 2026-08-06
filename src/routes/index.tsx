import { absUrl, seoHead } from "@/lib/seo-head";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Clock,
  Leaf,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Salad,
  Carrot,
  Sprout,
  Grape,
  Apple,
  Flower2,
  Wheat,
} from "lucide-react";
import { motion } from "framer-motion";
import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Sparkle, Plus, FileArrowDown } from "@phosphor-icons/react";
import heroImage from "@/assets/hero-harvest.jpg";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import { type SearchResult, type RecentQuery } from "@/components/veggie/SearchModal";
import { Reveal } from "@/components/veggie/Reveal";
import { HeroPlayer } from "@/components/veggie/HeroPlayer";
import { resolveHeroPoster } from "@/lib/hero-poster";
import { useMotionPrefs } from "@/lib/motion-prefs";

// Lazy — the hero opens the modal only on user interaction, so keep it
// off the critical path for the landing page.
const SearchModal = lazy(() =>
  import("@/components/veggie/SearchModal").then((m) => ({ default: m.SearchModal })),
);
import {
  BESTSELLERS,
  CATEGORIES,
  PRODUCTS,
  SEASONAL_PICKS,
  basePriceINR,
  formatINR,
  getProduct,
  searchProductsRanked,
} from "@/lib/veggie-data";
import { useSiteBundle } from "@/lib/use-site-bundle";
import { useHydrated } from "@/hooks/use-hydrated";

type HeroSettings = {
  hero_video_url?: string;
  hero_video_url_mobile?: string;
  hero_video_url_webm?: string;
  hero_video_hls_url?: string;
  hero_video_enabled?: boolean;
  hero_poster_url?: string;
  hero_poster_overrides?: string;
  hero_overlay_opacity?: number;
  hero_headline?: string;
  hero_subtitle?: string;
};

const CATEGORY_ICONS: Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  leafy: Salad,
  root: Carrot,
  seasonal: Wheat,
  organic: Sprout,
  exotic: Grape,
  fruits: Apple,
  herbs: Leaf,
  essentials: Flower2,
};

const RECENT_KEY = "veggiedoor:recent-searches";
const RECENT_LIMIT = 6;

function loadRecent(): RecentQuery[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((r) => typeof r?.query === "string") : [];
  } catch {
    return [];
  }
}

export const Route = createFileRoute("/")({
  component: Home,
  head: () => {
    const seo = seoHead({
      path: "/",
      title: "VeggieDoor Fresh Grocery Delivery",
      description:
        "Order fresh vegetables, fruits, herbs, and kitchen essentials from VeggieDoor with same-day delivery and live order tracking.",
      image: heroImage,
    });
    return {
      meta: seo.meta,
      links: [
        ...seo.links,
        { rel: "icon", href: "/og-image.png" },
        { rel: "preload", as: "image", href: heroImage, fetchPriority: "high" },
        { rel: "preload", as: "video", href: "/hero-video.mp4", type: "video/mp4" },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "VeggieDoor",
            url: "https://www.veggiedoor.com",
            potentialAction: {
              "@type": "SearchAction",
              target: "https://www.veggiedoor.com/shop?q={search_term_string}",
              "query-input": "required name=search_term_string",
            },
          }),
        },
      ],
    };
  },
});
