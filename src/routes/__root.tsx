import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  useNavigate,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Fragment, useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { captureClientError, installClientErrorReporting } from "../lib/client-error-reporting";
import { initPerfMonitoring } from "../lib/perf";
import { MobileBottomNav } from "@/components/veggie/MobileBottomNav";
import { MobileCartBar } from "@/components/veggie/MobileCartBar";
import { PwaUpdatePrompt } from "@/components/veggie/PwaUpdatePrompt";
import { SiteSeoHandler } from "@/components/veggie/SiteSeoHandler";
import { PreviewGate } from "@/components/veggie/PreviewGate";
import { AnnouncementBar } from "@/components/veggie/AnnouncementBar";
import { QaDebugPanel } from "@/components/veggie/QaDebugPanel";
import { PreviewBanner } from "@/components/admin/PreviewBanner";
import { SplashLoader } from "@/components/veggie/SplashLoader";
import { OnboardingChecklist } from "@/components/veggie/OnboardingChecklist";
import { catalogQueryOptions, siteBundleQueryOptions, refreshPublicHomepage } from "@/lib/public-shop-queries";
import { hydrateCatalog } from "@/lib/veggie-data";
import { subscribeRealtimeCache } from "@/lib/realtime-cache";
import { initPrefsSync } from "@/lib/prefs-sync";
import { loadHapticSettings } from "@/lib/haptics";
import { absUrl } from "@/lib/seo-head";
import { clearUserRoleCache, fetchCachedUserRoles } from "@/lib/admin-permissions";

export { siteBundleQueryOptions } from "@/lib/public-shop-queries";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  const normalizedError = error instanceof Error ? error : new Error(String(error));
  console.error(normalizedError);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(normalizedError, { boundary: "tanstack_root_error_component" });
    void captureClientError(normalizedError, {
      mechanism: "react_error_boundary",
      context: { boundary: "tanstack_root_error_component" },
    });
  }, [normalizedError]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => {
    const title = "VeggieDoor — Fresh vegetables & fruits delivered";
    const description = "Premium farm-to-home vegetables, fruits and herbs with same-day delivery and an AI nutrition assistant.";
    const ogImage = "/og-image.png";
    const v = "2026.1";
    const absOg = absUrl(ogImage, v);
    const canonical = absUrl("/");

    return {
      meta: [
        { charSet: "utf-8" },
        { title },
        { name: "description", content: description },
        { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
        { name: "theme-color", content: "#2f6b3a" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonical },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "google-site-verification", content: "502N8aLcIgFnbW9klwRMugCOO0eqWEVECNTPmvPVZxc" },
      ],
      links: [
        { rel: "canonical", href: canonical },
        {
          rel: "stylesheet",
          href: appCss,
        },
        { rel: "icon", href: "/favicon.png?v=20261011", type: "image/png", sizes: "64x64" },
        { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
        { rel: "manifest", href: "/manifest.webmanifest" },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "VeggieDoor",
            url: "https://www.veggiedoor.com",
            description:
              "Premium farm-to-home vegetables, fruits and herbs with same-day delivery and an AI nutrition assistant.",
          }),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "VeggieDoor",
            url: "https://www.veggiedoor.com",
          }),
        },
      ],
    };
  },
  // Fetch both public data sets in parallel up front so server rendering
  // doesn't wait on them one after another (each suspense used to add a trip).
  beforeLoad: async ({ context }) => {
    // Product and category loaders run before the React catalog provider mounts.
    const catalog = await context.queryClient.ensureQueryData(catalogQueryOptions);
    hydrateCatalog(catalog);
  },
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(siteBundleQueryOptions);
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Admin is a fully isolated application shell: no storefront chrome
  // (announcement bar, mobile nav, PWA prompt, storefront SEO handler,
  // preview gate) is allowed to render inside /admin/*. This check must
  // work during SSR as well as after hydration, so we read `pathname`
  // directly instead of gating on `useHydrated()`.
  const isAdmin = pathname.startsWith("/admin");
  const isRider = pathname.startsWith("/rider");

  useEffect(() => {
    if (pathname !== "/") return;
    void refreshPublicHomepage(queryClient).catch((error: unknown) => {
      // Keep the public snapshot visible during a transient outage. Existing
      // query retry and realtime invalidation still recover fresh content.
      console.warn("Could not refresh public homepage content", error);
    });
  }, [pathname, queryClient]);

  // CRITICAL RBAC REDIRECT: Ensure riders cannot access storefront or admin.
  // This effect runs on every route transition.
  useEffect(() => {
    let mounted = true;
    import("@/integrations/supabase/client").then(async ({ supabase }) => {
      if (!mounted) return;
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) return;

      const roles = await fetchCachedUserRoles(session.user.id);
      
      const isRiderOnly = roles.includes("rider") && !roles.includes("admin") && !roles.includes("super_admin");
      
      if (isRiderOnly && !pathname.startsWith("/rider") && pathname !== "/rider/login" && pathname !== "/rider/signup") {
        console.log("Rider detected on unauthorized path, redirecting...");
        
        const { data: onboarding } = await supabase
          .from("rider_availability")
          .select("onboarding_completed")
          .eq("user_id", session.user.id)
          .maybeSingle();

        const target = (!onboarding || !onboarding.onboarding_completed) 
          ? "/rider/onboarding" 
          : "/rider/dashboard";
        
        if (mounted) {
          window.location.replace(target);
        }
      }
    });
    return () => { mounted = false; };
  }, [pathname]);

  // Boot lightweight perf monitoring once per session; safe to call more than once.
  useEffect(() => {
    initPerfMonitoring();
  }, []);

  // Global runtime error reporting (window errors + unhandled rejections).
  useEffect(() => installClientErrorReporting(), []);

  // Anonymous real-visitor speed samples for the admin live dashboard.
  useEffect(() => {
    void import("../lib/perf-beacon").then((m) => m.installPerfBeacon());
  }, []);

  // Performance telemetry (LCP/CLS/INP) + rolling crash replay buffer. Both
  // are lazy: nothing loads until the browser is idle after hydration.
  useEffect(() => {
    let disposeVitals: (() => void) | undefined;
    let disposeReplay: (() => void) | undefined;
    const start = () => {
      void import("../lib/web-vitals-client").then((m) => {
        disposeVitals = m.installWebVitals();
      });
      // Crash replay is only useful once the shopper is actually interacting,
      // so its recorder stays off the critical path until the first input.
      const startReplay = () => {
        void import("../lib/session-replay").then((m) => {
          disposeReplay = m.installSessionReplay();
        });
      };
      window.addEventListener("pointerdown", startReplay, { once: true, passive: true });
      window.addEventListener("keydown", startReplay, { once: true });
    };
    const idle = window.requestIdleCallback?.(start, { timeout: 3000 });
    if (idle === undefined) {
      const t = window.setTimeout(start, 1500);
      return () => window.clearTimeout(t);
    }
    return () => {
      window.cancelIdleCallback?.(idle);
      disposeVitals?.();
      disposeReplay?.();
    };
  }, []);

  // Single global auth listener. Filter to identity transitions only —
  // TOKEN_REFRESHED/INITIAL_SESSION fire constantly and would thrash the
  // router. Skip invalidating queries on SIGNED_OUT so we don't refetch
  // protected data against the cleared session (401 storm).
  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | null = null;
    import("@/integrations/supabase/client").then(({ supabase }) => {
      if (!mounted) return;
      const { data: sub } = supabase.auth.onAuthStateChange((event) => {
        if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
        clearUserRoleCache();
        router.invalidate();
        if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
      });
      unsubscribe = () => sub.subscription.unsubscribe();
    });
    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [router, queryClient]);

  // Live CMS → storefront sync. Subscribes once per session.
  useEffect(() => {
    return subscribeRealtimeCache(queryClient, router);
  }, [queryClient, router]);

  // Cross-device sync for Sound & notification preferences.
  useEffect(() => initPrefsSync(), []);

  // Load admin-controlled haptic policy (intensity + per-scope toggles).
  useEffect(() => {
    void loadHapticSettings();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="ambient-depth" aria-hidden />
      {isAdmin ? (
        <Outlet />
      ) : isRider ? (
        <RiderLayout>
          <Outlet />
        </RiderLayout>
      ) : (
        <>
          <CatalogHydrator>
            <PreviewBanner />
            <AnnouncementBar />
            <Outlet />
          </CatalogHydrator>
          <MobileCartBar />
          <MobileBottomNav />
          <PwaUpdatePrompt />
          <SiteSeoHandler />
          <PreviewGate />
          <OnboardingChecklist />
          <PreferencesApplierMount />
        </>
      )}
      <QaDebugPanel />
    </QueryClientProvider>
  );
}

import { Truck, User, LogOut, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { NotificationBell } from "@/components/veggie/NotificationBell";

function RiderLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Do not show navigation on login/signup pages
  const isAuthPage = pathname === "/rider/login" || pathname === "/rider/signup";

  if (isAuthPage) return <>{children}</>;

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/rider/login", search: { source: "qr" } as any });
  };

  const navItems = [
    { to: "/rider/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/rider/profile", label: "Profile", icon: User },
  ];

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-xl bg-primary/10 text-primary grid place-items-center">
              <Truck className="size-5" />
            </div>
            <span className="font-bold text-sm tracking-tight">Rider Portal</span>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell className="scale-90" />
            <button
              onClick={handleLogout}
              className="p-2 rounded-full text-muted-foreground hover:text-destructive transition-colors"
              title="Sign out"
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </div>
      </header>
      
      <main className="flex-1 w-full max-w-lg mx-auto">
        {children}
      </main>

      <nav className="glass-strong fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-3xl px-2 py-2 shadow-lg max-w-md mx-auto">
        {navItems.map((item) => {
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center gap-1 rounded-2xl px-6 py-2 text-[10px] font-bold transition-colors ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <item.icon className="size-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

// Lazy import to avoid pulling the hook chain into SSR-critical path.
import { PreferencesApplier } from "@/hooks/use-preferences";
function PreferencesApplierMount() {
  return <PreferencesApplier />;
}

// Hydrate the shared catalog cache (PRODUCTS / CATEGORIES / BESTSELLERS / …)
// before any child route renders. Runs both during SSR and on the client;
// hydrateCatalog is idempotent so re-runs are safe. Must live inside the
// QueryClientProvider tree so useSuspenseQuery can find the client.
function CatalogHydrator({ children }: { children: ReactNode }) {
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  hydrateCatalog(catalog);
  const catalogVersion = JSON.stringify(catalog);
  return <Fragment key={catalogVersion}>{children}</Fragment>;
}
