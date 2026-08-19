import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Mail, Lock, User, Phone, ArrowRight, Loader2, ShieldAlert, Truck } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { signupRider } from "@/lib/rider.functions";

export const Route = createFileRoute("/rider/signup")({
  component: RiderSignupPage,
  head: () => ({
    meta: [
      { title: "Partner Registration · VeggieDoor" },
      { name: "description", content: "Join our fleet. Sign up as a VeggieDoor delivery partner." },
      { name: "robots", content: "noindex, nofollow" }
    ],
  }),
});

function RiderSignupPage() {
  const [accessBlocked, setAccessBlocked] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const navigate = useNavigate();
  const registerRider = useServerFn(signupRider);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Check access only on client
    const params = new URLSearchParams(window.location.search);
    if (params.get('source') !== 'qr') {
      setAccessBlocked(true);
    }
    setIsHydrated(true);
  }, []);

  async function handleSignup(e?: React.FormEvent | React.MouseEvent) {
    if (e) e.preventDefault();
    if (busy || !isHydrated) return;
    setBusy(true);

    try {
      console.log("Calling signupRider server function with:", { email, name, phone, passLength: password.length });
      await registerRider({ data: { email, password, name, phone } });

      console.log("Signup successful, navigating...");
      toast.success("Registration successful! You can now sign in.");
      navigate({ to: "/rider/login", search: { source: 'qr' } as any });
    } catch (err) {
      console.error("Signup process error:", err);
      // Clean up Zod error if it's a JSON string
      let msg = err instanceof Error ? err.message : "Signup failed";
      try {
        const parsed = JSON.parse(msg);
        if (Array.isArray(parsed)) msg = parsed.map(e => e.message).join(", ");
      } catch (e) {}
      toast.error(msg);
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
      <main className="flex-1 flex items-center justify-center p-4">
      {!isHydrated ? (
        <div className="w-full max-w-md text-center space-y-6">
          <div className="animate-pulse flex flex-col items-center space-y-4">
            <div className="size-16 bg-muted rounded-3xl" />
            <div className="h-8 w-48 bg-muted rounded-lg" />
          </div>
        </div>
      ) : accessBlocked ? (
        <div className="w-full max-w-md text-center space-y-6">
          <div className="inline-flex items-center justify-center size-20 rounded-full bg-red-100 text-red-600 mb-6">
            <ShieldAlert className="size-10" />
          </div>
          <h1 className="font-serif text-3xl">Access Restricted</h1>
          <p className="text-muted-foreground">
            Partner registration is only available via authorized physical QR codes at delivery hubs.
          </p>
          <Link to="/" className="text-primary hover:underline block text-sm font-bold">
            Return to Homepage
          </Link>
        </div>
      ) : (
        <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <div className="inline-flex items-center justify-center size-16 rounded-3xl bg-primary/10 text-primary mb-6 ring-1 ring-primary/20">
              <Truck className="size-8" />
            </div>
            <h1 className="font-serif text-4xl font-normal">Join the Fleet</h1>
            <p className="mt-2 text-muted-foreground">Start your journey as a VeggieDoor partner</p>
          </div>

          <div className="rounded-3xl border border-border/60 bg-card p-8 shadow-lg">
            <form onSubmit={(e) => { e.preventDefault(); handleSignup(e); }} className="space-y-4" action="javascript:void(0)">
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground ml-1">Full Name</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30 transition-shadow">
                  <User className="size-4 text-muted-foreground" />
                  <input
                    id="rider-name"
                    name="name"
                    type="text"
                    required
                    value={name || ""}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name"
                    className="w-full bg-transparent py-3 text-sm outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground ml-1">Email</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30 transition-shadow">
                  <Mail className="size-4 text-muted-foreground" />
                  <input
                    id="rider-email"
                    name="email"
                    type="email"
                    required
                    value={email || ""}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="partner@veggiedoor.com"
                    className="w-full bg-transparent py-3 text-sm outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground ml-1">Phone Number</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30 transition-shadow">
                  <Phone className="size-4 text-muted-foreground" />
                  <input
                    id="rider-phone"
                    name="phone"
                    type="tel"
                    required
                    value={phone || ""}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 00000 00000"
                    className="w-full bg-transparent py-3 text-sm outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground ml-1">Password</span>
                <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30 transition-shadow">
                  <Lock className="size-4 text-muted-foreground" />
                  <input
                    id="rider-password"
                    name="password"
                    type="password"
                    required
                    value={password || ""}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-transparent py-3 text-sm outline-none"
                  />
                </div>
              </label>

              <button
                type="button"
                disabled={busy || !isHydrated}
                onClick={() => handleSignup()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-60"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                Register as Partner
                {!busy && <ArrowRight className="size-4" />}
              </button>
            </form>
          </div>

          <div className="text-center space-y-4">
            <p className="text-xs text-muted-foreground">
              Already a partner? <Link to="/rider/login" search={{ source: 'qr' } as any} className="text-primary font-bold hover:underline">Sign in</Link>
            </p>
            <Link to="/" className="text-xs text-muted-foreground hover:underline block">
              Back to storefront
            </Link>
          </div>
        </div>
      )}
      </main>
    </div>
  );
}
  );
}