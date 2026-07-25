import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { LogOut, Package, Heart, Gift, ChevronRight, ShieldCheck, Radar, MapPin } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useWishlist } from "@/lib/store";
import { formatINR } from "@/lib/veggie-data";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account")({
  component: AccountPage,
  head: () => ({ meta: [{ title: "Your account · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

type Profile = { display_name: string | null; avatar_url: string | null; phone: string | null };
type OrderRow = { id: string; order_number: string | null; total: number; status: string; created_at: string };

const ACTIVE = new Set(["pending", "confirmed", "preparing", "packed", "out_for_delivery"]);

function AccountPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const wishCount = useWishlist((s) => s.slugs.length);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [rewards, setRewards] = useState(0);

  useEffect(() => {
    let alive = true;
    supabase
      .from("profiles")
      .select("display_name, avatar_url, phone")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => alive && setProfile(data ?? null));
    supabase
      .rpc("has_role", { _user_id: user.id, _role: "admin" })
      .then(({ data }) => { if (alive) setIsAdmin(Boolean(data)); });
    supabase
      .from("orders")
      .select("id, order_number, total, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(6)
      .then(({ data }) => alive && setOrders((data ?? []) as OrderRow[]));
    supabase
      .from("reward_ledger")
      .select("points")
      .eq("user_id", user.id)
      .then(({ data }) => alive && setRewards(((data ?? []) as { points: number }[]).reduce((s, r) => s + (r.points ?? 0), 0)));
    return () => { alive = false; };
  }, [user.id]);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  }

  const active = orders.filter((o) => ACTIVE.has(o.status));
  const displayName = profile?.display_name ?? user.email?.split("@")[0] ?? "there";

  return (
    <AccountShell title={`Welcome back, ${displayName}`} description="Everything about your VeggieDoor account in one place.">
      {/* Top summary */}
      <div className="grid gap-4 md:grid-cols-4">
        <GlassPanel className="md:col-span-2 flex items-center gap-4">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="size-16 rounded-full object-cover ring-2 ring-primary/20" />
          ) : (
            <div className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary text-xl font-serif">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-serif text-xl text-foreground truncate">{displayName}</p>
            <p className="text-sm text-muted-foreground truncate">{user.email}</p>
            {profile?.phone && <p className="text-xs text-muted-foreground">{profile.phone}</p>}
          </div>
          <Link to="/account/profile" className="rounded-full border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted">Edit</Link>
        </GlassPanel>

        <StatCard icon={Package} label="Total orders" value={orders.length.toString()} to="/account/orders" />
        <StatCard icon={Gift} label="Reward points" value={`${rewards} · ${formatINR(rewards)}`} to="/account/rewards" />
      </div>

      {/* Active orders */}
      <div className="mt-8">
        <SectionHeading title="Active orders" action={<Link to="/account/track" className="text-xs font-semibold text-primary hover:underline">Live tracking →</Link>} />
        {active.length === 0 ? (
          <GlassPanel className="text-center text-sm text-muted-foreground">
            <Radar className="mx-auto mb-2 size-6 text-primary" />
            No orders in progress. <Link to="/shop" className="font-semibold text-primary hover:underline">Start shopping →</Link>
          </GlassPanel>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {active.map((o) => (
              <li key={o.id}>
                <Link to="/account/orders/$id" params={{ id: o.id }} className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 p-4 hover:bg-muted/40 transition">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground truncate">#{o.order_number ?? o.id.slice(0, 8)}</p>
                    <p className="text-xs text-muted-foreground capitalize">{o.status.replace(/_/g, " ")} · {formatINR(o.total)}</p>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Recent orders */}
      <div className="mt-8">
        <SectionHeading title="Recent orders" action={<Link to="/account/orders" className="text-xs font-semibold text-primary hover:underline">View all →</Link>} />
        {orders.length === 0 ? (
          <GlassPanel className="text-center text-sm text-muted-foreground">No orders yet.</GlassPanel>
        ) : (
          <ul className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card/60">
            {orders.slice(0, 5).map((o) => (
              <li key={o.id}>
                <Link to="/account/orders/$id" params={{ id: o.id }} className="flex items-center gap-3 p-4 hover:bg-muted/40">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground truncate">#{o.order_number ?? o.id.slice(0, 8)}</p>
                    <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString("en-IN")} · {formatINR(o.total)}</p>
                  </div>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider capitalize text-muted-foreground">{o.status.replace(/_/g, " ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Quick links */}
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <QuickLink icon={Heart} label="Wishlist" hint={`${wishCount} items`} to="/wishlist" />
        <QuickLink icon={MapPin} label="Addresses" hint="Manage delivery" to="/account/addresses" />
        <QuickLink icon={Gift} label="Coupons" hint="Save more" to="/account/rewards" />
        <QuickLink icon={ShieldCheck} label="Security" hint="Password & data" to="/account/security" />
      </div>

      {/* Footer actions */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/60 p-4">
        {isAdmin ? (
          <Link to="/admin" className="text-sm font-semibold text-primary hover:underline">Open admin panel →</Link>
        ) : <span />}
        <button onClick={handleSignOut} className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-sm font-semibold hover:bg-muted">
          <LogOut className="size-4" /> Sign out
        </button>
      </div>
    </AccountShell>
  );
}

function StatCard({ icon: Icon, label, value, to }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; to: string }) {
  return (
    <Link to={to} className="group rounded-2xl border border-border/60 bg-card/60 p-4 backdrop-blur hover:bg-muted/40 transition">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        <Icon className="size-4 text-primary" /> {label}
      </div>
      <p className="mt-2 font-serif text-2xl text-foreground">{value}</p>
    </Link>
  );
}

function QuickLink({ icon: Icon, label, hint, to }: { icon: React.ComponentType<{ className?: string }>; label: string; hint: string; to: string }) {
  return (
    <Link to={to} className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 p-4 hover:bg-muted/40 transition">
      <div className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary"><Icon className="size-5" /></div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition" />
    </Link>
  );
}

  async function handleSignOut() {
    // Cancel in-flight queries so they don't 401 after signOut lands, then
    // drop any protected data so a back-button hit can't restore it.
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  }

  const name = profile?.display_name ?? user.email?.split("@")[0] ?? "there";

  const tiles = [
    { icon: Package, label: "Orders", value: `${orders.length}`, hint: "View history", href: "/track" as const },
    { icon: Heart, label: "Wishlist", value: `${wishSlugs.length}`, hint: "Saved produce", href: "/wishlist" as const },
    { icon: MapPin, label: "Addresses", value: "Manage", hint: "Delivery locations", href: "/account/addresses" as const },
    { icon: ReceiptText, label: "Rewards", value: "0 pts", hint: "Earn on every order", href: "/" as const },
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="ambient-depth" aria-hidden />
      <Header />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 md:py-12">
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mb-8 flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Your account</p>
            <h1 className="mt-1 font-serif text-4xl md:text-5xl font-normal text-foreground tracking-[-0.02em]">
              Hi, <em className="not-italic text-primary">{name}</em>.
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
          </div>
          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </motion.header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((t, i) => (
            <motion.div
              key={t.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.05 * i }}
            >
              <Link
                to={t.href}
                className="group card-lift block rounded-3xl border border-border/60 bg-card p-5 hover:-translate-y-0.5 transition-transform"
              >
                <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <t.icon className="size-5" />
                </span>
                <p className="mt-4 font-serif text-3xl tracking-tight text-foreground">{t.value}</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{t.label}</p>
                <p className="text-xs text-muted-foreground">{t.hint}</p>
              </Link>
            </motion.div>
          ))}
        </div>

        <section className="mt-10 grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-3xl border border-border/60 bg-card p-6 md:p-8 card-lift">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-normal text-foreground tracking-tight">Recent orders</h2>
              <Link to="/track" className="text-xs font-semibold text-primary hover:underline">See all</Link>
            </div>
            {orders.length === 0 ? (
              <p className="mt-6 text-sm text-muted-foreground">
                No orders yet. Start your first basket from the market and it'll appear here with live tracking.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border/60">
                {orders.slice(0, 4).map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{o.id}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(o.createdAt).toLocaleDateString()} · {o.items.length} items · {o.status.replace(/_/g, " ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-serif text-lg text-primary tabular-nums">{formatINR(o.totals.total)}</p>
                      <Link to="/track/$id" params={{ id: o.id }} className="text-xs text-primary hover:underline">Track →</Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-3xl border border-border/60 bg-card p-6 card-lift">
            <h2 className="font-serif text-2xl font-normal text-foreground tracking-tight">Quick actions</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {[
                { icon: Inbox, label: "Notification inbox", href: "/account/inbox" as const, soon: false },
                { icon: Bell, label: "Notification preferences", href: "/account/notifications" as const, soon: false },
                { icon: ShieldCheck, label: "Security & privacy", href: null, soon: true },
                { icon: Settings, label: "Account settings", href: null, soon: true },
                { icon: Sparkles, label: "AI conversations", href: null, soon: true },
              ].map((a) => (
                <li key={a.label}>
                  {a.href ? (
                    <Link to={a.href} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                      <a.icon className="size-4" />
                      <span className="flex-1">{a.label}</span>
                      <span className="text-xs text-primary">Open →</span>
                    </Link>
                  ) : (
                    <button className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                      <a.icon className="size-4" />
                      <span className="flex-1">{a.label}</span>
                      {a.soon && <span className="text-xs text-muted-foreground/70">Soon</span>}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {isAdmin && (
          <section className="mt-8">
            <Link
              to="/admin/products"
              className="group flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-accent-warm/10 p-6 md:p-7 card-lift"
            >
              <div className="flex items-center gap-4">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
                  <LayoutDashboard className="size-5" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Admin CMS</p>
                  <h3 className="font-serif text-2xl text-foreground tracking-tight">Manage your catalogue</h3>
                  <p className="text-sm text-muted-foreground">Add products, edit categories, and track live orders in one place.</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground group-hover:translate-x-0.5 transition-transform">
                Open dashboard →
              </span>
            </Link>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}