import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { setQaEnabled } from "@/lib/qa-debug";

export const Route = createFileRoute("/qa/session")({
  ssr: false,
  beforeLoad: () => {
    if (!import.meta.env.DEV) {
      throw notFound();
    }
  },
  head: () => ({
    meta: [
      { title: "QA session injector · VeggieDoor" },
      {
        name: "description",
        content:
          "Internal QA utility to inject an authenticated VeggieDoor session into the preview for signed-in end-to-end testing.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "QA session injector · VeggieDoor" },
      {
        property: "og:description",
        content: "Inject an authenticated session into the preview for signed-in QA runs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QaSessionPage,
});

const PROD_HOSTS = ["veggiedoor.com", "www.veggiedoor.com"];

function QaSessionPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [raw, setRaw] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    setBlocked(PROD_HOSTS.includes(window.location.hostname));
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  async function signInWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setStatus(
      error ? `Sign-in failed: ${error.message}` : "Signed in. Session stored in this browser.",
    );
    setBusy(false);
  }

  async function injectRaw(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const parsed = JSON.parse(raw) as {
        access_token?: string;
        refresh_token?: string;
        currentSession?: { access_token: string; refresh_token: string };
      };
      const access_token = parsed.access_token ?? parsed.currentSession?.access_token;
      const refresh_token = parsed.refresh_token ?? parsed.currentSession?.refresh_token;
      if (!access_token || !refresh_token)
        throw new Error("JSON needs access_token and refresh_token");
      const { error } = await supabase.auth.setSession({ access_token, refresh_token });
      setStatus(error ? `Injection failed: ${error.message}` : "Session injected.");
    } catch (err) {
      setStatus(`Injection failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    setBusy(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setStatus("Signed out.");
  }

  if (blocked) {
    return (
      <main className="mx-auto max-w-xl px-6 py-24">
        <h1 className="text-2xl font-semibold">QA session injector</h1>
        <p className="mt-3 text-muted-foreground">
          This utility is disabled on the production domain. Open it on the preview URL instead.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold">QA session injector</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Internal tool. Inject an authenticated session into this preview so you can run signed-in QA
        across every account page.
      </p>

      <section className="mt-8 rounded-xl border border-border p-4">
        <h2 className="text-sm font-semibold">Current session</h2>
        <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1 break-all font-mono text-xs">
          <dt className="text-muted-foreground">state</dt>
          <dd>{session ? "authenticated" : "signed out"}</dd>
          <dt className="text-muted-foreground">user id</dt>
          <dd>{session?.user?.id ?? "—"}</dd>
          <dt className="text-muted-foreground">email</dt>
          <dd>{session?.user?.email ?? "—"}</dd>
          <dt className="text-muted-foreground">expires</dt>
          <dd>
            {session?.expires_at ? new Date(session.expires_at * 1000).toLocaleString() : "—"}
          </dd>
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={signOut}
            className="rounded-md border border-border px-3 py-2 text-sm"
          >
            Sign out
          </button>
          <button
            type="button"
            onClick={() => {
              setQaEnabled(true);
              setStatus("QA debug panel enabled on every page.");
            }}
            className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            Enable QA debug panel
          </button>
          <a href="/account" className="rounded-md border border-border px-3 py-2 text-sm">
            Go to /account
          </a>
        </div>
      </section>

      <form
        onSubmit={signInWithPassword}
        className="mt-6 space-y-3 rounded-xl border border-border p-4"
      >
        <h2 className="text-sm font-semibold">Sign in with a test account</h2>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="qa@veggiedoor.com"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="password"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
        >
          Sign in
        </button>
      </form>

      <form onSubmit={injectRaw} className="mt-6 space-y-3 rounded-xl border border-border p-4">
        <h2 className="text-sm font-semibold">Paste a session JSON</h2>
        <p className="text-xs text-muted-foreground">
          Accepts an object with <code>access_token</code> and <code>refresh_token</code> (the shape
          your automated QA runner exports).
        </p>
        <textarea
          required
          rows={6}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder='{"access_token":"...","refresh_token":"..."}'
          className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-xs"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
        >
          Inject session
        </button>
      </form>

      {status && <p className="mt-4 text-sm">{status}</p>}
    </main>
  );
}
