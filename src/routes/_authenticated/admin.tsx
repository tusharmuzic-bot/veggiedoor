import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  Package, LayoutGrid, ClipboardList, LayoutDashboard, Users, Ticket, Mail,
  Image as ImageIcon, Settings, Activity, Menu, X, LogOut, Home,
  FileText, ChefHat, UserCog, Search, Eye, Upload, Stethoscope, Video, Layers,
  ChevronLeft, ChevronRight, Bell, Radio, ShieldCheck, Rows3, AlertTriangle, RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fetchUserRolesStrict, hasAdminAccess, canAccess, type AdminSection, type AppRole } from "@/lib/admin-permissions";
import { MediaJobsPanel } from "@/components/admin/MediaJobsPanel";
import { NotificationBell } from "@/components/admin/NotificationBell";
import { AdminNotificationProvider } from "@/components/admin/AdminNotificationProvider";
import { Logo } from "@/components/veggie/Logo";

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const roles = await fetchUserRolesStrict(context.user.id);
    // Per-section RBAC: if the user has admin access but not this section,
    // redirect to a section they CAN access instead of a silent bounce home.
    if (hasAdminAccess(roles)) {
      const section = sectionForPath(location.pathname);
      if (section && !canAccess(roles, section)) {
        const firstAllowed = SECTION_ORDER.find((s) => canAccess(roles, s));
        const to = firstAllowed ? PATH_FOR_SECTION[firstAllowed] : "/";
        throw redirect({ to, search: { forbidden: 1 } as never });
      }
    }
    // If the user has NO admin access at all, don't silently redirect to "/"
    // — that made users think the admin panel was broken. Fall through and
    // render an explicit "Access denied" screen with their signed-in email.
    return { roles };
  },
  component: AdminLayout,
  errorComponent: AdminErrorBoundary,
  head: () => ({ meta: [{ title: "Admin CMS · VeggieDoor" }, { name: "robots", content: "noindex, nofollow" }] }),
});

function adminErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error instanceof Response) return `Request failed with status ${error.status}.`;
  return "The admin app could not finish loading. Please retry, or sign in again if your session expired.";
}

function AdminErrorBoundary({ error, reset }: { error: unknown; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error("Admin application failed to load", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-muted/30 p-6">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-xl place-items-center">
        <section className="w-full rounded-2xl border border-border/60 bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-6" />
          </div>
          <h1 className="text-2xl font-bold">Admin couldn&apos;t load</h1>
          <p className="mt-2 text-sm text-muted-foreground">{adminErrorMessage(error)}</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              onClick={() => {
                router.invalidate();
                reset();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <RefreshCw className="size-4" /> Retry admin
            </button>
            <Link
              to="/auth"
              search={{ redirect: "/admin" } as never}
              className="inline-flex items-center justify-center rounded-full border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
            >
              Sign in again
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean; section: AdminSection };
const NAV: readonly NavItem[] = [
  { to: "/admin", exact: true, label: "Dashboard", icon: LayoutDashboard, section: "dashboard" },
  { to: "/admin/products", label: "Products", icon: Package, section: "products" },
  { to: "/admin/bulk", label: "Bulk Edit", icon: Layers, section: "products" },
  { to: "/admin/categories", label: "Categories", icon: LayoutGrid, section: "categories" },
  { to: "/admin/orders", label: "Orders", icon: ClipboardList, section: "orders" },
  { to: "/admin/alerts", label: "Alerts Inbox", icon: Bell, section: "orders" },
  { to: "/admin/customers", label: "Customers", icon: Users, section: "customers" },
  { to: "/admin/coupons", label: "Coupons", icon: Ticket, section: "coupons" },
  { to: "/admin/blog", label: "Blog", icon: FileText, section: "blog" },
  { to: "/admin/recipes", label: "Recipes", icon: ChefHat, section: "recipes" },
  { to: "/admin/videos", label: "Videos", icon: Video, section: "videos" },
  { to: "/admin/notifications", label: "Notifications", icon: Bell, section: "notifications" },
  { to: "/admin/messages", label: "Messages", icon: Mail, section: "messages" },
  { to: "/admin/media", label: "Media Library", icon: ImageIcon, section: "media" },
  { to: "/admin/homepage", label: "Homepage", icon: Rows3, section: "homepage" },
  { to: "/admin/import", label: "Bulk Import", icon: Upload, section: "import" },
  { to: "/admin/seo", label: "SEO", icon: Search, section: "seo" },
  { to: "/admin/roles", label: "Roles & Access", icon: UserCog, section: "roles" },
  { to: "/admin/settings", label: "Settings", icon: Settings, section: "settings" },
  { to: "/admin/activity", label: "Activity Log", icon: Activity, section: "activity" },
  { to: "/admin/diagnostics", label: "Diagnostics", icon: Stethoscope, section: "diagnostics" },
  { to: "/admin/sync-health", label: "Sync Health", icon: Radio, section: "sync" },
  { to: "/admin/security-audit", label: "Security Audit", icon: ShieldCheck, section: "security" },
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
  // Desktop collapse (icon-only). Persist per user across visits.
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("veggiedoor-admin-collapsed") === "1";
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("veggiedoor-admin-collapsed", collapsed ? "1" : "0");
  }, [collapsed]);
  // Ctrl/Cmd + B toggles collapse — matches most editors' sidebar shortcut.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const path = loc.pathname;
  const { roles } = Route.useRouteContext() as { roles: AppRole[] };
  const { user } = Route.useRouteContext() as { user: { email?: string | null } };
  const hasAccess = hasAdminAccess(roles);

  const signOutDenied = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out");
    nav({ to: "/auth", search: { redirect: "/admin" } as never });
  };

  if (!hasAccess) {
    return (
      <div className="min-h-screen grid place-items-center bg-muted/30 p-6">
        <div className="max-w-md w-full rounded-2xl border border-border/60 bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
            <ShieldCheck className="size-6" />
          </div>
          <h1 className="text-2xl font-bold">Admin access required</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You're signed in as <span className="font-semibold text-foreground">{user?.email ?? "unknown"}</span>,
            but this account doesn't have admin permissions.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Sign in with an admin email (e.g. the account you use to manage VeggieDoor),
            or ask a super admin to grant your account access from Admin → Roles &amp; Access.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button
              onClick={signOutDenied}
              className="w-full rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Sign out and switch accounts
            </button>
            <Link
              to="/"
              className="w-full rounded-full border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
            >
              Back to storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const items = NAV.filter(t => canAccess(roles, t.section));
  const label = roles.includes("super_admin") ? "Super Admin" : roles.includes("admin") ? "Admin" : roles[0] ?? "Staff";

  const active = (t: NavItem) => t.exact ? path === t.to : path.startsWith(t.to);

  const signOut = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out");
    // Admin sign-out returns to the admin sign-in surface, not the storefront.
    nav({ to: "/auth", search: { redirect: "/admin" } as never });
  };

  const asideWidth = collapsed ? "lg:w-16" : "lg:w-64";
  const mainOffset = collapsed ? "lg:pl-16" : "lg:pl-64";

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border/60 bg-card transition-all duration-200 lg:translate-x-0 ${asideWidth} ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className={`flex items-center gap-2 border-b border-border/60 py-3 ${collapsed ? "px-2 justify-center" : "px-4"}`}>
          {!collapsed && <Logo className="h-9 w-auto" />}
          {!collapsed && (
            <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-primary">
              Admin
            </span>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className={`hidden lg:grid size-8 place-items-center rounded-full hover:bg-muted ${collapsed ? "" : "ml-auto"}`}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={`${collapsed ? "Expand" : "Collapse"} sidebar (Ctrl/Cmd+B)`}
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </button>
          <button onClick={() => setOpen(false)} className="ml-auto grid size-8 place-items-center rounded-full hover:bg-muted lg:hidden">
            <X className="size-4" />
          </button>
        </div>
        <nav className={`flex-1 overflow-y-auto ${collapsed ? "p-2" : "p-3"}`}>
          {items.map((t) => (
            <Link
              key={t.to}
              to={t.to as never}
              onClick={() => setOpen(false)}
              title={collapsed ? t.label : undefined}
              className={`mb-0.5 flex items-center gap-3 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                collapsed ? "justify-center px-2" : "px-3"
              } ${
                active(t) ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <t.icon className="size-4" /> {!collapsed && t.label}
            </Link>
          ))}
        </nav>
        <div className={`border-t border-border/60 ${collapsed ? "p-2" : "p-3"}`}>
          <a
            href="/?preview=1"
            target="_blank"
            rel="noreferrer"
            title={collapsed ? "Preview storefront" : undefined}
            className={`mb-1 flex items-center gap-3 rounded-xl py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-500/10 ${collapsed ? "justify-center px-2" : "px-3"}`}
          >
            <Eye className="size-4" /> {!collapsed && "Preview storefront"}
          </a>
          <Link
            to="/"
            title={collapsed ? "View storefront" : undefined}
            className={`mb-1 flex items-center gap-3 rounded-xl py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground ${collapsed ? "justify-center px-2" : "px-3"}`}
          >
            <Home className="size-4" /> {!collapsed && "View storefront"}
          </Link>
          <button
            onClick={signOut}
            title={collapsed ? "Sign out" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl py-2.5 text-sm font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive ${collapsed ? "justify-center px-2" : "px-3"}`}
          >
            <LogOut className="size-4" /> {!collapsed && "Sign out"}
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className={`transition-all duration-200 ${mainOffset}`}>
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
      <AdminNotificationProvider />
    </div>
  );
}