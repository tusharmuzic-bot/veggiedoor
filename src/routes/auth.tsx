import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Mail, Lock, ArrowRight, Chrome, Loader2, ShieldAlert, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "@/components/veggie/Header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { checkLoginGuard, recordLoginAttempt, recordSignupEvent, resendVerificationLink } from "@/lib/login-guard.functions";


type GuardState = {
  allowed: boolean;
  retryAfter: number;
  remaining: number;
  requiresChallenge: boolean;
  challenge?: { a: number; b: number; signature: string };
  reason?: string;
};


function makeFallbackChallenge() {
  const a = 2 + Math.floor(Math.random() * 8);
  const b = 2 + Math.floor(Math.random() * 8);
  return { a, b, answer: a + b, signature: "" };
}


function formatWait(seconds: number): string {
  if (seconds <= 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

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

const OAUTH_RETURN_PATH = "veggiedoor:oauth-return-path";

function AuthPage() {
  const { redirect } = useSearch({ from: "/auth" });
  const navigate = useNavigate();
  const { user, loading: sessionLoading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<null | "email" | "google">(null);
  const [authFeedback, setAuthFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [guard, setGuard] = useState<GuardState | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [challenge, setChallenge] = useState(() => makeFallbackChallenge());
  const [challengeInput, setChallengeInput] = useState("");
  const lastCheckedEmail = useRef("");

  const locked = cooldown > 0;
  const needsChallenge = mode === "signin" && !!guard?.requiresChallenge;

  // Count the cooldown down locally so the user sees a live timer.
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const applyGuard = useCallback((g: GuardState) => {
    setGuard(g);
    setCooldown(g.allowed ? 0 : Math.max(0, Math.ceil(g.retryAfter)));
    if (g.requiresChallenge && g.challenge) {
      setChallenge({ ...g.challenge, answer: g.challenge.a + g.challenge.b });
      setChallengeInput("");
    }

  }, []);

  // Ask the server about this address when the email field loses focus, so a
  // locked-out account shows its state before the password is even typed.
  const refreshGuard = useCallback(async () => {
    const normalized = email.trim().toLowerCase();
    if (mode !== "signin" || !normalized || normalized === lastCheckedEmail.current) return;
    lastCheckedEmail.current = normalized;
    try {
      applyGuard((await checkLoginGuard({ data: { email: normalized } })) as GuardState);
    } catch {
      /* guard is advisory on the client; the server re-checks on submit */
    }
  }, [email, mode, applyGuard]);

  const destination = sanitizeRedirect(redirect);

  // If they're already signed in (e.g. arrived via header), bounce to
  // their intended destination instead of leaving them on /auth.
  useEffect(() => {
    if (!sessionLoading && user) {
      let target = destination;
      try {
        const saved = window.sessionStorage.getItem(OAUTH_RETURN_PATH);
        window.sessionStorage.removeItem(OAUTH_RETURN_PATH);
        if (saved && target === "/account") target = sanitizeRedirect(saved);
      } catch {
        // Sign-in still works when the browser disables session storage.
      }
      navigate({ to: target as "/account", replace: true });
    }
  }, [sessionLoading, user, destination, navigate]);

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (mode === "signin") {
      if (locked) {
        return;
      }
      if (needsChallenge && (!challengeInput || Number(challengeInput) !== challenge.answer)) {
        setChallengeInput("");
        return;
      }

    }
    setBusy("email");
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/auth",
            data: { display_name: name || email.split("@")[0] },
          },
        });

        if (error) {
          console.warn("Signup attempt failed", error.message);
          void recordSignupEvent({
            data: { email, event: "signup_attempt", success: false, metadata: { error: error.message } },
          }).catch(() => undefined);
          setAuthFeedback({
            kind: "error",
            text: "We couldn't complete sign-up. Check your email and password, then try again. If you already registered, choose Sign in.",
          });
          return;
        }

        // Authentication must not wait for optional audit logging to finish.
        void recordSignupEvent({ data: { email, event: "signup_attempt", success: true } }).catch(() => undefined);
        void recordSignupEvent({ data: { email, event: "email_verification_sent", success: true } }).catch(() => undefined);
        setAuthFeedback({
          kind: "success",
          text: "If this email can be registered, a confirmation link will arrive shortly. Check your inbox and spam folder.",
        });
        setEmail("");
        setPassword("");
        setName("");
        setChallengeInput("");
      } else {
        setAuthFeedback(null);
        // Server-side gate: rate limit + lockout, evaluated per email and IP.
        const pre = (await checkLoginGuard({ data: { email } }).catch(() => null)) as
          | GuardState
          | null;
        if (pre) {
          applyGuard(pre);
          if (!pre.allowed) {
            return;
          }
        }

        const { error } = await supabase.auth.signInWithPassword({ email, password });
        const after = (await recordLoginAttempt({
          data: {
            email,
            success: !error,
            reason: error?.message,
            challenge: needsChallenge
              ? { signature: challenge.signature, answer: Number(challengeInput) }
              : undefined,
          },
        }).catch(() => null)) as GuardState | null;

        if (after) applyGuard(after);
        if (error) {
          if (after && !after.allowed) {
            return;
          }
          throw error;
        }
        navigate({ to: destination as "/account", replace: true });
      }
    } catch {
      setAuthFeedback({
        kind: "error",
        text: mode === "signup"
          ? "We could not complete account creation. Check your connection and try again."
          : "We could not sign you in. Check your details and try again.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleGoogle() {
    if (busy) return;
    setAuthFeedback(null);
    setBusy("google");
    try {
      const callback = new URL("/auth", window.location.origin);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback.href, skipBrowserRedirect: true },
      });
      if (error || !data.url) throw error ?? new Error("Missing Google sign-in URL");
      try {
        window.sessionStorage.setItem(OAUTH_RETURN_PATH, destination);
      } catch {
        // Use the normal account page on return if storage is unavailable.
      }
      window.location.assign(data.url);
    } catch {
      setAuthFeedback({
        kind: "error",
        text: "Google sign-in could not start. Try again or use your email and password.",
      });
      setBusy(null);
    }
  }

  async function handleResendVerification() {
    if (!email || busy || cooldown > 0) return;
    setBusy("email");
    try {
      const result = await resendVerificationLink({ data: { email } });
      if (result.success) {
        // Set a local cooldown for the button UI
        setCooldown(60); 
      }
    } catch (err) {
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
                    onBlur={refreshGuard}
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

              {mode === "signin" && (locked || needsChallenge) && (
                <div
                  role="alert"
                  className="rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-foreground"
                >
                  <p className="flex items-center gap-2 font-semibold">
                    <ShieldAlert className="size-4 text-destructive" />
                    {locked
                      ? guard?.reason === "locked"
                        ? "Account temporarily locked"
                        : "Too many sign-in attempts"
                      : "Extra verification required"}
                  </p>
                  {locked ? (
                    <p className="mt-1 text-muted-foreground">
                      For your security, sign-in is paused for {formatWait(cooldown)}.
                    </p>
                  ) : (
                    <>
                      <p className="mt-1 text-muted-foreground">
                        {guard?.remaining ?? 0} attempt{(guard?.remaining ?? 0) === 1 ? "" : "s"}{" "}
                        left. Solve this to continue.
                      </p>
                      <label className="mt-2 flex items-center gap-2">
                        <span className="font-semibold">
                          {challenge.a} + {challenge.b} =
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={challengeInput}
                          onChange={(e) => setChallengeInput(e.target.value)}
                          aria-label="Verification answer"
                          className="w-20 rounded-xl border border-border bg-background px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </label>
                    </>
                  )}
                </div>
              )}
              <button
                type="submit"
                disabled={!!busy || (mode === "signin" && locked)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:-translate-y-0.5 transition-transform disabled:opacity-60"
              >
                {busy === "email" ? <Loader2 className="size-4 animate-spin" /> : null}
                {mode === "signin"
                  ? locked
                    ? `Locked · ${formatWait(cooldown)}`
                    : "Sign in"
                  : "Create account"}
                {busy !== "email" && <ArrowRight className="size-4" />}
              </button>
            </form>

            {authFeedback && (
              <div
                role={authFeedback.kind === "error" ? "alert" : "status"}
                aria-live="polite"
                className={authFeedback.kind === "error"
                  ? "mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-foreground"
                  : "mt-4 rounded-2xl border border-primary/30 bg-primary/5 p-3 text-sm text-foreground"}
              >
                {authFeedback.text}
              </div>
            )}

            {mode === "signup" && (

            
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={!email || !!busy}
                  className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`size-3 ${busy === "email" ? "animate-spin" : ""}`} />
                  Resend verification email
                </button>
              </div>
            )}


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
