import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Mail, Lock, ArrowRight, Chrome, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Header } from "@/components/veggie/Header";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/hooks/use-auth";

function sanitizeRedirect(input: unknown): string {
  if (typeof input !== "string" || !input) return "/account";
  // Only accept same-origin paths — never external URLs. If it looks like a
  // full URL, keep the pathname portion; if it isn't rooted, reject it.
  try {
    const url = new URL(input, "http://x");
    const path = url.pathname + url.search + url.hash;
    return path.startsWith("/") && !path.startsWith("//") ? path : "/account";
  } catch {
    return "/account";
  }
}

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  component: AuthPage,
  head: () => ({
    meta: [{ title: "Sign in · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

function AuthPage() {
  const { redirect } = useSearch({ from: "/auth" });
  const navigate = useNavigate();
  const { user, loading: sessionLoading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<null | "email" | "google">(null);

  const destination = sanitizeRedirect(redirect);

  // If they're already signed in (e.g. arrived via header), bounce to
  // their intended destination instead of leaving them on /auth.
  useEffect(() => {
    if (!sessionLoading && user) {
      navigate({ to: destination as "/account", replace: true });
    }
  }, [sessionLoading, user, destination, navigate]);

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy("email");
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: { display_name: name || email.split("@")[0] },
          },
        });
        if (error) throw error;
        toast.success("Account created — check your inbox to confirm your email.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back");
        navigate({ to: destination as "/account", replace: true });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  async function handleGoogle() {
    if (busy) return;
    setBusy("google");
    try {
      // Store the intended destination so the public callback can resume
      // navigation after Supabase sets the session on the iframe/tab.
      try {
        window.sessionStorage.setItem("veggiedoor:post-auth", destination);
      } catch {
        /* storage disabled */
      }
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result?.error) throw result.error;
      // In the in-app flow the wrapper sets the session directly; navigate now.
      navigate({ to: destination as "/account", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="ambient-depth" aria-hidden />
      <Header />
      <main className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 py-16 lg:grid-cols-2 lg:py-24">
        <div className="hidden lg:flex flex-col justify-between rounded-[2.5rem] bg-gradient-to-br from-primary/15 via-accent-warm/10 to-background p-10 ring-1 ring-border/60">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">VeggieDoor</p>
          <div>
            <h1 className="font-serif text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
              Fresher food, <em className="not-italic text-primary">fewer taps.</em>
            </h1>
            <p className="mt-6 text-muted-foreground max-w-md leading-relaxed">
              Save addresses, track live deliveries, schedule recurring produce boxes and get
              personal AI nutrition guidance — all from one account.
            </p>
          </div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>· Same-day slots in your neighborhood</li>
            <li>· 100% Fresh Guarantee</li>
            <li>· Rewards on every basket</li>
          </ul>
        </div>
        <div className="mx-auto w-full max-w-md">
          <div className="card-lift rounded-3xl border border-border/60 bg-card p-8">
            <div className="flex gap-1 rounded-full bg-muted p-1 text-sm font-semibold">
              {(["signin", "signup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`flex-1 rounded-full py-2 transition-colors ${mode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
                >
                  {m === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={!!busy}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full border border-border py-2.5 text-sm font-semibold hover:bg-muted transition-colors disabled:opacity-60"
            >
              {busy === "google" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Chrome className="size-4" />
              )}
              Continue with Google
            </button>

            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or with email
              <span className="h-px flex-1 bg-border" />
            </div>

            <form className="space-y-4" onSubmit={handleEmail}>
              {mode === "signup" && (
                <label className="block">
                  <span className="text-xs font-semibold text-muted-foreground">Name</span>
                  <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      autoComplete="name"
                      className="w-full bg-transparent py-3 text-sm outline-none"
                    />
                  </div>
                </label>
              )}
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground">Email</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30">
                  <Mail className="size-4 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="w-full bg-transparent py-3 text-sm outline-none"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground">Password</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30">
                  <Lock className="size-4 text-muted-foreground" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    className="w-full bg-transparent py-3 text-sm outline-none"
                  />
                </div>
              </label>
              <button
                type="submit"
                disabled={!!busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:-translate-y-0.5 transition-transform disabled:opacity-60"
              >
                {busy === "email" ? <Loader2 className="size-4 animate-spin" /> : null}
                {mode === "signin" ? "Sign in" : "Create account"}
                {busy !== "email" && <ArrowRight className="size-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              By continuing you agree to VeggieDoor's{" "}
              <Link to="/" className="underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link to="/" className="underline">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
