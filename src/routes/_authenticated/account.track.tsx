import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Radar, Package } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountShell, GlassPanel } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/track")({
  component: TrackHubPage,
  head: () => ({
    meta: [{ title: "Live tracking · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

function TrackHubPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<
    Array<{ id: string; order_number: string; status: string; created_at: string }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    const load = async () => {
      const { data } = await supabase
        .from("orders")
        .select("id, order_number, status, created_at")
        .eq("user_id", user.id)
        .in("status", ["pending", "confirmed", "preparing", "packed", "out_for_delivery"])
        .order("created_at", { ascending: false });
      setRows((data ?? []) as typeof rows);
      setLoading(false);
    };
    load();
    const ch = supabase
      .channel(`account-track-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` },
        load,
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user]);

  return (
    <AccountShell title="Live tracking" description="Every basket currently on its way to you.">
      {loading ? (
        <div className="grid place-items-center py-20">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : rows.length === 0 ? (
        <GlassPanel className="text-center">
          <Package className="mx-auto size-10 text-muted-foreground/60" />
          <p className="mt-3 font-serif text-lg">Nothing on the way right now</p>
          <p className="text-sm text-muted-foreground">
            When an order is being prepared, you'll see it here in real time.
          </p>
          <Link
            to="/shop"
            search={{ q: undefined, category: undefined, mode: "instant" }}
            className="mt-4 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Start a new order
          </Link>
        </GlassPanel>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((o) => (
            <Link
              to="/track/$id"
              params={{ id: o.id }}
              key={o.id}
              className="group rounded-2xl border border-border/60 bg-card/60 p-5 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Radar className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    {o.status.replace(/_/g, " ")}
                  </p>
                  <p className="font-serif text-lg">{o.order_number}</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Started {new Date(o.created_at).toLocaleString("en-IN")}
              </p>
              <p className="mt-2 text-xs font-semibold text-primary group-hover:underline">
                Open live tracker →
              </p>
            </Link>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
