import { createFileRoute, Link, Outlet, useLocation, useRouter } from "@tanstack/react-router";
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
  Lock,
  Heart,
  Bug,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createContext, useContext } from "react";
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
import { cn } from "@/lib/utils";

// Server-side gate: reads the httpOnly `vd_admin_at` cookie and returns
// { phase: 'ok' | 'login' | 'denied' } BEFORE the admin component tree
// is sent to the browser. Non-admins never receive admin HTML.
// The client `AdminGate` re-validates in the browser for defence in depth.
export const Route = createFileRoute("/admin")({
  loader: async () => {
    try {
      return await verifyAdminCookie();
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
  { to: "/admin/roles", label: "Roles & Access", icon: UserCog, section: "roles" },
  { to: "/admin/settings", label: "Settings", icon: Settings, section: "settings" },
  { to: "/admin/activity", label: "Activity Log", icon: Activity, section: "activity" },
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
  const email = gate.email;
  const items = NAV.filter((t) => canAccess(roles, t.section));
  const label = roles.includes("super_admin")
    ? "Super Admin"
    : roles.includes("admin")
      ? "Admin"
      : (roles[0] ?? "Staff");

  const signOut = async () => {
    await adminSupabase.auth.signOut();
    await clearAdminCookie();
    await restoreCustomerSession();
    toast.success("Signed out of Admin");
  };

  const active = (t: NavItem) => (t.exact ? path === t.to : path.startsWith(t.to));
  const navItems = NAV.filter((t) => canAccess(roles, t.section));
  const activeLabel = navItems.find(active)?.label ?? "Admin";

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Sidebar: Mobile (Drawer) and Desktop (Sticky Column) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border/60 bg-card transition-transform duration-300 lg:sticky lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
          collapsed && "lg:w-20"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border/60 px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <Logo className={cn("h-8 w-auto transition-all", collapsed && "lg:scale-75")} />
            {!collapsed && (
              <span className="text-sm font-bold tracking-tight lg:block">VeggieDoor</span>
            )}
          </Link>
          <button onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-muted lg:hidden">
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4 custom-scrollbar">
          {navItems.map((t) => {
            const isAct = active(t);
            return (
              <Link
                key={t.to}
                to={t.to as any}
                onClick={() => setOpen(false)}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  isAct
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                title={collapsed ? t.label : undefined}
              >
                <t.icon className={cn("size-5 shrink-0", !isAct && "text-muted-foreground/70 group-hover:text-foreground")} />
                {!collapsed && <span>{t.label}</span>}
                {isAct && !collapsed && (
                  <div className="ml-auto size-1.5 rounded-full bg-primary-foreground/40" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border/60 p-4">
          <button
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="size-5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>

        {/* Desktop Collapse Toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-20 hidden size-6 place-items-center rounded-full border border-border/60 bg-card text-muted-foreground hover:text-foreground lg:grid"
        >
          {collapsed ? <ChevronRight className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b border-border/60 bg-background/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setOpen(true)}
              className="rounded-full p-2 hover:bg-muted lg:hidden"
            >
              <Menu className="size-5" />
            </button>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-foreground">{activeLabel}</h2>
              <div className="hidden size-1 rounded-full bg-border sm:block" />
              <div className="hidden text-xs font-medium text-muted-foreground sm:block">
                {label}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <AdminLanguageSwitcher />
            <NotificationBell />
            <div className="h-4 w-px bg-border mx-1 hidden sm:block" />
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <div className="text-xs font-bold text-foreground">Admin</div>
                <div className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                  {email}
                </div>
              </div>
              <div className="size-8 rounded-full bg-primary/10 grid place-items-center">
                <UserCog className="size-4 text-primary" />
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">
          <AdminRouteBoundary routeKey={path}>
            {(() => {
              const currentSection = sectionForPath(path);
              if (currentSection && !canAccess(roles, currentSection)) {
                return (
                  <div className="flex min-h-[400px] flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/50 p-12 text-center">
                    <div className="mb-4 grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
                      <ShieldCheck className="size-6" />
                    </div>
                    <h3 className="text-xl font-bold">Access Denied</h3>
                    <p className="mt-2 text-sm text-muted-foreground">
                      You do not have permission to access the{" "}
                      <span className="font-semibold text-foreground">{activeLabel}</span> section.
                    </p>
                    <Link
                      to="/admin"
                      className="mt-6 rounded-full bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
                    >
                      Return to Dashboard
                    </Link>
                  </div>
                );
              }
              return <Outlet />;
            })()}
          </AdminRouteBoundary>
        </main>

      </div>

      {/* Mobile Overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      
      <MediaJobsPanel />
      <AdminNotificationProvider />
    </div>
  );
}
// -------------------- Admin Gate (dedicated login) --------------------
type GateCtx = { roles: AppRole[]; email: string | null };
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

export async function restoreCustomerSession() {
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

export async function clearAdminCookie(): Promise<void> {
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
    <AdminGateContext.Provider value={{ roles, email }}>
      <AdminLayout />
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
