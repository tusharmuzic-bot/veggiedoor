import { createFileRoute, Link, Outlet, useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState, createContext, useContext } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { adminSupabase } from "@/integrations/supabase/admin-client";
import { verifyAdminCookie, type AdminGatePhase } from "@/lib/admin-session.functions";
import {
  Package,
  LayoutGrid,
  ClipboardList,
  LayoutDashboard,
  Users,
  Ticket,
  Mail,
  Image as ImageIcon,
  Settings,
  Activity,
  Menu,
  X,
  LogOut,
  Home,
  FileText,
  ChefHat,
  UserCog,
  Search,
  Eye,
  Upload,
  Stethoscope,
  Video,
  Layers,
  ChevronLeft,
  ChevronRight,
  Bell,
  Webhook,
  KeyRound,
  Radio,
  ShieldCheck,
  Rows3,
  AlertTriangle,
  RefreshCw,
  Loader2,
  Mail as MailIcon,
  Truck,
  Lock,
  Heart,
  Bug,
  Clock,
  Timer,
  BadgePercent,
  Calendar,
  IndianRupee,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchUserRolesStrict,
  hasAdminAccess,
  canAccess,
  type AdminSection,

  type AppRole,
} from "@/lib/admin-permissions";
import { MediaJobsPanel } from "@/components/admin/MediaJobsPanel";
import { NotificationBell } from "@/components/admin/NotificationBell";
import { AdminNotificationProvider } from "@/components/admin/AdminNotificationProvider";
import { AdminRouteBoundary } from "@/components/admin/AdminRouteBoundary";
import { Logo } from "@/components/veggie/Logo";
import { AdminLanguageSwitcher } from "@/components/admin/LanguageSwitcher";

// Server-side gate: reads the httpOnly `vd_admin_at` cookie and returns
// { phase: 'ok' | 'login' | 'denied' } BEFORE the admin component tree
// is sent to the browser. Non-admins never receive admin HTML.
// The client `AdminGate` re-validates in the browser for defence in depth.
export const Route = createFileRoute("/admin")({
  loader: async () => {
    try {
      const res = await verifyAdminCookie();
      // If server gate says login or denied, we return the phase.
      // The AdminGate component will handle the UI state.
      return res;
    } catch {
      return { phase: "login" as AdminGatePhase, userId: null };
    }
  },
  component: AdminGate,
  errorComponent: AdminErrorBoundary,
  head: () => ({
    meta: [{ title: "Admin CMS · VeggieDoor" }, { name: "robots", content: "noindex, nofollow" }],
  }),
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
            <a
              href="/admin"
              className="inline-flex items-center justify-center rounded-full border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
            >
              Return to admin sign-in
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  section: AdminSection;
};
const NAV: readonly NavItem[] = [
  { to: "/admin", exact: true, label: "Dashboard", icon: LayoutDashboard, section: "dashboard" },
  { to: "/admin/products", label: "Products", icon: Package, section: "products" },
  { to: "/admin/bulk", label: "Bulk Edit", icon: Layers, section: "products" },
  { to: "/admin/categories", label: "Categories", icon: LayoutGrid, section: "categories" },
  { to: "/admin/orders", label: "Orders", icon: ClipboardList, section: "orders" },
  { to: "/admin/alerts", label: "Alerts Inbox", icon: Bell, section: "orders" },
  { to: "/admin/customers", label: "Customers", icon: Users, section: "customers" },
  { to: "/admin/wishlist", label: "Wishlist", icon: Heart, section: "wishlist" },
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
  { to: "/admin/roles", label: "Roles & Invitations", icon: UserCog, section: "roles" },
  { to: "/admin/activity", label: "Audit Log", icon: Activity, section: "activity" },
  { to: "/admin/settings", label: "Settings", icon: Settings, section: "settings" },
  { to: "/admin/logistics", label: "Operations", icon: Truck, section: "logistics" },

  { to: "/admin/diagnostics", label: "Diagnostics", icon: Stethoscope, section: "diagnostics" },
  { to: "/admin/sync-health", label: "Sync Health", icon: Radio, section: "sync" },
  { to: "/admin/webhooks", label: "Webhook Status", icon: Webhook, section: "payments" },
  {
    to: "/admin/payments-config",
    label: "Payment Config",
    icon: KeyRound,
    section: "payments_config",
  },
  { to: "/admin/errors", label: "Error Tracking", icon: Bug, section: "errors" },
  { to: "/admin/security-audit", label: "Security Audit", icon: ShieldCheck, section: "security" },
  { to: "/admin/login-attempts", label: "Login Protection", icon: Lock, section: "security" },
  { to: "/admin/security-content", label: "Security Content", icon: FileText, section: "security" },
];

const SECTION_ORDER: AdminSection[] = NAV.map((n) => n.section);
const PATH_FOR_SECTION = Object.fromEntries(NAV.map((n) => [n.section, n.to])) as Record<
  AdminSection,
  string
>;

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
  const gate = useAdminGateCtx();
  const roles = gate.roles;
  const items = NAV.filter((t) => canAccess(roles, t.section));
  const label = roles.includes("super_admin")
    ? "Super Admin"
    : roles.includes("admin")
      ? "Admin"
      : (roles[0] ?? "Staff");

  const active = (t: NavItem) => (t.exact ? path === t.to : path.startsWith(t.to));

  const signOut = async () => {
    // If the user is a rider, they shouldn't be here, but let's ensure cleanup.
    await adminSupabase.auth.signOut();
    await clearAdminCookie();
    await restoreCustomerSession();
    toast.success("Signed out of Admin");
  };

  // Block riders from admin panel
  if (roles.includes("rider") && !roles.includes("admin") && !roles.includes("super_admin")) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <div className="size-20 rounded-full bg-red-100 text-red-600 mb-6 grid place-items-center">
          <ShieldCheck className="size-10" />
        </div>
        <h1 className="text-2xl font-bold">Rider Access Denied</h1>
        <p className="mt-2 text-muted-foreground max-w-md">
          Delivery partners do not have access to the management CMS. Please use the Rider Dashboard.
        </p>
        <div className="mt-8 flex gap-4">
          <Link to="/rider/dashboard" className="px-6 py-2 bg-primary text-white rounded-full font-bold">
            Go to Dashboard
          </Link>
          <button onClick={signOut} className="px-6 py-2 border rounded-full font-bold">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const asideWidth = collapsed ? "lg:w-16" : "lg:w-64";
  const mainOffset = collapsed ? "lg:pl-16" : "lg:pl-64";
  const mainPadding = "p-4 sm:p-6 lg:p-8";

  return (
    <div className="flex min-h-screen w-full bg-background selection:bg-primary/10">

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 sm:w-64 flex-col border-r border-border/60 bg-card transition-all duration-300 ease-in-out lg:translate-x-0 ${asideWidth} ${open ? "translate-x-0" : "-translate-x-full"} shadow-2xl lg:shadow-none`}
      >


        <div
          className={`flex items-center gap-2 border-b border-border/60 py-3 ${collapsed ? "px-2 justify-center" : "px-4"}`}
        >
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
          <button
            onClick={() => setOpen(false)}
            className="ml-auto grid size-8 place-items-center rounded-full hover:bg-muted lg:hidden"
          >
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
                active(t)
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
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
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden"
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>


      {/* Main */}
      <div className={`transition-all duration-300 ease-in-out w-full ${mainOffset}`}>
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border/60 bg-card/90 px-4 py-3 backdrop-blur lg:px-8">
          <button
            onClick={() => setOpen(true)}
            className="grid size-9 place-items-center rounded-full hover:bg-muted lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="flex flex-1 items-center justify-between gap-4">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground hidden sm:block">
              VeggieDoor <span className="text-primary">Admin</span>
            </h2>
            <div className="flex items-center gap-2 ml-auto">
              <AdminLanguageSwitcher />
              <NotificationBell />
              <button className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:hidden">
                <Bell className="size-4" />
              </button>
              <span className="hidden text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:inline-block">
                {label.replace(/_/g, " ")}
              </span>
            </div>
          </div>
        </header>
        <main className={mainPadding}>
          <AdminRouteBoundary routeKey={path}>
            <Outlet />
          </AdminRouteBoundary>
        </main>
      </div>

      <MediaJobsPanel />
      <AdminNotificationProvider />
    </div>
  );
}
// -------------------- Admin Gate (dedicated login) --------------------
type GateCtx = { roles: AppRole[] };
const AdminGateContext = createContext<GateCtx | null>(null);
function useAdminGateCtx(): GateCtx {
  const v = useContext(AdminGateContext);
  if (!v) throw new Error("AdminGateContext missing");
  return v;
}

// -------- Session bridging (admin <-> shared client) --------
// The admin CMS uses `adminSupabase` for authentication, but many admin pages
// still call `supabase.from(...)` on the shared client for RLS-scoped reads.
// To make those queries run as the admin user WITHOUT permanently clobbering
// the storefront's customer session, we snapshot the shared client's current
// session (customer) into memory, then push the admin session into the shared
// client. On admin sign-out we restore the snapshot.
let _customerSnapshot: { access_token: string; refresh_token: string } | null = null;
let _bridgedAdminAccess: string | null = null;

async function bridgeAdminSession() {
  const { data: adminData } = await adminSupabase.auth.getSession();
  const admin = adminData.session;
  if (!admin) return;
  if (_bridgedAdminAccess === admin.access_token) return; // already bridged
  const { data: sharedData } = await supabase.auth.getSession();
  const shared = sharedData.session;
  // Only snapshot if the shared session is a DIFFERENT user (not already the admin).
  if (shared && shared.user.id !== admin.user.id && !_customerSnapshot) {
    _customerSnapshot = {
      access_token: shared.access_token,
      refresh_token: shared.refresh_token,
    };
  }
  await supabase.auth.setSession({
    access_token: admin.access_token,
    refresh_token: admin.refresh_token,
  });
  _bridgedAdminAccess = admin.access_token;
}

async function restoreCustomerSession() {
  _bridgedAdminAccess = null;
  if (_customerSnapshot) {
    const snap = _customerSnapshot;
    _customerSnapshot = null;
    await supabase.auth.setSession(snap);
  } else {
    // No prior customer session — clear the shared client's local session only.
    await supabase.auth.signOut({ scope: "local" });
  }
}

// -------- Server-side admin cookie helpers --------
// Mint the httpOnly `vd_admin_at` cookie by POSTing the current admin
// access token to /api/admin-session. The server verifies the token AND
// the admin role before setting the cookie. Safe to call repeatedly.
async function mintAdminCookie(): Promise<void> {
  try {
    const { data } = await adminSupabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch("/api/admin-session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ access_token: token }),
      credentials: "same-origin",
    });
  } catch {
    /* best-effort; client gate still protects */
  }
}

async function clearAdminCookie(): Promise<void> {
  try {
    await fetch("/api/admin-session", { method: "DELETE", credentials: "same-origin" });
  } catch {
    /* ignore */
  }
}

function AdminGate() {
  const initial = Route.useLoaderData();
  // Seed status from the SSR verdict so the initial HTML paints the
  // correct screen (login / denied / ok) instead of a loading spinner
  // that leaks no admin data but adds a flash.
  const seed: "loading" | "signed_out" | "denied" | "ok" =
    initial?.phase === "ok"
      ? "ok"
      : initial?.phase === "denied"
        ? "denied"
        : initial?.phase === "login"
          ? "signed_out"
          : "loading";
  const [status, setStatus] = useState<"loading" | "signed_out" | "denied" | "ok">(seed);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [email, setEmail] = useState<string | null>(null);

  const refresh = async () => {
    setStatus("loading");
    const { data } = await adminSupabase.auth.getUser();
    const user = data.user;
    if (!user) {
      setEmail(null);
      setRoles([]);
      setStatus("signed_out");
      return;
    }
    setEmail(user.email ?? null);
    try {
      const r = await fetchUserRolesStrict(user.id, adminSupabase);
      setRoles(r);
      if (hasAdminAccess(r)) {
        await bridgeAdminSession();
        // Ensure the SSR cookie is in sync with the admin session.
        await mintAdminCookie();
        setStatus("ok");
      } else {
        setStatus("denied");
      }
    } catch {
      setStatus("denied");
    }
  };

  useEffect(() => {
    // Fast path: use SSR verdict for the first paint, then re-verify client-side.
    if (initial?.phase === "ok") setStatus("ok");
    else if (initial?.phase === "denied") setStatus("denied");
    refresh();
    // Listen ONLY on the admin client so customer sign-in/out never triggers
    // an admin re-check (and vice versa).
    const { data: sub } = adminSupabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") refresh();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (status === "loading") {
    return (
      <div className="min-h-screen grid place-items-center bg-muted/30" data-admin-loading>
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (status === "signed_out") return <AdminLoginScreen onSuccess={refresh} />;
  if (status === "denied") return <AccessDeniedScreen email={email} onSignedOut={refresh} />;
  return (
    <AdminGateContext.Provider value={{ roles }}>
      <AdminLayout key="admin-layout" />
    </AdminGateContext.Provider>
  );
}


function AdminLoginScreen({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    // Sign in on the ADMIN client only. This does not create a session on
    // the shared customer client's localStorage key.
    const { data, error } = await adminSupabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      setErr(error?.message ?? "Sign-in failed");
      setBusy(false);
      return;
    }
    try {
      const roles = await fetchUserRolesStrict(data.user.id, adminSupabase);
      if (!hasAdminAccess(roles)) {
        await adminSupabase.auth.signOut();
        setErr("This account does not have admin access.");
        setBusy(false);
        return;
      }
    } catch {
      await adminSupabase.auth.signOut();
      setErr("Could not verify admin permissions.");
      setBusy(false);
      return;
    }
    if (!remember) {
      // Best-effort: clear persisted session marker so browser close ends session.
      try {
        window.sessionStorage.setItem("veggiedoor-admin-no-remember", "1");
      } catch {
        /* ignore */
      }
    }
    toast.success("Welcome back");
    setBusy(false);
    onSuccess();
  }

  return (
    <div
      className="min-h-screen grid place-items-center bg-gradient-to-br from-muted/40 to-background p-6"
      data-admin-login
    >
      <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <Logo className="h-10 w-auto" />
          <span className="mt-3 rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
            Admin CMS
          </span>
          <h1 className="mt-4 text-2xl font-bold">Sign in to VeggieDoor Admin</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Restricted to authorized administrators.
          </p>
        </div>

        <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Email
          </label>
          <div className="relative">
            <MailIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-border/60 bg-background px-9 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="admin@veggiedoor.com"
            />
          </div>

          <label className="mt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-border/60 bg-background px-9 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="••••••••"
            />
          </div>

          <div className="mt-1 flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-2 text-muted-foreground">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="accent-primary"
              />
              Remember me
            </label>
            <span className="text-muted-foreground/70">
              Forgot password? Contact a super admin.
            </span>
          </div>

          {err && (
            <p className="mt-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {err}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ShieldCheck className="size-4" />
            )}
            {busy ? "Signing in…" : "Sign in to Admin"}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] text-muted-foreground">
          Not an administrator?{" "}
          <Link to="/" className="font-semibold text-primary hover:underline">
            Return to VeggieDoor
          </Link>
        </p>
      </div>
    </div>
  );
}

function AdminLayout() {
  const router = useRouter();
  const location = useLocation();
  const { roles } = useContext(AdminGateContext);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("veggiedoor-admin-sidebar-collapsed") === "1";
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    window.localStorage.setItem("veggiedoor-admin-sidebar-collapsed", collapsed ? "1" : "0");
  }, [collapsed]);

  const signOut = async () => {
    await adminSupabase.auth.signOut();
    await clearAdminCookie();
    await restoreCustomerSession();
    toast.success("Signed out from admin");
    router.invalidate();
  };

  const sections: { to: string; label: string; icon: any; section: AdminSection }[] = [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, section: "dashboard" },
    { to: "/admin/orders", label: "Orders", icon: ClipboardList, section: "orders" },
    { to: "/admin/products", label: "Catalog", icon: Package, section: "products" },
    { to: "/admin/categories", label: "Categories", icon: LayoutGrid, section: "products" },
    { to: "/admin/logistics", label: "Logistics", icon: Truck, section: "logistics" },
    { to: "/admin/users", label: "Users & RBAC", icon: Users, section: "users" },
    { to: "/admin/coupons", label: "Coupons", icon: Ticket, section: "marketing" },
    { to: "/admin/marketing", label: "Newsletter", icon: Mail, section: "marketing" },
    { to: "/admin/media", label: "Media Library", icon: ImageIcon, section: "media" },
    { to: "/admin/settings", label: "Settings", icon: Settings, section: "settings" },
    { to: "/admin/system", label: "Health", icon: Activity, section: "system" },
  ];

  const items = sections.filter((s) => canAccess(roles, s.section));
  const active = (t: (typeof items)[0]) =>
    location.pathname === t.to || (t.to !== "/admin" && location.pathname.startsWith(t.to));

  const asideWidth = collapsed ? "lg:w-16" : "lg:w-64";
  const mainOffset = collapsed ? "lg:pl-16" : "lg:pl-64";
  const mainPadding = "p-4 sm:p-6 lg:p-8";

  return (
    <div className="flex min-h-screen w-full bg-background selection:bg-primary/10">
      <AdminKeyHandler onToggle={() => setCollapsed((c) => !c)} />
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 sm:w-64 flex-col border-r border-border/60 bg-card transition-all duration-300 ease-in-out lg:translate-x-0 ${asideWidth} ${open ? "translate-x-0" : "-translate-x-full"} shadow-2xl lg:shadow-none`}
      >
        <div
          className={`flex items-center gap-2 border-b border-border/60 py-3 ${collapsed ? "px-2 justify-center" : "px-4"}`}
        >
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
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </button>
          <button
            onClick={() => setOpen(false)}
            className="ml-auto grid size-8 place-items-center rounded-full hover:bg-muted lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>
        <nav className={`flex-1 overflow-y-auto ${collapsed ? "p-2" : "p-3"}`}>
          {items.map((t) => (
            <Link
              key={t.to}
              to={t.to as never}
              onClick={() => setOpen(false)}
              className={`mb-0.5 flex items-center gap-3 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                collapsed ? "justify-center px-2" : "px-3"
              } ${
                active(t)
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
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
            className={`mb-1 flex items-center gap-3 rounded-xl py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-500/10 ${collapsed ? "justify-center px-2" : "px-3"}`}
          >
            <Eye className="size-4" /> {!collapsed && "Preview storefront"}
          </a>
          <button
            onClick={signOut}
            className={`flex w-full items-center gap-3 rounded-xl py-2.5 text-sm font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive ${collapsed ? "justify-center px-2" : "px-3"}`}
          >
            <LogOut className="size-4" /> {!collapsed && "Sign out"}
          </button>
        </div>
      </aside>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden"
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Main */}
      <div className={`transition-all duration-300 ease-in-out w-full ${mainOffset}`}>
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border/60 bg-card/90 px-4 py-3 backdrop-blur lg:px-8">
          <button
            onClick={() => setOpen(true)}
            className="grid size-9 place-items-center rounded-full hover:bg-muted lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="flex flex-1 items-center justify-between gap-4">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground hidden sm:block">
              VeggieDoor <span className="text-primary">Admin</span>
            </h2>
            <div className="flex items-center gap-2 ml-auto">
              <button className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                <Bell className="size-4" />
              </button>
            </div>
          </div>
        </header>
        <main className={mainPadding}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function AccessDeniedScreen({
  email,
  onSignedOut,
}: {
  email: string | null;
  onSignedOut: () => void;
}) {
  const signOut = async () => {
    await adminSupabase.auth.signOut();
    await clearAdminCookie();
    toast.success("Signed out");
    onSignedOut();
  };
  return (
    <div className="min-h-screen grid place-items-center bg-muted/30 p-6" data-admin-denied>
      <div className="max-w-md w-full rounded-2xl border border-border/60 bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
          <ShieldCheck className="size-6" />
        </div>
        <h1 className="text-2xl font-bold">Admin access required</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You're signed in as{" "}
          <span className="font-semibold text-foreground">{email ?? "unknown"}</span>, but this
          account doesn't have admin permissions.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            onClick={signOut}
            className="w-full rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Sign in with another account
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

