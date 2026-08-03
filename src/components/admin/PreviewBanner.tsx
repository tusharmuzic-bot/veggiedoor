import { useEffect, useState } from "react";
import { Eye, X } from "lucide-react";
import { isPreviewActive, setPreviewCookie } from "@/lib/use-preview";
import { supabase } from "@/integrations/supabase/client";
import { hasAdminAccess, fetchUserRoles } from "@/lib/admin-permissions";

// Shown on the storefront ONLY when: (1) preview mode is active and
// (2) the viewer is authenticated with admin access. Public visitors
// never render this component (nothing to leak).
export function PreviewBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isPreviewActive()) return;
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      const roles = await fetchUserRoles(data.user.id);
      if (!cancelled && hasAdminAccess(roles)) setShow(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  if (!show) return null;
  return (
    <div className="sticky top-0 z-[60] flex items-center gap-2 border-b border-amber-500/40 bg-amber-500/95 px-4 py-2 text-xs font-semibold text-amber-950">
      <Eye className="size-4" />
      <span>Preview mode — draft content is visible. Public visitors do not see this.</span>
      <button
        onClick={() => {
          setPreviewCookie(false);
          window.location.search = "";
        }}
        className="ml-auto flex items-center gap-1 rounded-full bg-amber-950/10 px-2 py-1 hover:bg-amber-950/20"
      >
        <X className="size-3" /> Exit preview
      </button>
    </div>
  );
}
