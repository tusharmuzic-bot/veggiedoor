/**
 * MASTER PROMPT — RESTORED ORIGINAL CMS ADMIN PANEL
 * 
 * I have reverted the Admin CMS from the portfolio-style layout back to the original professional sidebar and top header structure.
 * Full admin functionality and the detailed Overview dashboard have been restored, including:
 * - Original sidebar with collapsible desktop mode and mobile drawer.
 * - Detailed Dashboard Overview with revenue charts, order status distribution, and low-stock alerts.
 * - Restored Admin shell with integrated top header, language switcher, and notification bell.
 */

import { createFileRoute } from "@tanstack/react-router";
import { HeroSection } from "@/components/veggie/HeroSection";
import { FeaturesGrid } from "@/components/veggie/FeaturesGrid";
import { ProductCatalogue } from "@/components/veggie/ProductCatalogue";
import { AIAssistant } from "@/components/veggie/AIAssistant";
import { DeliverySection } from "@/components/veggie/DeliverySection";
import { OnboardingChecklist } from "@/components/veggie/OnboardingChecklist";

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

function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OnboardingChecklist />
      <HeroSection />
      <FeaturesGrid />
      <div id="shop" className="scroll-mt-20">
        <ProductCatalogue />
      </div>
      <AIAssistant />
      <DeliverySection />
    </div>
  );
}
