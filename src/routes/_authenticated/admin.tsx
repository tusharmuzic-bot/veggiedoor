import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  Package, LayoutGrid, ClipboardList, ShieldCheck, LayoutDashboard, Users, Ticket, Mail,
  Image as ImageIcon, Settings, Activity, Menu, X, LogOut, Home,
  FileText, ChefHat, UserCog, Search,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (error || !data) {
      throw redirect({ to: "/", search: { unauthorized: 1 } as never });
    }
  },
  component: AdminLayout,
  head: () => ({ meta: [{ title: "Admin CMS · VeggieDoor" }, { name: "robots", content: "noindex, nofollow" }] }),
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };
const NAV: readonly NavItem[] = [
  { to: "/admin", exact: true, label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/categories", label: "Categories", icon: LayoutGrid },
  { to: "/admin/orders", label: "Orders", icon: ClipboardList },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/coupons", label: "Coupons", icon: Ticket },
  { to: "/admin/blog", label: "Blog", icon: FileText },
  { to: "/admin/recipes", label: "Recipes", icon: ChefHat },
  { to: "/admin/messages", label: "Messages", icon: Mail },
  { to: "/admin/media", label: "Media Library", icon: ImageIcon },
  { to: "/admin/seo", label: "SEO", icon: Search },
  { to: "/admin/roles", label: "Roles & Access", icon: UserCog },
  { to: "/admin/settings", label: "Settings", icon: Settings },
  { to: "/admin/activity", label: "Activity Log", icon: Activity },
];

function AdminLayout() {
  const loc = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const path = loc.pathname;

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
        <div className="flex items-center gap-2.5 border-b border-border/60 px-5 py-4">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Admin CMS</p>
            <p className="truncate font-serif text-lg leading-tight">VeggieDoor</p>
          </div>
          <button onClick={() => setOpen(false)} className="ml-auto grid size-8 place-items-center rounded-full hover:bg-muted lg:hidden">
            <X className="size-4" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3">
          {NAV.map((t) => (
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
            {NAV.find(active)?.label ?? "Admin"}
          </p>
          <div className="ml-auto text-xs text-muted-foreground">Super Admin</div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}