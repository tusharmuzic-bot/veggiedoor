import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail, Lock, ArrowRight, Chrome, Apple } from "lucide-react";
import { useState } from "react";
import { Header } from "@/components/veggie/Header";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({ meta: [{ title: "Sign in · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 py-16 lg:grid-cols-2 lg:py-24">
        <div className="hidden lg:flex flex-col justify-between rounded-[2.5rem] bg-gradient-to-br from-primary/15 via-accent-warm/10 to-background p-10 ring-1 ring-border/60">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">VeggieDoor</p>
          <div>
            <h1 className="font-serif text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
              Fresher food, <em className="not-italic text-primary">fewer taps.</em>
            </h1>
            <p className="mt-6 text-muted-foreground max-w-md leading-relaxed">
              Save addresses, track live deliveries, schedule recurring produce boxes and get personal AI nutrition guidance — all from one account.
            </p>
          </div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>· Same-day slots in your neighborhood</li>
            <li>· 100% Fresh Guarantee</li>
            <li>· Rewards on every basket</li>
          </ul>
        </div>
        <div className="mx-auto w-full max-w-md">
          <div className="rounded-3xl border border-border/60 bg-card p-8 shadow-[var(--shadow-card)]">
            <div className="flex gap-1 rounded-full bg-muted p-1 text-sm font-semibold">
              {(["signin", "signup"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`flex-1 rounded-full py-2 transition-colors ${mode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
                >
                  {m === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2">
              <button className="inline-flex items-center justify-center gap-2 rounded-full border border-border py-2.5 text-sm font-semibold hover:bg-muted transition-colors">
                <Chrome className="size-4" /> Google
              </button>
              <button className="inline-flex items-center justify-center gap-2 rounded-full border border-border py-2.5 text-sm font-semibold hover:bg-muted transition-colors">
                <Apple className="size-4" /> Apple
              </button>
            </div>

            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or with email
              <span className="h-px flex-1 bg-border" />
            </div>

            <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground">Email</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30">
                  <Mail className="size-4 text-muted-foreground" />
                  <input type="email" required placeholder="you@example.com" className="w-full bg-transparent py-3 text-sm outline-none" />
                </div>
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground">Password</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30">
                  <Lock className="size-4 text-muted-foreground" />
                  <input type="password" required minLength={8} placeholder="At least 8 characters" className="w-full bg-transparent py-3 text-sm outline-none" />
                </div>
              </label>
              <button type="submit" className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:-translate-y-0.5 transition-transform">
                {mode === "signin" ? "Sign in" : "Create account"} <ArrowRight className="size-4" />
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              By continuing you agree to VeggieDoor's <Link to="/" className="underline">Terms</Link> and <Link to="/" className="underline">Privacy Policy</Link>.
            </p>
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Real authentication activates in Phase 3 (email OTP, Google, sessions).
          </p>
        </div>
      </main>
    </div>
  );
}