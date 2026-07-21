import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  Package, LayoutGrid, ClipboardList, LayoutDashboard, Users, Ticket, Mail,
  Image as ImageIcon, Settings, Activity, Menu, X, LogOut, Home,
  FileText, ChefHat, UserCog, Search, Eye, Upload, Stethoscope,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { fetchUserRoles, hasAdminAccess, canAccess, type AdminSection, type AppRole } from "@/lib/admin-permissions";
import { MediaJobsPanel } from "@/components/admin/MediaJobsPanel";
import { NotificationBell } from "@/components/admin/NotificationBell";
import { Logo } from "@/components/veggie/Logo";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context, location }) => {
    const roles = await fetchUserRoles(context.user.id);
    if (!hasAdminAccess(roles)) {
      throw redirect({ to: "/", search: { unauthorized: 1 } as never });
    }
    // Enforce per-section RBAC on the current path.
    const section = sectionForPath(location.pathname);
    if (section && !canAccess(roles, section)) {
      // Send them to the first section they CAN access.
      const firstAllowed = SECTION_ORDER.find(s => canAccess(roles, s));
      const to = firstAllowed ? PATH_FOR_SECTION[firstAllowed] : "/";
      throw redirect({ to, search: { forbidden: 1 } as never });
    }
    return { roles };
  },
  component: AdminLayout,
  head: () => ({ meta: [{ title: "Admin CMS · VeggieDoor" }, { name: "robots", content: "noindex, nofollow" }] }),
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean; section: AdminSection };
const NAV: readonly NavItem[] = [
  { to: "/admin", exact: true, label: "Dashboard", icon: LayoutDashboard, section: "dashboard" },
  { to: "/admin/products", label: "Products", icon: Package, section: "products" },
  { to: "/admin/categories", label: "Categories", icon: LayoutGrid, section: "categories" },
  { to: "/admin/orders", label: "Orders", icon: ClipboardList, section: "orders" },
  { to: "/admin/customers", label: "Customers", icon: Users, section: "customers" },
  { to: "/admin/coupons", label: "Coupons", icon: Ticket, section: "coupons" },
  { to: "/admin/blog", label: "Blog", icon: FileText, section: "blog" },
  { to: "/admin/recipes", label: "Recipes", icon: ChefHat, section: "recipes" },
  { to: "/admin/messages", label: "Messages", icon: Mail, section: "messages" },
  { to: "/admin/media", label: "Media Library", icon: ImageIcon, section: "media" },
  { to: "/admin/import", label: "Bulk Import", icon: Upload, section: "import" },
  { to: "/admin/seo", label: "SEO", icon: Search, section: "seo" },
  { to: "/admin/roles", label: "Roles & Access", icon: UserCog, section: "roles" },
  { to: "/admin/settings", label: "Settings", icon: Settings, section: "settings" },
  { to: "/admin/activity", label: "Activity Log", icon: Activity, section: "activity" },
  { to: "/admin/diagnostics", label: "Diagnostics", icon: Stethoscope, section: "diagnostics" },
];

const SECTION_ORDER: AdminSection[] = NAV.map(n => n.section);
const PATH_FOR_SECTION = Object.fromEntries(NAV.map(n => [n.section, n.to])) as Record<AdminSection, string>;

function sectionForPath(pathname: string): AdminSection | null {
  // Find the most specific (longest) matching nav prefix.
  let best: NavItem | null = null;
  for (const n of NAV) {
    if (n.exact ? pathname === n.to : pathname === n.to || pathname.startsWith(n.to + "/")) {
      if (!best || n.to.length > best.to.length) best = n;
    }
  }
  return best?.section ?? null;
}

function AdminLayout() {
  const loc = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const path = loc.pathname;
  const { roles } = Route.useRouteContext() as { roles: AppRole[] };
  const items = NAV.filter(t => canAccess(roles, t.section));
  const label = roles.includes("super_admin") ? "Super Admin" : roles.includes("admin") ? "Admin" : roles[0] ?? "Staff";

  const active = (t: NavItem) => t.exact ? path === t.to : path.startsWith(t.to);

  const signOut = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out");
    nav({ to: "/" });
  };

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border/60 bg-card transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
          <Logo className="h-9 w-auto" />
          <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-primary">
            Admin
          </span>
          <button onClick={() => setOpen(false)} className="ml-auto grid size-8 place-items-center rounded-full hover:bg-muted lg:hidden">
            <X className="size-4" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3">
          {items.map((t) => (
            <Link
              key={t.to}
              to={t.to as never}
              onClick={() => setOpen(false)}
              className={`mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                active(t) ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <t.icon className="size-4" /> {t.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-border/60 p-3">
          <a href="/?preview=1" target="_blank" rel="noreferrer" className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-500/10">
            <Eye className="size-4" /> Preview storefront
          </a>
          <Link to="/" className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
            <Home className="size-4" /> View storefront
          </Link>
          <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border/60 bg-card/90 px-4 py-3 backdrop-blur lg:px-8">
          <button onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-full hover:bg-muted lg:hidden">
            <Menu className="size-4" />
          </button>
          <p className="text-sm text-muted-foreground">
            {items.find(active)?.label ?? "Admin"}
          </p>
          <div className="ml-auto flex items-center gap-3">
            <NotificationBell />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label.replace(/_/g, " ")}</span>
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
      <MediaJobsPanel />
    </div>
  );
}