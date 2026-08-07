import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { ProductCard } from "@/components/veggie/ProductCard";
import { AIAssistant } from "@/components/veggie/AIAssistant";
import { DeliverySection } from "@/components/veggie/DeliverySection";
import { OnboardingChecklist } from "@/components/veggie/OnboardingChecklist";
import { BESTSELLERS, PRODUCTS, CATEGORIES } from "@/lib/veggie-data";
import { motion } from "framer-motion";
import { ArrowRight, Leaf, Sparkles, Truck } from "lucide-react";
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
      icon: Sparkles,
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
      <AIAssistant />
      <DeliverySection />
      <Footer />
    </div>
  );
}
