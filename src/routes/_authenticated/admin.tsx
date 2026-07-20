import { createFileRoute, Link, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Package, LayoutGrid, ClipboardList, ShieldCheck } from "lucide-react";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (error || !data) throw redirect({ to: "/account" });
  },
  component: AdminLayout,
  head: () => ({ meta: [{ title: "Admin · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

function AdminLayout() {
  const loc = useLocation();
  const path = loc.pathname;
  const tabs = [
    { to: "/admin/products", label: "Products", icon: Package },
    { to: "/admin/categories", label: "Categories", icon: LayoutGrid },
    { to: "/admin/orders", label: "Orders", icon: ClipboardList },
  ] as const;
  return (
    <div className="min-h-screen bg-background">
      <div className="ambient-depth" aria-hidden />
      <Header />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8 md:py-12">
        <header className="mb-6 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Admin CMS</p>
            <h1 className="font-serif text-3xl md:text-4xl font-normal tracking-[-0.02em] text-foreground">Control room</h1>
          </div>
        </header>
        <nav className="mb-6 flex gap-2 overflow-x-auto rounded-2xl border border-border/60 bg-card p-1.5">
          {tabs.map((t) => {
            const active = path.startsWith(t.to);
            return (
              <Link
                key={t.to}
                to={t.to}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <t.icon className="size-4" /> {t.label}
              </Link>
            );
          })}
        </nav>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}