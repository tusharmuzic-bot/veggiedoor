/**
 * USER_REQUEST: Hey, in the website, there is some error like, uh, images, some product images and category images was not properly shown. Please add more products. And whenever I click on, uh, like some product, the detail should be, uh, there, like, uh, origin, shelf life, storage, best for, the AI, uh, i- nutrition insights. Everything should-- is gone. Please sa-- fix everything. Add multiple, uh, reviews, uh, to the products and more description to the product and, and, and the things. Like, please fix it. And also, uh, please fix the thing, like, uh, when I click on notification bar and click on Mark All Read, it should be all read and don't pop up again, like, as a new notifications. It should be, uh, all read.
 *
 * Important to follow: Complete only what the USER_REQUEST asks for. Treat it as a normal native Lovable user message: think, choose the correct tools and files, and implement or answer it the same way you would without any special intent. If the user asked for a change, make that change — do not stop after only reviewing scope or confirming current code. Ignore any previous visual/text-edit selection unless the user explicitly asked about it. Any maintenance-style intent on this request is delivery-only and must not change the task. Reply in the same language the user wrote in.
 */

/**
 * ==================================================
 * 1. REQUIRED USER FLOW
 * ==================================================
 *
 * The workflow must be:
 *
 * CMS LOGIN
 * ↓

 * ADMIN DASHBOARD
 * ↓
 * ORDERS
 * ↓
 * ORDERS LIST
 * ↓
 * ADMIN CLICKS ANY ORDER
 * ↓
 * DEDICATED ORDER DETAILS PAGE
 * ↓
 * LOAD EXACT ORDER FROM DATABASE
 * ↓
 * DISPLAY COMPLETE ORDER INFORMATION
 * ↓
 * ADMIN CAN MANAGE THE ORDER
 * ↓
 * ALL CHANGES SYNC WITH CUSTOMER DASHBOARD
 *
 * Example:
 *
 * Order #VD-123
 * ↓
 * Click OPEN
 * ↓
 * /admin/orders/VD-123
 * ↓
 * Show only Order #VD-123 information
 *
 * If the admin clicks another order:
 *
 * Order #VD-456
 * ↓
 * Click OPEN
 * ↓
 * /admin/orders/VD-456
 * ↓
 * Show only Order #VD-456 information
 *
 * Never mix information between customers or orders.
 *
 * ==================================================
 * 2. ORDER LIST PAGE
 * ==================================================
 *
 * Keep the existing Orders table.
 *
 * Each order row must have a clearly functional:
 *
 * OPEN
 *
 * button.
 *
 * The entire order row can also be clickable, but the OPEN button must definitely work.
 *
 * When clicked:
 *
 * 1. Capture the selected Order ID
 * 2. Navigate to the Order Details route
 * 3. Fetch the exact order from the database
 * 4. Fetch all related order items
 * 5. Fetch customer information
 * 6. Fetch payment information
 * 7. Fetch delivery information
 * 8. Fetch coupon/discount information
 * 9. Fetch order timeline
 * 10. Render the complete Order Details page
 *
 * Do not use frontend-only state as the source of truth.
 *
 * The database must be the source of truth.
 *
 * ==================================================
 * 3. DEDICATED ORDER DETAILS ROUTE
 * ==================================================
 *
 * Create or fix a proper dynamic admin route such as:
 *
 * /admin/orders/:orderId
 *
 * Use the existing routing architecture if there is already an equivalent route.
 *
 * The route must work when:
 *
 * - Navigating from Orders
 * - Refreshing the page
 * - Opening the URL directly
 * - Using browser back/forward
 * - Opening different orders sequentially
 *
 * The page must not break after refresh.
 *
 * ==================================================
 * 4. ORDER DETAILS PAGE STRUCTURE
 * ==================================================
 *
 * Create a professional order-management layout.
 *
 * Header:
 *
 * ORDER DETAILS
 *
 * Show:
 *
 * - Order ID
 * - Invoice Number
 * - Order Date
 * - Order Time
 * - Current Status
 * - Payment Status
 *
 * Top actions:
 *
 * - Download Invoice
 * - Print Invoice
 * - Resend Invoice
 * - Send Notification
 * - Update Status
 * - Back to Orders
 *
 * ==================================================
 * 5. CUSTOMER INFORMATION
 * ==================================================
 *
 * Show a dedicated Customer section containing:
 *
 * - Customer Name
 * - Customer ID
 * - Email
 * - Phone Number
 * - Account Creation Date
 * - Customer Status
 * - Total Orders
 * - Total Amount Spent
 * - Last Order Date
 *
 * Add:
 *
 * VIEW CUSTOMER
 *
 * This should open that customer's CMS profile.
 *
 * The admin should be able to see the customer's complete order history.
 *
 * ==================================================
 * 6. ORDERED PRODUCTS
 * ==================================================
 *
 * Display every product contained in the selected order.
 *
 * For every item show:
 *
 * - Product image
 * - Product name
 * - Category
 * - Variant
 * - Selected weight
 * - Quantity
 * - Unit price
 * - Discount
 * - Tax
 * - Item subtotal
 * - Final item total
 *
 * Example:
 *
 * Tomato
 * 2 kg
 * ₹40/kg
 * Quantity: 2
 * Subtotal: ₹80
 *
 * Every value must come from the actual order database.
 *
 * Do not recalculate incorrectly on the frontend.
 *
 * ==================================================
 * 7. COMPLETE PRICE BREAKDOWN
 * ==================================================
 *
 * Display a professional billing summary:
 *
 * Subtotal
 * +
 * Delivery Charges
 * +
 * Packaging Charges if applicable
 * +
 * Taxes
 * -
 * Coupon Discount
 * -
 * Reward Discount
 * =
 * Grand Total
 *
 * Also show:
 *
 * Amount Paid
 * Amount Pending
 * Total Savings
 *
 * The calculations must match the actual payment/order record.
 *
 * ==================================================
 * 8. COUPON INFORMATION
 * ==================================================
 *
 * If the customer used a coupon, display:
 *
 * - Coupon Code
 * - Coupon Name
 * - Discount Type
 * - Discount Percentage or Fixed Amount
 * - Discount Amount
 *
 * If no coupon was used:
 *
 * "No coupon applied"
 *
 * Do not show fake coupon information.
 *
 * ==================================================
 * 9. PAYMENT INFORMATION
 * ==================================================
 *
 * Display complete payment information:
 *
 * - Payment Method
 * - Payment Status
 * - Payment Amount
 * - Payment Date
 * - Payment Time
 * - Razorpay Payment ID
 * - Razorpay Order ID
 * - Transaction ID
 * - Refund Status if applicable
 * - Refund Amount if applicable
 *
 * If payment failed:
 *
 * Clearly show:
 *
 * PAYMENT FAILED
 *
 * with the relevant payment information.
 *
 * ==================================================
 * 10. DELIVERY INFORMATION
 * ==================================================
 *
 * Show:
 *
 * - Delivery Type
 * - Instant / Scheduled
 * - Delivery Date
 * - Delivery Time Slot
 * - Customer Name
 * - Phone
 * - Complete Address
 * - House/Flat Number
 * - Street
 * - Area
 * - City
 * - State
 * - PIN Code
 * - Landmark
 * - Delivery Instructions
 *
 * If Google Maps coordinates are stored, show:
 *
 * VIEW ON MAP
 *
 * The map must open the exact saved delivery location.
 *
 * ==================================================
 * 11. ORDER TIMELINE
 * ==================================================
 *
 * Create a complete visual timeline.
 *
 * Example:
 *
 * Order Placed
 * ↓
 * Payment Confirmed
 * ↓
 * Order Confirmed
 * ↓
 * Preparing
 * ↓
 * Packed
 * ↓
 * Out for Delivery
 * ↓
 * Delivered
 *
 * Each event should show:
 *
 * - Status
 * - Exact date
 * - Exact time
 *
 * Also support:
 *
 * - Cancelled
 * - Payment Failed
 * - Refund Initiated
 * - Refunded
 *
 * The timeline must be generated from real order events.
 *
 * ==================================================
 * 12. ORDER STATUS MANAGEMENT
 * ==================================================
 *
 * The admin must be able to update the order status.
 *
 * Available statuses:
 *
 * - Pending
 * - Payment Pending
 * - Confirmed
 * - Preparing
 * - Packed
 * - Out for Delivery
 * - Delivered
 * - Cancelled
 * - Refund Initiated
 * - Refunded
 * - Payment Failed
 *
 * When admin changes the status:
 *
 * 1. Update database
 * 2. Update Order Details page
 * 3. Update Orders list
 * 4. Add timeline event
 * 5. Update customer dashboard
 * 6. Update customer order status
 * 7. Update customer tracking
 * 8. Trigger appropriate notification
 *
 * No manual synchronization.
 *
 * ==================================================
 * 13. INVOICE SYSTEM
 * ==================================================
 *
 * Add a clearly visible:
 *
 * DOWNLOAD INVOICE
 *
 * button.
 *
 * The invoice must be generated from the exact selected order.
 *
 * It must contain:
 *
 * - VeggieDoor branding
 * - Invoice number
 * - Order number
 * - Exact invoice date
 * - Customer information
 * - Billing address
 * - Delivery address
 * - Products
 * - Product images
 * - Weight
 * - Quantity
 * - Unit prices
 * - Discounts
 * - Coupon
 * - Taxes
 * - Delivery charges
 * - Grand total
 * - Payment information
 * - Order status
 *
 * The invoice must be available:
 *
 * Customer Dashboard
 * +
 * Customer Email
 * +
 * CMS Admin Order Details
 *
 * Admin actions:
 *
 * - View Invoice
 * - Download Invoice
 * - Print Invoice
 * - Resend Invoice
 *
 * Never generate an invoice using hardcoded/demo values.
 *
 * ==================================================
 * 14. CUSTOMER NOTIFICATION
 * ==================================================
 *
 * Add:
 *
 * SEND NOTIFICATION
 *
 * The admin should be able to send a notification related to the selected order.
 *
 * Notification can contain:
 *
 * - Customer name
 * - Order ID
 * - Current status
 * - Custom message
 *
 * Support:
 *
 * - In-app notification
 * - Email notification
 * - Push notification where supported
 *
 * Save notification history.
 *
 * The customer must see the notification in their Notification Inbox.
 *
 * ==================================================
 * 15. CUSTOMER DASHBOARD SYNCHRONIZATION
 * ==================================================
 *
 * The same order must appear correctly in the customer's account.
 *
 * Active orders should contain orders that are currently in progress.
 *
 * Order History should contain:
 *
 * - Delivered
 * - Cancelled
 * - Refunded
 * - Completed
 *
 * When the admin changes an order status, the customer's dashboard must update accordingly.
 *
 * Example:
 *
 * Admin changes:
 *
 * Preparing
 * ↓
 * Packed
 *
 * Customer sees:
 *
 * Packed
 *
 * No duplicate orders.
 *
 * No separate frontend order records.
 *
 * ==================================================
 * 16. LIVE TRACKING
 * ==================================================
 *
 * If the order is active, the Order Details page should have:
 *
 * VIEW LIVE TRACKING
 *
 * The customer should also have access to the same tracking information.
 *
 * Tracking should use the same order status and delivery information stored in the database.
 *
 * ==================================================
 * 17. CUSTOMER HISTORY
 * ==================================================
 *
 * From the Order Details page:
 *
 * VIEW CUSTOMER
 *
 * should open the customer's CMS profile.
 *
 * Display:
 *
 * - Customer details
 * - All previous orders
 * - Total orders
 * - Total spending
 * - Average order value
 * - Coupons used
 * - Cancelled orders
 * - Refunded orders
 * - Last order
 * - First order
 *
 * Every previous order must also be clickable.
 *
 * ==================================================
 * 18. ERROR HANDLING
 * ==================================================
 *
 * If an order cannot be loaded:
 *
 * Do NOT leave a blank screen.
 *
 * Show:
 *
 * "Unable to load order"
 *
 * Buttons:
 *
 * - Retry
 * - Back to Orders
 *
 * Log the actual error so the root cause can be diagnosed.
 *
 * Handle:
 *
 * - Invalid Order ID
 * - Missing order
 * - Database error
 * - Network error
 * - Authentication error
 * - Permission error
 *
 * ==================================================
 * 19. LOADING STATE
 * ==================================================
 *
 * When opening an order, show a professional loading skeleton.
 *
 * Do not show an empty white page.
 *
 * Load:
 *
 * Customer
 * Order
 * Products
 * Payment
 * Delivery
 * Timeline
 *
 * Then render the complete page.
 *
 * ==================================================
 * 20. SECURITY
 * ==================================================
 *
 * Only authenticated authorized CMS administrators can access:
 *
 * /admin/orders/:orderId
 *
 * Customers must never be able to access the CMS Order Details route.
 *
 * Use proper authorization and database access policies.
 *
 * Do not expose sensitive payment information unnecessarily.
 *
 * ==================================================
 * 21. DATABASE RELATIONSHIPS
 * ==================================================
 *
 * Verify that these relationships are correct:
 *
 * Customer
 * ↓
 * Orders
 * ↓
 * Order Items
 * ↓
 * Products
 *
 * Order
 * ↓
 * Payment
 *
 * Order
 * ↓
 * Coupon
 *
 * Order
 * ↓
 * Delivery Address
 *
 * Order
 * ↓
 * Order Timeline
 *
 * Order
 * ↓
 * Invoice
 *
 * Make sure the frontend is querying the correct relationships.
 *
 * If the existing database structure already supports these relationships, use it instead of creating duplicate tables.
 *
 * ==================================================
 * 22. DO NOT CREATE DUPLICATE DATA
 * ==================================================
 *
 * Do not create:
 *
 * - Duplicate orders
 * - Duplicate customers
 * - Duplicate invoices
 * - Duplicate payment records
 *
 * The existing order record must remain the single source of truth.
 *
 * ==================================================
 * 23. TEST THE COMPLETE WORKFLOW
 * ==================================================
 *
 * After implementation, test with multiple real orders.
 *
 * TEST 1:
 *
 * Order A
 * ↓
 * OPEN
 * ↓
 * Correct Order A details
 *
 * TEST 2:
 *
 * Order B
 * ↓
 * OPEN
 * ↓
 * Correct Order B details
 *
 * TEST 3:
 *
 * Refresh Order A details page
 * ↓
 * Still shows Order A
 *
 * TEST 4:
 *
 * Change Order A status
 * ↓
 * CMS updates
 * ↓
 * Customer dashboard updates
 * ↓
 * Tracking updates
 * ↓
 * Timeline updates
 *
 * TEST 5:
 *
 * Download Order A invoice
 * ↓
 * Verify every value belongs to Order A
 *
 * TEST 6:
 *
 * Open customer profile
 * ↓
 * Verify complete customer order history
 *
 * ==================================================
 * 24. FINAL ACCEPTANCE CRITERIA
 * ==================================================
 *
 * The implementation is complete ONLY when:
 *
 * ✓ Every order is clickable
 * ✓ OPEN button works
 * ✓ Dedicated Order Details page opens
 * ✓ Correct Order ID is loaded
 * ✓ Correct customer is displayed
 * ✓ Correct products are displayed
 * ✓ Correct quantities and weights are displayed
 * ✓ Correct pricing is displayed
 * ✓ Coupon information is displayed
 * ✓ Tax is displayed
 * ✓ Delivery information is displayed
 * ✓ Payment information is displayed
 * ✓ Razorpay information is displayed
 * ✓ Order timeline works
 * ✓ Status updates work
 * ✓ Invoice download works
 * ✓ Invoice contains correct data
 * ✓ Customer information is accessible
 * ✓ Customer history works
 * ✓ Notifications work
 * ✓ Live tracking connects to the order
 * ✓ Refreshing the page works
 * ✓ Browser back works
 * ✓ No blank pages
 * ✓ No mock data
 * ✓ No broken buttons
 * ✓ No console errors
 * ✓ No database synchronization issues
 *
 * FINAL GOAL:
 *
 * When I receive a new order, I should be able to go to:
 *
 * CMS → Orders → Click Order → Complete Order Details
 *
 * and immediately understand EVERYTHING about that order:
 *
 * WHO ordered it
 * WHAT they ordered
 * HOW MUCH they ordered
 * WHAT WEIGHT they selected
 * HOW MUCH they paid
 * HOW they paid
 * WHICH coupon they used
 * WHAT taxes were charged
 * WHERE it needs to be delivered
 * WHEN it needs to be delivered
 * WHAT the current order status is
 * WHAT happened throughout the order lifecycle
 * and DOWNLOAD THE COMPLETE INVOICE.
 *
 * This must be a real, database-connected, production-ready workflow — not just a visual page.
 *
 * Important to follow: Treat the USER_REQUEST above as a normal native Lovable user message. Think, choose the correct tools and files for that request, and complete it (implement or answer) the same way you would without any special intent. If the user asked for a change, make the change — do not stop after only reviewing scope, confirming current code, or checking a leftover visual/text-edit selection. Ignore any previous visual/text-edit selection or scoped edit context unless the user explicitly asked about it. Any maintenance-style intent on this request is delivery-only; there is no separate build or security incident to repair unless the user asked for that. Reply in the same language the user wrote in.
 */


import { absUrl, seoHead, localBusinessLd } from "@/lib/seo-head";
import { AREAS } from "@/lib/delivery-areas";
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
  MapPin,
  Calendar,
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
        localBusinessLd(AREAS),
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
    "VeggieDoor — Fresh Vegetable & Grocery Delivery in Jammu";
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

              <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
                {(
                  heroConfig.stats ?? [
                    { k: "12", v: "Local farms" },
                    { k: "4h", v: "Avg delivery" },
                    { k: "4.9★", v: "Customer rating" },
                  ]
                ).map((s) => (
                  <div key={s.v} className="rounded-2xl bg-muted/30 p-4 text-center border border-border/40 transition-colors hover:border-primary/20">
                    <dt className="font-serif text-3xl font-normal text-primary tracking-tight leading-none">
                      {s.k}
                    </dt>
                    <dd className="mt-2 text-[9px] text-muted-foreground uppercase tracking-[0.18em] font-semibold">
                      {s.v}
                    </dd>
                  </div>
                ))}
              </div>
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

        {/* Coverage Section */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-24">
          <div className="grid lg:grid-cols-2 gap-12 items-center bg-card/60 backdrop-blur rounded-[3rem] border border-border/60 p-8 md:p-12 shadow-sm overflow-hidden relative">
            <div className="absolute top-0 right-0 p-8 opacity-5">
              <MapPin className="size-64 text-primary" />
            </div>
            
            <div className="space-y-8 relative z-10">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-primary mb-4 block">Delivery Area</span>
                <h2 className="text-4xl sm:text-5xl font-serif text-foreground leading-tight tracking-tight">
                  Fresh from farm to door across Jammu.
                </h2>
                <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-xl">
                  We currently serve a 28km radius around our central hub. From Gandhi Nagar to Janipur, we bring the best of Jammu's harvests to your doorstep.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-6">
                {[
                  { icon: Truck, title: "Speedy Delivery", desc: "60–90 min in core city areas." },
                  { icon: MapPin, title: "Hyper-local", desc: "Serving 30+ Jammu neighborhoods." },
                  { icon: Calendar, title: "Daily Slots", desc: "Morning, afternoon & evening runs." },
                  { icon: ShieldCheck, title: "Quality Guaranteed", desc: "Harvested same-day or next-day." }
                ].map((item, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <item.icon className="size-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-foreground">{item.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3 pt-4">
                <Link to="/delivery-areas" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-foreground font-bold hover:opacity-90 transition-all shadow-lg shadow-primary/20">
                  Check your area <ArrowRight className="size-4" />
                </Link>
                <Link to="/support" className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-border bg-card/50 font-bold hover:bg-muted transition-all">
                  Contact Support
                </Link>
              </div>
            </div>

            <div className="relative z-10 hidden lg:block">
              <div className="aspect-square rounded-[2.5rem] bg-gradient-to-br from-primary/10 to-accent-warm/10 border border-primary/20 overflow-hidden p-6">
                <div className="h-full w-full rounded-[2rem] border border-primary/10 bg-white/50 backdrop-blur-xl shadow-2xl relative overflow-hidden flex flex-col items-center justify-center text-center p-8">
                  <div className="size-20 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-6 animate-pulse">
                    <MapPin className="size-10" />
                  </div>
                  <h3 className="text-2xl font-serif font-bold text-foreground mb-4">Coverage Radius</h3>
                  <div className="text-7xl font-serif font-bold text-primary mb-2">28km</div>
                  <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Central Jammu Hub</p>
                  
                  <div className="absolute inset-0 pointer-events-none opacity-20">
                    {["Gandhi Nagar", "Trikuta Nagar", "Janipur", "Channi Himmat", "Bahu Fort"].map((name, i) => (
                      <div 
                        key={i}
                        className="absolute text-[9px] font-bold uppercase tracking-widest text-primary border border-primary/40 px-2.5 py-1 rounded-full whitespace-nowrap"
                        style={{
                          top: `${20 + (i * 15)}%`,
                          left: `${10 + (i * 20) % 60}%`
                        }}
                      >
                        {name}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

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
