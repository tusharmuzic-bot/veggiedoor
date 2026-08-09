/**
 * '''Do not make any visual modifications. The phrases I write are commands to understand what I want, not to be written down. Understand their content well, then execute what is required.'''
                                            
                                            Copy-paste this component to /components/ui folder:
```tsx
dropdown-menu-02.tsx
import {
  FaUserCircle,
  FaWallet,
  FaShieldAlt,
  FaMoon,
  FaSignOutAlt,
} from 'react-icons/fa';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const listItems = [
  {
    icon: FaUserCircle,
    label: 'View Profile',
    desc: 'See your public profile',
  },
  {
    icon: FaWallet,
    label: 'Wallet',
    desc: 'Manage balance & payments',
  },
  {
    icon: FaShieldAlt,
    label: 'Security',
    desc: 'Password & 2FA settings',
  },
  {
    icon: FaMoon,
    label: 'Appearance',
    desc: 'Theme & display',
  },
  {
    icon: FaSignOutAlt,
    label: 'Logout',
    desc: 'End your session',
    danger: true,
  },
];

const DropdownMenu2 = () => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='outline' size='icon'>
          <FaUserCircle />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align='end' className='w-56'>
        <div className='flex flex-col space-y-1 p-2'>
          <p className='text-sm font-medium leading-none'>Welcome back</p>
          <p className='text-xs leading-none text-muted-foreground'>
            Manage your account & settings
          </p>
        </div>

        <div className='h-px bg-border' />

        <div className='p-1'>
          {listItems.map((item, index) => (
            <DropdownMenuItem key={index} className='cursor-pointer'>
              <item.icon className='mr-2 h-4 w-4' />
              <div className='flex flex-col'>
                <span>{item.label}</span>
                <span className='text-[10px] text-muted-foreground'>
                  {item.desc}
                </span>
              </div>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default DropdownMenu2;
```

import { Footer2 } from './index';
import { FaDiscord, FaGithub, FaLinkedin, FaXTwitter } from 'react-icons/fa6';
import LogoIcon from '@/assets/logo-icon';

export default function Footer2Demo() {
  return (
    


      }
        brandName="Watermelon"
        tagline="Elevating teamwork to unprecedented heights."
        socialText="Connect with us"
        socialLinks={[
          {
            icon: ,
            href: '#',
            label: 'Discord',
          },
          {
            icon: ,
            href: '#',
            label: 'X (Twitter)',
          },
          {
            icon: ,
            href: '#',
            label: 'LinkedIn',
          },
          {
            icon: ,
            href: '#',
            label: 'GitHub',
          },
        ]}
        linkGroups={[
          {
            title: 'Explore',
            links: [
              { label: 'Platform', href: '#' },
              { label: 'Solutions', href: '#' },
              { label: 'Integrations', href: '#' },
              { label: 'Pricing', href: '#' },
              { label: 'Changelog', href: '#' },
            ],
          },
          {
            title: 'Organization',
            links: [
              { label: 'About Us', href: '#' },
              { label: 'Careers', href: '#' },
              { label: 'Legal', href: '#' },
              { label: 'Privacy Policy', href: '#' },
            ],
          },
        ]}
        newsletterSubtitle="The future of work is here."
        newsletterTitle="Join the Watermelon platform."
        newsletterPlaceholder="Enter email address"
        newsletterButtonText="Subscribe"
        copyright="© 2026 Watermelon Inc. All rights reserved."
        floatingIcon={}
      />
    


  );
}


index.tsx
import React from 'react';
import { Input } from '@/components/base-ui/input';
import { Button } from '@/components/base-ui/button';

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterLinkGroup {
  title: string;
  links: FooterLink[];
}

export interface SocialLink {
  icon: React.ReactNode;
  href: string;
  label: string;
}

export interface Footer2Props {
  logo: React.ReactNode;
  brandName: string;
  tagline: string;
  socialLinks: SocialLink[];
  socialText: string;
  linkGroups: FooterLinkGroup[];
  newsletterTitle: string;
  newsletterSubtitle: string;
  newsletterPlaceholder?: string;
  newsletterButtonText?: string;
  copyright: string;
  floatingIcon?: React.ReactNode;
}

export function Footer2({
  logo,
  brandName,
  tagline,
  socialLinks,
  socialText,
  linkGroups,
  newsletterTitle,
  newsletterSubtitle,
  newsletterPlaceholder = 'Enter email address',
  newsletterButtonText = 'Subscribe',
  copyright,
  floatingIcon,
}: Footer2Props) {
  return (
    


      



        


          


            


              

{logo}


              
                {brandName}
              
            



            


              


                {tagline}
              


            


          



          


            {socialText}
            


              {socialLinks.map((social, idx) => (
                
                  {social.icon}
                
              ))}
            


          


        



        


          {floatingIcon && (
            


              {floatingIcon}
            


          )}

          


            {linkGroups.map((group, idx) => (
              


                

{group.title}


                


                  {group.links.map((link, lIdx) => (
                    


                      
                        {link.label}
                      
                    


                  ))}
                


              


            ))}
          



          


            


              {copyright}
            



            


              


                


                  {newsletterSubtitle}
                


                


                  {newsletterTitle}
                


              


              

 e.preventDefault()}
              >
                
                
                  {newsletterButtonText}
                
              


            


          


        


      


    


  );
}
```
 */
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
import Footer2Demo from "@/components/ui/footer-v2/demo";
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

const TRUST = [
  { icon: Leaf, label: "Farm Fresh", note: "Harvested at dawn" },
  { icon: Truck, label: "Same-Day Delivery", note: "In under 4 hours" },
  { icon: ShieldCheck, label: "Quality Checked", note: "42-point inspection" },
  { icon: Sparkles, label: "AI Nutrition", note: "Guidance on every product" },
];

const FAQS = [
  {
    q: "How fresh are your vegetables?",
    a: "Every order is picked from partner farms within 24 hours of delivery — most within 12. Our cold-chain packing keeps produce at optimal temperature the entire way.",
  },
  {
    q: "Can I schedule delivery for a specific time?",
    a: "Yes. Pick any 20-minute slot up to two weeks out, from morning to late night — perfect for meal planning or a dinner party.",
  },
  {
    q: "What if something isn't perfect?",
    a: "Our 100% Fresh Guarantee means we refund or replace any item you're not delighted with — no questions, no receipts needed.",
  },
  {
    q: "Is packaging sustainable?",
    a: "Insulated, plant-based liners and paper cartons. Everything is compostable or curbside recyclable, and we credit you when you return crates.",
  },
  {
    q: "How does the AI nutrition assistant work?",
    a: "On every product page you can ask about calories, vitamins, benefits, cooking tips or health conditions. Answers scale to the weight you select.",
  },
];

function Home() {
  const bundle = useSiteBundle();
  const heroSection = bundle.sections.find((s) => s.key === "hero");
  const heroConfig = (heroSection?.config ?? {}) as {
    primary_cta?: { label: string; href: string };
    secondary_cta?: { label: string; href: string };
    stats?: Array<{ k: string; v: string }>;
  };
  const hydrated = useHydrated();
  const heroMedia = (bundle.settings.general ?? {}) as HeroSettings;
  const heroHeadline =
    heroMedia.hero_headline?.trim() ||
    heroSection?.title ||
    "Real food, still warm from the field.";
  const heroSubtitle =
    heroMedia.hero_subtitle?.trim() ||
    heroSection?.subtitle ||
    "Vegetables, fruits and herbs sourced direct from 40+ regional farms — cold-chained, same-day delivered, and priced without the middleman.";
  const heroPoster = resolveHeroPoster(heroMedia, "/", heroImage);
  const motionPrefs = useMotionPrefs();
  // Only accessibility (reduced motion) suppresses the hero video. saveData
  // used to also hide it, but the poster already loads first and the video
  // is preload="metadata", so the mobile-data cost is minimal and admins
  // expect uploads to appear even on cellular.
  const showHeroVideo =
    hydrated &&
    !!heroMedia.hero_video_enabled &&
    !!(heroMedia.hero_video_url || heroMedia.hero_video_hls_url) &&
    !motionPrefs.reduce;
  const testimonialsSection = bundle.sections.find((s) => s.key === "testimonials");
  const faqSection = bundle.sections.find((s) => s.key === "faq");
  const testimonials = bundle.testimonials;
  const faqs = bundle.faqs.length ? bundle.faqs.map((f) => ({ q: f.question, a: f.answer })) : FAQS;
  const sectionActive = (key: string) => !!bundle.sections.find((s) => s.key === key);
  const featured = BESTSELLERS;
  const seasonal = SEASONAL_PICKS;
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [recent, setRecent] = useState<RecentQuery[]>([]);

  useEffect(() => {
    setRecent(loadRecent());
  }, []);

  const persistRecent = useCallback((next: RecentQuery[]) => {
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* silent */
    }
  }, []);

  const pushRecent = useCallback(
    (q: string) => {
      const clean = q.trim();
      if (!clean) return;
      const next = [
        { query: clean, at: Date.now() },
        ...recent.filter((r) => r.query.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, RECENT_LIMIT);
      persistRecent(next);
    },
    [recent, persistRecent],
  );

  const results = useMemo<SearchResult[]>(() => {
    const list = deferredQuery.trim()
      ? searchProductsRanked(deferredQuery).map((h) => h.product)
      : PRODUCTS.slice(0, 6);
    return list.map((p) => ({
      name: p.name,
      meta: `${formatINR(basePriceINR(p))} · ${p.tagline}`,
      avatar: p.image,
      href: `/product/${p.slug}`,
      category: p.category,
    }));
  }, [deferredQuery]);

  const fallbackResults = useMemo<SearchResult[]>(
    () =>
      BESTSELLERS.slice(0, 4).map((p) => ({
        name: p.name,
        meta: `${formatINR(basePriceINR(p))} · ${p.tagline}`,
        avatar: p.image,
        href: `/product/${p.slug}`,
        category: p.category,
      })),
    [],
  );

  const trendingQueries = useMemo(
    () => ["Alphonso mango", "Tuscan kale", "Blueberries", "Fresh basil", "Ginger root"],
    [],
  );

  function openSearch() {
    setSearchOpen(true);
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          {/* The CMS hero media now renders inside the hero card (right column)
            instead of behind the copy — no more static photo sitting on top of
            the uploaded video. */}
          <div className="mx-auto grid max-w-[88rem] grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[0.85fr_1.15fr]">
            {/* LCP candidate: rendered opaque on first paint (no opacity gating) so
              the headline paints from SSR HTML before hydration. */}
            <motion.div initial={false} animate={{ y: 0 }} transition={{ duration: 0.6 }}>
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
                <span className="grid size-4 place-items-center rounded-full bg-primary/15 text-primary">
                  <Leaf className="size-2.5" />
                </span>
                {heroSection?.eyebrow ?? "Harvested this morning · Delivering across your city"}
              </div>
              <h1 className="mt-6 font-serif text-[3.25rem] font-normal leading-[0.95] tracking-[-0.03em] text-foreground text-balance sm:text-7xl md:text-[5.25rem] lg:text-[6.25rem]">
                {heroHeadline}
              </h1>
              <p className="mt-6 max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed text-pretty font-sans">
                {heroSubtitle}
              </p>

              <div className="relative mt-8 max-w-xl">
                <label htmlFor="hero-search" className="sr-only">
                  Search products
                </label>
                <button
                  type="button"
                  id="hero-search"
                  onClick={openSearch}
                  onFocus={openSearch}
                  aria-haspopup="dialog"
                  aria-expanded={searchOpen}
                  className="group relative flex w-full items-center gap-3 rounded-full border border-border/70 bg-card/80 p-2 pl-5 pr-2 text-left shadow-[var(--shadow-card)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[var(--shadow-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
                >
                  <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-110">
                    <Search className="size-4" aria-hidden />
                  </span>
                  <span className="flex-1 text-sm text-muted-foreground">
                    Search heirloom tomatoes, kale, alphonso mango…
                  </span>
                  <kbd className="hidden sm:inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-2 py-1 text-[10px] font-medium text-muted-foreground">
                    ⌘ K
                  </kbd>
                  <span className="ml-1 inline-flex min-h-10 items-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform group-hover:-translate-y-0.5">
                    Find
                  </span>
                </button>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  to={(heroConfig.primary_cta?.href ?? "/shop") as string}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
                >
                  {heroConfig.primary_cta?.label ?? "Instant Delivery"}{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  to={(heroConfig.secondary_cta?.href ?? "/shop") as string}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
                >
                  <Clock className="size-4" aria-hidden />{" "}
                  {heroConfig.secondary_cta?.label ?? "Schedule for Later"}
                </Link>
              </div>

              <dl className="mt-10 grid max-w-md grid-cols-3 gap-6">
                {(
                  heroConfig.stats ?? [
                    { k: "12", v: "Local farms" },
                    { k: "4h", v: "Avg delivery" },
                    { k: "4.9★", v: "Customer rating" },
                  ]
                ).map((s) => (
                  <div key={s.v}>
                    <dt className="font-serif text-4xl font-normal text-primary tracking-tight leading-none">
                      {s.k}
                    </dt>
                    <dd className="mt-2 text-[10px] sm:text-xs text-muted-foreground uppercase tracking-[0.18em] font-semibold">
                      {s.v}
                    </dd>
                  </div>
                ))}
              </dl>
            </motion.div>

            {/* LCP image wrapper: no opacity/scale entrance so the preloaded hero
              paints immediately instead of waiting on hydration. */}
            <motion.div
              className="relative"
              initial={false}
              animate={{ scale: 1 }}
              transition={{ duration: 0.8, delay: 0.1 }}
            >
              <div className="absolute -inset-8 -z-10 rounded-[3rem] bg-gradient-to-br from-primary/10 via-accent-warm/10 to-transparent blur-3xl" />
              <div className="overflow-hidden rounded-[2.5rem] ring-1 ring-border/70 shadow-[var(--shadow-card)] lg:-mr-6 xl:-mr-16">
                {showHeroVideo ? (
                  <HeroPlayer
                    src={heroMedia.hero_video_url}
                    mobileSrc={heroMedia.hero_video_url_mobile}
                    webmSrc={heroMedia.hero_video_url_webm}
                    hlsUrl={heroMedia.hero_video_hls_url}
                    poster={heroPoster}
                    className="aspect-[4/5] h-full w-full object-cover object-center sm:aspect-[16/10] lg:aspect-[4/5] lg:max-h-[76vh] xl:aspect-[3/4]"
                  />
                ) : (
                  <img
                    src={heroPoster || heroImage}
                    alt="Overhead shot of fresh vegetables and fruits"
                    width={1600}
                    height={1200}
                    fetchPriority="high"
                    loading="eager"
                    decoding="async"
                    className="aspect-[4/5] h-full w-full object-cover object-center sm:aspect-[16/10] lg:aspect-[4/5] lg:max-h-[76vh] xl:aspect-[3/4]"
                  />
                )}
              </div>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.6 }}
                className="absolute -bottom-6 -left-6 hidden max-w-[220px] rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:block"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span className="size-2 animate-pulse rounded-full bg-primary" /> Live order
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  Arriving in <span className="text-primary">14 min</span>
                </p>
                <p className="text-xs text-muted-foreground">Basket of 8 items</p>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.8 }}
                className="absolute -top-4 -right-4 hidden rounded-2xl border border-border bg-card p-3 shadow-[var(--shadow-card)] sm:block"
              >
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Sparkles className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-foreground">AI Nutrition</p>
                    <p className="text-[10px] text-muted-foreground">On every product</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Trust strip */}
        <section className="border-y border-border/60 bg-card/40">
          <div className="mx-auto max-w-7xl grid grid-cols-2 gap-6 px-6 py-8 md:grid-cols-4">
            {TRUST.map((t, i) => (
              <Reveal
                key={t.label}
                direction="up"
                delay={i * 0.06}
                className="flex items-center gap-3"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <t.icon className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{t.label}</p>
                  <p className="text-xs text-muted-foreground truncate">{t.note}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Categories */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
          <Reveal direction="up" className="flex items-end justify-between mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                Shop by category
              </p>
              <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
                Curated categories
              </h2>
            </div>
          </Reveal>
          <div
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
            style={{ perspective: "1200px" }}
          >
            {CATEGORIES.map((c, i) => {
              const Icon = CATEGORY_ICONS[c.slug] ?? Leaf;
              return (
                <motion.div
                  key={c.slug}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.5, delay: i * 0.05, ease: "easeOut" }}
                  whileHover={{ rotateX: -4, rotateY: 4, translateY: -6 }}
                  style={{ transformStyle: "preserve-3d" }}
                >
                  <Link
                    to="/category/$slug"
                    params={{ slug: c.slug }}
                    className="group relative block aspect-[4/5] overflow-hidden rounded-3xl ring-1 ring-border/70 shadow-[var(--shadow-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {c.image && (
                      <img
                        src={c.image}
                        alt={`${c.name} category — fresh ${c.name.toLowerCase()} from VeggieDoor`}
                        width={800}
                        height={1000}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/0 to-primary/20 opacity-0 mix-blend-overlay transition-opacity duration-500 group-hover:opacity-100" />
                    <span className="absolute right-4 top-4 grid size-11 place-items-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md transition-transform duration-500 group-hover:scale-110 group-hover:rotate-[-6deg]">
                      <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/70">
                        {String(i + 1).padStart(2, "0")}
                      </p>
                      <h3 className="mt-1 font-serif text-2xl font-normal leading-none tracking-tight text-white">
                        {c.name}
                      </h3>
                      <p className="mt-1.5 text-xs text-white/75 truncate">{c.short}</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-white/90 transition-transform group-hover:translate-x-1">
                        Explore <ArrowRight className="size-3" aria-hidden />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Featured products */}
        <section className="bg-muted/30 border-y border-border/60">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
            <div className="flex items-end justify-between mb-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                  Today's harvest
                </p>
                <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
                  Bestsellers this week
                </h2>
              </div>
              <Link
                to="/category/$slug"
                params={{ slug: "seasonal" }}
                className="hidden sm:inline text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                Browse all →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featured.map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} />
              ))}
            </div>
          </div>
        </section>

        {/* Seasonal */}
        {seasonal.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
            <div className="flex items-end justify-between mb-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                  At their peak
                </p>
                <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
                  In season right now
                </h2>
              </div>
              <Link
                to="/category/$slug"
                params={{ slug: "seasonal" }}
                className="hidden sm:inline text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                See all →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {seasonal.map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} />
              ))}
            </div>
          </section>
        )}

        {/* Why VeggieDoor */}
        <section className="mx-auto max-w-7xl px-6 py-24">
          <div className="grid gap-12 md:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "Certified harvest",
                body: "Every partner farm passes a 42-point soil and water quality assessment before joining VeggieDoor.",
              },
              {
                icon: Truck,
                title: "Cold-chain speed",
                body: "Temperature-controlled transit locks in nutrition and crispness from field to your kitchen.",
              },
              {
                icon: Sparkles,
                title: "AI Nutrition Assistant",
                body: "Ask anything about calories, vitamins, benefits or recipes — answers scale to the weight you pick.",
              },
            ].map((f) => (
              <div key={f.title}>
                <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-6 font-serif text-3xl font-normal text-foreground tracking-tight">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed max-w-sm">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonials */}
        <section className="bg-card border-y border-border/60">
          <div className="mx-auto max-w-7xl px-6 py-24">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              Loved by kitchens
            </p>
            <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95] max-w-2xl">
              Real reviews from real customers.
            </h2>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure
                  key={t.id}
                  className="rounded-3xl border border-border/60 bg-background p-6"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <div className="flex gap-1 text-amber-400">
                    {[...Array(t.rating ?? 5)].map((_, i) => (
                      <Star key={i} className="size-4 fill-current" />
                    ))}
                  </div>
                  <blockquote className="mt-4 text-sm leading-relaxed text-foreground">
                    "{t.quote}"
                  </blockquote>
                  <figcaption className="mt-6 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{t.name}</span>
                    {t.city ? ` · ${t.city}` : ""}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-4xl px-6 py-24">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Questions</p>
            <h2 className="mt-2 font-serif text-4xl md:text-5xl font-black text-foreground tracking-tight">
              Everything you might ask.
            </h2>
          </div>
          <div className="mt-12 space-y-3">
            {faqs.map((f) => (
              <details
                key={f.q}
                className="group rounded-2xl border border-border/60 bg-card p-5 open:shadow-[var(--shadow-card)]"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                  {f.q}
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Footer2Demo />

      {searchOpen && (
        <Suspense fallback={null}>
          <SearchModal
            modal
            open={searchOpen}
            onOpenChange={setSearchOpen}
            placeholder="Search vegetables, fruits, herbs…"
            onQueryChange={setQuery}
            results={results}
            fallbackResults={fallbackResults}
            trendingQueries={trendingQueries}
            persistHighlightKey="veggiedoor:hero-search-highlight"
            categoryFilters={CATEGORIES.map((c) => ({
              label: c.name,
              slug: c.slug,
              icon: <Sparkle className="h-3 w-3" />,
            }))}
            recent={recent}
            onSelectRecent={(q) => setQuery(q)}
            onClearRecent={() => persistRecent([])}
            onSubmitQuery={(q) => {
              const hit = searchProductsRanked(q, 1)[0];
              if (hit) {
                pushRecent(q);
                setSearchOpen(false);
                navigate({ to: "/product/$slug", params: { slug: hit.product.slug } });
              }
            }}
            onSelectResult={(r) => {
              const slug = r.href?.replace(/^\/product\//, "");
              const product = slug ? getProduct(slug) : undefined;
              if (product) {
                pushRecent(product.name);
                setSearchOpen(false);
                navigate({ to: "/product/$slug", params: { slug: product.slug } });
              }
            }}
            tags={[]}
            quickActions={CATEGORIES.slice(0, 3).map((c) => ({
              label: `Browse ${c.name}`,
              icon: <Plus className="h-[15px] w-[15px]" />,
              shortcut: c.slug[0]?.toUpperCase(),
              onClick: () => {
                setSearchOpen(false);
                navigate({ to: "/category/$slug", params: { slug: c.slug } });
              },
            }))}
            files={[
              {
                name: "Seasonal harvest guide",
                ext: ".pdf",
                icon: <FileArrowDown className="h-[15px] w-[15px]" />,
                verified: true,
              },
            ]}
          />
        </Suspense>
      )}
    </div>
  );
}
