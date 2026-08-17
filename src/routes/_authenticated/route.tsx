import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/**
 * Managed protected-route gate.
 *
 * ssr:false is required because the Supabase session lives in localStorage,
 * which the server cannot read. Rendering this subtree server-side would
 * either flash the /auth page for signed-in users on hard refresh or hit a
 * redirect loop. The client runs the getUser() check before rendering any
 * child; server functions called from those children are authenticated by
 * the bearer attacher registered in src/start.ts.
 */
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({
        to: "/auth",
        search: { redirect: location.href },
      });
    }
    
    // Block riders from storefront profile/account pages
    const { fetchUserRoles } = await import("@/lib/admin-permissions");
    const roles = await fetchUserRoles(data.user.id);
    if (roles.includes("rider") && !roles.includes("admin") && !roles.includes("super_admin")) {
      // Allow checkout flow but block generic profile pages
      if (location.pathname.startsWith('/profile') || location.pathname.startsWith('/account')) {
        throw redirect({ to: "/rider/dashboard" });
      }
    }

    return { user: data.user };
  },
  component: () => <Outlet />,
});
