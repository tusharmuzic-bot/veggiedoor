// Shared shell for every Account Center page. Left rail on desktop,
// horizontal scrollable tabs on mobile. Consumers pass a title + children.
import { Link, useMatchRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  User,
  Package,
  MapPin,
  CreditCard,
  Gift,
  BellRing,
  ShoppingBag,
  Shield,
  ShieldAlert,
  Settings,
  Sparkles,
  LifeBuoy,
  UserPlus,
  Radar,
  Heart,
  LayoutDashboard,
} from "lucide-react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { type ReactNode } from "react";

type Item = {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
};

export const ACCOUNT_NAV: Item[] = [
  { label: "Overview", to: "/account", icon: LayoutDashboard, group: "Account" },
  { label: "My profile", to: "/account/profile", icon: User, group: "Account" },
  { label: "Orders", to: "/account/orders", search: { page: 1, q: "", tab: "all", orderId: undefined }, icon: Package, group: "Shopping" },
  { label: "Live tracking", to: "/account/live-tracking", icon: Radar, group: "Shopping" },
  { label: "Wishlist", to: "/account/wishlist", icon: Heart, group: "Shopping" },
  { label: "Addresses", to: "/account/addresses", icon: MapPin, group: "Shopping" },
  { label: "Payment methods", to: "/account/payment-methods", icon: CreditCard, group: "Shopping" },
  { label: "Coupons & rewards", to: "/account/rewards", icon: Gift, group: "Rewards" },
  { label: "Invite friends", to: "/account/invite", icon: UserPlus, group: "Rewards" },
  { label: "Notification inbox", to: "/account/inbox", icon: BellRing, group: "Communications" },
  {
    label: "Communication settings",
    to: "/account/notifications",
    icon: BellRing,
    group: "Communications",
  },
  { label: "AI conversations", to: "/account/ai", icon: Sparkles, group: "Communications" },
  { label: "Security & privacy", to: "/account/security", icon: Shield, group: "Settings" },
  { label: "Security audit log", to: "/account/audit", icon: ShieldAlert, group: "Settings" },
  { label: "Account settings", to: "/account/settings", icon: Settings, group: "Settings" },
  { label: "Shopping settings", to: "/account/shopping", icon: ShoppingBag, group: "Settings" },
  { label: "Help & support", to: "/account/support", icon: LifeBuoy, group: "Support" },
];

export function AccountShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const matchRoute = useMatchRoute();
  const groups = Array.from(new Set(ACCOUNT_NAV.map((i) => i.group)));
  return (
    <div className="min-h-screen bg-background">
      <div className="ambient-depth" aria-hidden />
      <Header />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 md:py-10">
        <motion.header
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mb-6"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Account</p>
          <h1 className="mt-1 font-serif text-3xl md:text-4xl font-normal text-foreground tracking-[-0.02em]">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-sm text-muted-foreground max-w-2xl">{description}</p>
          )}
        </motion.header>

        {/* Mobile horizontal tabs */}
        <nav
          aria-label="Account sections"
          className="md:hidden -mx-4 mb-4 overflow-x-auto scrollbar-none"
        >
          <ul className="flex gap-1.5 px-4 pb-2 min-w-max">
            {ACCOUNT_NAV.map((it) => {
              const active = !!matchRoute({
                to: it.to,
                fuzzy: it.to === "/account" ? false : true,
              });
              return (
                <li key={it.to}>
                  <Link
                    to={it.to}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card border-border/60 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <it.icon className="size-3.5" />
                    {it.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="grid gap-6 md:grid-cols-[240px_1fr]">
          {/* Desktop rail */}
          <aside className="hidden md:block sticky top-24 h-fit">
            <nav aria-label="Account sections" className="space-y-4">
              {groups.map((g) => (
                <div key={g}>
                  <p className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">
                    {g}
                  </p>
                  <ul className="space-y-0.5">
                    {ACCOUNT_NAV.filter((i) => i.group === g).map((it) => {
                      const active = !!matchRoute({ to: it.to });
                      return (
                        <li key={it.to}>
                          <Link
                            to={it.to}
                            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition-colors ${
                              active
                                ? "bg-primary/10 text-primary font-semibold"
                                : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            }`}
                          >
                            <it.icon className="size-4" />
                            {it.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          <motion.section
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.05 }}
            className="min-w-0"
          >
            {children}
          </motion.section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function GlassPanel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm p-5 md:p-6 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="font-serif text-xl font-normal text-foreground">{title}</h2>
      {action}
    </div>
  );
}
