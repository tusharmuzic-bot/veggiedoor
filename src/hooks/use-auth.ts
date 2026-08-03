import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Session-aware auth hook. Subscribes to Supabase auth state changes and
 * exposes `user` + `loading` for gating UI. Session lives in localStorage on
 * the browser, so during SSR `loading` starts true and `user` starts null;
 * the first client render resolves both.
 *
 * Do NOT use this to protect a route — that's the job of the
 * `_authenticated` layout in `src/routes/_authenticated/route.tsx`. Use this
 * only to render session-aware UI (header account menu, sign-in CTAs).
 */
export function useAuth(): { user: User | null; session: Session | null; loading: boolean } {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Register listener BEFORE the initial getSession to avoid missing an
    // event that fires between hook mount and initial fetch.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setLoading(false);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return { user: session?.user ?? null, session, loading };
}
