import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Mail, Lock, ArrowRight, Loader2, ShieldAlert, Truck } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { fetchUserRoles } from "@/lib/admin-permissions";

export const Route = createFileRoute("/rider/login")({
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : "/rider/dashboard",
  }),
  component: RiderLoginPage,
  head: () => ({
    meta: [
      { title: "Rider Sign in · VeggieDoor" },
      { name: "description", content: "Dedicated sign in for VeggieDoor delivery partners." },
      { name: "robots", content: "noindex, nofollow" }
    ],
  }),
});

function RiderLoginPage() {
  const { redirect } = useSearch({ from: "/rider/login" });
  const [accessBlocked, setAccessBlocked] = useState(false);

  useEffect(() => {
    // Check if user came from a direct link rather than a QR code
    // We'll use a specific query param 'source=qr' to identify QR code traffic
    const params = new URLSearchParams(window.location.search);
    if (params.get('source') !== 'qr') {
      setAccessBlocked(true);
    }
  }, []);
  const navigate = useNavigate();
  const { user, loading: sessionLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sessionLoading && user) {
      // Check if user is actually a rider before redirecting to dashboard
      void (async () => {
        const roles = await fetchUserRoles(user.id);
        if (roles.includes("rider") || roles.includes("admin") || roles.includes("super_admin")) {
          // Check onboarding status
          const { data: onboarding } = await supabase
            .from("rider_availability")
            .select("onboarding_completed")
            .eq("user_id", user.id)
            .maybeSingle();

          if (!onboarding || !onboarding.onboarding_completed) {
            navigate({ to: "/rider/onboarding" as any, replace: true });

          } else {
            navigate({ to: redirect as any, replace: true });
          }
        } else {
          toast.error("Access denied: This account is not registered as a rider.");
          await supabase.auth.signOut();
        }
      })();

    }
  }, [sessionLoading, user, redirect, navigate]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      
      const roles = await fetchUserRoles(data.user.id);
      if (!roles.includes("rider") && !roles.includes("admin") && !roles.includes("super_admin")) {
        toast.error("Access denied: This account is not registered as a rider.");
        await supabase.auth.signOut();
        return;
      }

      // Check onboarding status
      const { data: onboarding } = await supabase
        .from("rider_availability")
        .select("onboarding_completed")
        .eq("user_id", data.user.id)
        .maybeSingle();

      toast.success("Welcome, partner!");
      if (!onboarding || !onboarding.onboarding_completed) {
        navigate({ to: "/rider/onboarding" as any, replace: true });

      } else {
        navigate({ to: redirect as any, replace: true });
      }

    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="h-16 flex items-center px-4 border-b border-border/60">
        <div className="flex items-center gap-2">
          <Truck className="size-6 text-primary" />
          <span className="font-bold text-sm tracking-tight">Rider Portal</span>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-24">
        {accessBlocked ? (
          <div className="w-full max-w-md text-center space-y-6">
            <div className="inline-flex items-center justify-center size-20 rounded-full bg-red-100 text-red-600 mb-6">
              <ShieldAlert className="size-10" />
            </div>
            <h1 className="font-serif text-3xl">Access Restricted</h1>
            <p className="text-muted-foreground">
              The rider portal is only accessible via authorized physical QR codes at delivery hubs.
            </p>
            <Link to="/" className="text-primary hover:underline block text-sm font-bold">
              Return to Homepage
            </Link>
          </div>
        ) : (
          <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <div className="inline-flex items-center justify-center size-16 rounded-3xl bg-primary/10 text-primary mb-6 ring-1 ring-primary/20">
              <Lock className="size-8" />
            </div>
            <h1 className="font-serif text-4xl font-normal">Rider Portal</h1>
            <p className="mt-2 text-muted-foreground">Sign in to start your shift</p>
          </div>

          <div className="card-lift rounded-3xl border border-border/60 bg-card p-8 shadow-[var(--shadow-soft)]">
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground ml-1">Work Email</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30 transition-shadow">
                  <Mail className="size-4 text-muted-foreground" />
                  <input
                    id="rider-login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="partner@veggiedoor.com"
                    autoComplete="email"
                    className="w-full bg-transparent py-3 text-sm outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground ml-1">Password</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30 transition-shadow">
                  <Lock className="size-4 text-muted-foreground" />
                  <input
                    id="rider-login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full bg-transparent py-3 text-sm outline-none"
                  />
                </div>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-60"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                Sign in to Dashboard
                {!busy && <ArrowRight className="size-4" />}
              </button>
            </form>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Problems signing in? Contact Fleet Support.
            <br />
            New partner? <Link to="/rider/signup" search={{ source: 'qr' } as any} className="text-primary font-bold hover:underline">Register here</Link>
          </p>
          </div>
        )}
      </main>
      
    </div>
  );
}
