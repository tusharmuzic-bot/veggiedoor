import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchUserRoles, type AppRole } from "@/lib/admin-permissions";

/**
 * Small hook returning the current user's roles for gating UI in admin
 * routes. Route-level access is already enforced by the admin layout's
 * `beforeLoad`; this hook exists to gate individual sensitive controls
 * (rollback, publish, delete, commit) inside pages.
 */
export function useAdminRoles(): { roles: AppRole[]; loading: boolean } {
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        if (!cancelled) {
          setRoles([]);
          setLoading(false);
        }
        return;
      }
      const r = await fetchUserRoles(data.user.id);
      if (!cancelled) {
        setRoles(r);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return { roles, loading };
}
