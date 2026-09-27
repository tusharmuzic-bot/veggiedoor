import { useEffect, useState } from "react";
import { Eye, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { hydrateCatalog } from "@/lib/veggie-data";
import { usePreviewMode } from "@/hooks/use-preview-mode";
import { useAuth } from "@/hooks/use-auth";
import { fetchCachedUserRoles, hasAdminAccess, type AppRole } from "@/lib/admin-permissions";

// When ?preview=1 is present AND the caller is an admin, refetch the
// full catalog (including drafts) via the authenticated Supabase client
// and re-hydrate the in-memory store so storefront pages render
// unpublished data as it would look post-publish.
export function PreviewGate() {
  const on = usePreviewMode();
  const { user } = useAuth();
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState<{ p: number; c: number } | null>(null);

  const isAdmin = !!user && hasAdminAccess(roles);

  useEffect(() => {
    if (!user) {
      setRoles([]);
      return;
    }
    let cancelled = false;
    fetchCachedUserRoles(user.id).then((r) => {
      if (!cancelled) setRoles(r);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!on || !isAdmin) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [pRes, cRes] = await Promise.all([
          supabase.from("products").select("*").order("name"),
          supabase.from("categories").select("*").order("name"),
        ]);
        if (cancelled) return;
        hydrateCatalog({
          products: (pRes.data ?? []) as never,
          categories: (cRes.data ?? []) as never,
        });
        setCount({ p: pRes.data?.length ?? 0, c: cRes.data?.length ?? 0 });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [on, isAdmin]);

  if (!on) return null;

  const exitHref = () => {
    if (typeof window === "undefined") return "/";
    const url = new URL(window.location.href);
    url.searchParams.delete("preview");
    return url.pathname + (url.search ? url.search : "") + url.hash;
  };

  return (
    <div className="fixed inset-x-0 top-0 z-[80] flex items-center justify-center gap-3 border-b border-amber-500/40 bg-amber-500/95 px-4 py-2 text-amber-950 shadow-md backdrop-blur">
      <Eye className="size-4" />
      <span className="text-xs font-bold uppercase tracking-wider">Preview mode</span>
      <span className="hidden text-xs sm:inline">
        {!isAdmin
          ? "Sign in as admin to see draft content"
          : loading
            ? "Loading drafts…"
            : count
              ? `Showing ${count.p} products · ${count.c} categories (drafts included)`
              : "Showing draft content"}
      </span>
      <a
        href={exitHref()}
        className="ml-auto inline-flex items-center gap-1 rounded-full bg-amber-950 px-3 py-1 text-[11px] font-bold text-amber-50 hover:bg-amber-900"
      >
        <X className="size-3" /> Exit preview
      </a>
    </div>
  );
}
