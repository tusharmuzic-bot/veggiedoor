import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useWishlist } from "@/lib/store";
import { useAuth } from "@/hooks/use-auth";

/**
 * Bidirectional sync between the local (zustand) wishlist and the
 * `wishlist_items` table so signed-in users see the same saves across
 * devices. On mount we merge server ↔ local (union), then subscribe to
 * realtime changes and mirror local toggles into the DB.
 */
export function useWishlistSync() {
  const { user } = useAuth();
  const initialized = useRef(false);

  useEffect(() => {
    if (!user) {
      initialized.current = false;
      return;
    }
    let cancelled = false;

    (async () => {
      const { data } = await supabase
        .from("wishlist_items")
        .select("product_slug")
        .eq("user_id", user.id);
      if (cancelled) return;
      const server = new Set((data ?? []).map((r: { product_slug: string }) => r.product_slug));
      const local = new Set(useWishlist.getState().slugs);
      const union = new Set([...server, ...local]);
      useWishlist.setState({ slugs: [...union] });

      // Push any locally-added items that weren't on the server yet.
      const toInsert = [...local].filter((s) => !server.has(s));
      if (toInsert.length) {
        await supabase
          .from("wishlist_items")
          .insert(toInsert.map((product_slug) => ({ user_id: user.id, product_slug })));
      }
      initialized.current = true;
    })();

    const ch = supabase
      .channel(`wishlist-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wishlist_items", filter: `user_id=eq.${user.id}` },
        async () => {
          const { data } = await supabase
            .from("wishlist_items")
            .select("product_slug")
            .eq("user_id", user.id);
          const remote = (data ?? []).map((r: { product_slug: string }) => r.product_slug);
          useWishlist.setState({ slugs: remote });
        },
      )
      .subscribe();

    const unsub = useWishlist.subscribe((state, prev) => {
      if (!initialized.current) return;
      const before = new Set(prev.slugs);
      const after = new Set(state.slugs);
      const added = [...after].filter((s) => !before.has(s));
      const removed = [...before].filter((s) => !after.has(s));
      (async () => {
        if (added.length) {
          await supabase.from("wishlist_items").upsert(
            added.map((product_slug) => ({ user_id: user.id, product_slug })),
            { onConflict: "user_id,product_slug" },
          );
        }
        if (removed.length) {
          await supabase
            .from("wishlist_items")
            .delete()
            .eq("user_id", user.id)
            .in("product_slug", removed);
        }
      })();
    });

    return () => {
      cancelled = true;
      unsub();
      void supabase.removeChannel(ch);
    };
  }, [user]);
}
