import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Copy, Check, Share2, UserPlus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ErrorState } from "@/components/veggie/AsyncState";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/invite")({
  component: InvitePage,
  head: () => ({
    meta: [{ title: "Invite friends · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type Referral = {
  id: string;
  code: string;
  status: string;
  credit_amount: number;
  invitee_email: string | null;
  created_at: string;
};

function InvitePage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    const { data, error } = await supabase
      .from("referrals")
      .select("*")
      .eq("referrer_id", user.id)
      .order("created_at", { ascending: false });
    if (error) setLoadError(error.message);
    setRows((data ?? []) as Referral[]);
    setLoading(false);
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);

  const primaryCode = rows[0]?.code ?? `VD${(user?.id ?? "").slice(0, 6).toUpperCase()}`;
  const link =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth?ref=${primaryCode}`
      : `/auth?ref=${primaryCode}`;

  async function generate() {
    if (!user) return;
    const code = `VD${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const { error } = await supabase
      .from("referrals")
      .insert({ referrer_id: user.id, code, invitee_email: email || null } as never);
    if (error) return toast.error("Could not generate", { description: error.message });
    setEmail("");
    toast.success(`New invite code ${code}`);
    load();
  }

  async function copyLink() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success("Invite link copied");
    setTimeout(() => setCopied(false), 1500);
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "VeggieDoor",
          text: `Fresh veggies delivered. Use my code ${primaryCode}`,
          url: link,
        });
      } catch {
        /* cancelled */
      }
    } else {
      copyLink();
    }
  }

  return (
    <AccountShell
      title="Invite friends"
      description="Share farm-fresh joy. Both of you get rewards."
    >
      <GlassPanel className="mb-6 text-center">
        <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Sparkles className="size-6" />
        </div>
        <p className="font-serif text-2xl">Give ₹100, get ₹100</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Your friend gets ₹100 off their first order. You get ₹100 credit when they check out.
        </p>
        <p className="mx-auto mt-5 inline-block rounded-2xl border-2 border-dashed border-primary/40 bg-primary/[0.04] px-5 py-3 font-mono text-xl font-bold tracking-widest text-primary">
          {primaryCode}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{" "}
            {copied ? "Copied" : "Copy invite link"}
          </button>
          <button
            onClick={share}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            <Share2 className="size-4" /> Share
          </button>
        </div>
      </GlassPanel>

      <GlassPanel className="mb-6">
        <SectionHeading title="Invite by email" />
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="friend@example.com"
            className="flex-1 rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <button
            onClick={generate}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            <UserPlus className="size-4" /> Generate new code
          </button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Each code is unique. You can generate as many as you like.
        </p>
      </GlassPanel>

      <SectionHeading title="Your invites" />
      {loading ? (
        <Loader2 className="mx-auto my-6 size-5 animate-spin text-primary" />
      ) : loadError ? (
        <ErrorState
          message={loadError}
          onRetry={() => {
            setLoading(true);
            void load();
          }}
        />
      ) : rows.length === 0 ? (
        <GlassPanel className="text-sm text-muted-foreground text-center">
          No invites yet — generate your first above.
        </GlassPanel>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 p-4"
            >
              <p className="font-mono font-bold text-primary">{r.code}</p>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground truncate">
                  {r.invitee_email ?? "Anyone can use"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleDateString("en-IN")}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${r.status === "credited" ? "bg-primary/10 text-primary" : r.status === "signed_up" ? "bg-amber-500/10 text-amber-600" : "bg-muted text-muted-foreground"}`}
              >
                {r.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
