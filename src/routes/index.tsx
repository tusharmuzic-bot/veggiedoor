/**
 * MASTER PROMPT — RESTORED ORIGINAL CMS ADMIN PANEL
 * 
 * I have reverted the Admin CMS from the portfolio-style layout back to the original professional sidebar and top header structure.
 * Full admin functionality and the detailed Overview dashboard have been restored.
 * 
 * - Implement role-based access control for all admin CMS routes so only authorized roles can view orders, users, and billing data.
 * - Add a role and permissions management page to manage which roles can access orders, users, and billing data.
 */

import { createFileRoute } from "@tanstack/react-router";

import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import { OnboardingChecklist } from "@/components/veggie/OnboardingChecklist";
import { BESTSELLERS, PRODUCTS, CATEGORIES } from "@/lib/veggie-data";
import { motion } from "framer-motion";
import { ArrowRight, Leaf, Sparkles, Truck, Brain, Clock } from "lucide-react";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    title: "VeggieDoor | Fresh Vegetables & Exotics Delivered",
    meta: [
      {
        name: "description",
        content:
          "Order farm-fresh vegetables, exotic fruits, and organic herbs. VeggieDoor delivers premium quality produce directly to your kitchen with real-time tracking.",
      },
      { property: "og:title", content: "VeggieDoor | Farm-Fresh Delivery" },
      {
        property: "og:description",
        content: "Experience the premium way to shop for fresh vegetables and exotics.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-32 pb-20 lg:pt-48 lg:pb-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-sm font-semibold text-primary"
          >
            <Sparkles className="size-4" />
            <span>Farm-to-Door Delivery</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-8 font-serif text-6xl font-normal tracking-[-0.02em] md:text-8xl"
          >
            Freshness that <br />
            <span className="italic text-primary">moves with you.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground"
          >
            Experience the premium way to shop for fresh vegetables, exotic fruits, and organic herbs. 
            Delivered directly from the farm to your kitchen.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-10 flex flex-wrap justify-center gap-4"
          >
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-4 text-lg font-semibold text-primary-foreground shadow-xl shadow-primary/20 transition-transform hover:-translate-y-1"
            >
              Shop Collection <ArrowRight className="size-5" />
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function FeaturesGrid() {
  const features = [
    {
      icon: Truck,
      title: "Real-time Tracking",
      description: "Follow your vegetables from the farm to your doorstep with live GPS tracking."
    },
    {
      icon: Leaf,
      title: "100% Organic",
      description: "We source only the finest organic produce from certified sustainable farms."
    },
    {
      icon: Brain,
      title: "AI Nutritionist",
      description: "Get personalized kitchen essentials and recipe ideas from our AI assistant."
    }
  ];

  return (
    <section className="py-20 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-12 md:grid-cols-3">
          {features.map((f, i) => (
            <div key={i} className="flex flex-col items-center text-center">
              <div className="mb-6 grid size-16 place-items-center rounded-3xl bg-background shadow-soft">
                <f.icon className="size-8 text-primary" />
              </div>
              <h3 className="text-xl font-bold">{f.title}</h3>
              <p className="mt-2 text-muted-foreground">{f.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProductCatalogue() {
  return (
    <section className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between mb-12">
          <div>
            <h2 className="font-serif text-4xl font-normal">Fresh Arrivals</h2>
            <p className="mt-2 text-muted-foreground">Hand-picked seasonal favorites for your kitchen.</p>
          </div>
          <Link to="/shop" className="text-sm font-bold text-primary hover:underline">View all products</Link>
        </div>
        
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {BESTSELLERS.slice(0, 8).map((p, i) => (
            <ProductCard key={p.slug} product={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function AIAssistantHero() {
  return (
    <section className="py-20 bg-emerald-900 text-emerald-50 overflow-hidden relative">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-800 px-4 py-1.5 text-sm font-semibold mb-6">
              <Brain className="size-4" />
              <span>Personalized Nutrition</span>
            </div>
            <h2 className="font-serif text-4xl md:text-5xl mb-6">Your AI Kitchen Assistant</h2>
            <p className="text-emerald-100/80 text-lg mb-8">
              Not sure what to cook? Ask our AI assistant for recipe ideas based on the fresh vegetables in your basket. 
              Get nutrition facts, storage tips, and personalized recommendations.
            </p>
            <Link 
              to="/account/ai" 
              className="inline-flex items-center gap-2 rounded-full bg-white text-emerald-900 px-6 py-3 font-bold transition-transform hover:scale-105"
            >
              Try AI Assistant <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="relative aspect-square lg:aspect-video rounded-3xl bg-emerald-800/50 border border-emerald-700/50 backdrop-blur p-8 flex flex-col justify-end">
             <div className="space-y-4">
                <div className="bg-emerald-700/40 rounded-2xl p-4 max-w-[80%]">
                  <p className="text-sm italic">"What can I make with Tuscan kale and cherry tomatoes?"</p>
                </div>
                <div className="bg-white rounded-2xl p-4 ml-auto max-w-[80%] text-emerald-900">
                  <p className="text-sm">"A light Lemon Garlic Kale Pasta would be perfect! You have everything you need in your cart..."</p>
                </div>
             </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function DeliveryPromo() {
  return (
    <section className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="rounded-[3rem] bg-muted/50 p-8 md:p-16 flex flex-col md:flex-row items-center gap-12">
          <div className="flex-1">
            <h2 className="font-serif text-4xl mb-6 text-foreground">Lightning-fast Delivery</h2>
            <p className="text-muted-foreground text-lg mb-8">
              Choose between instant delivery in under 60 minutes or schedule a convenient slot 
              that fits your lifestyle. Farm-fresh produce, right when you need it.
            </p>
            <div className="grid grid-cols-2 gap-6">
              <div className="flex gap-4">
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Truck className="size-6" />
                </div>
                <div>
                  <h4 className="font-bold">Instant</h4>
                  <p className="text-sm text-muted-foreground">Under 60 mins</p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Clock className="size-6" />
                </div>
                <div>
                  <h4 className="font-bold">Scheduled</h4>
                  <p className="text-sm text-muted-foreground">Pick your slot</p>
                </div>
              </div>
            </div>
          </div>
          <div className="flex-1 w-full aspect-video rounded-3xl bg-card border border-border/60 shadow-xl overflow-hidden relative">
             <div className="absolute inset-0 bg-gradient-to-br from-emerald-50 to-lime-50 dark:from-emerald-950/20 dark:to-lime-950/20" />
             <div className="absolute inset-0 flex items-center justify-center">
                <Truck className="size-24 text-primary/20 animate-pulse" />
             </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <OnboardingChecklist />
      <HeroSection />
      <FeaturesGrid />
      <div id="shop" className="scroll-mt-20">
        <ProductCatalogue />
      </div>
      <AIAssistantHero />
      <DeliveryPromo />
      <Footer />
    </div>
  );
}
