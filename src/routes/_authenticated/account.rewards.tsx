import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Gift, Sparkles, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { formatINR } from "@/lib/veggie-data";

export const Route = createFileRoute("/_authenticated/account/rewards")({
  component: RewardsPage,
  head: () => ({ meta: [{ title: "Coupons & rewards · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

type Ledger = { id: string; points: number; reason: string; created_at: string };
type Coupon = { id: string; code: string; description: string | null; discount_type: string | null; discount_value: number | null; expires_at: string | null; is_active: boolean | null };

function RewardsPage() {
  const { user } = useAuth();
  const [ledger, setLedger] = useState<Ledger[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: l }, { data: c }] = await Promise.all([
        supabase.from("reward_ledger").select("id, points, reason, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
        supabase.from("coupons").select("*").eq("is_active", true).order("expires_at", { ascending: true }),
      ]);
      setLedger((l ?? []) as Ledger[]);
      setCoupons((c ?? []) as unknown as Coupon[]);
      setLoading(false);
    })();
  }, [user]);

  const balance = useMemo(() => ledger.reduce((n, x) => n + Number(x.points || 0), 0), [ledger]);

  async function copy(code: string) {
    await navigator.clipboard.writeText(code);
    setCopied(code);
    toast.success(`Copied ${code}`);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <AccountShell title="Coupons & rewards" description="Your reward balance, activity, and coupons ready to use.">
      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <GlassPanel>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Reward balance</p>
          <p className="mt-2 font-serif text-4xl">{balance.toLocaleString("en-IN")} <span className="text-base text-muted-foreground">points</span></p>
          <p className="mt-1 text-xs text-muted-foreground">≈ {formatINR(balance)} in savings at checkout (1 point = ₹1)</p>
        </GlassPanel>
        <GlassPanel>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Ways to earn</p>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            <li>• Earn 2 points per ₹100 spent</li>
            <li>• 500 points for every friend who signs up via your invite</li>
            <li>• Bonus points on featured products</li>
          </ul>
        </GlassPanel>
      </div>

      <GlassPanel className="mb-6">
        <SectionHeading title="Available coupons" />
        {loading ? (
          <Loader2 className="mx-auto my-6 size-5 animate-spin text-primary" />
        ) : coupons.length === 0 ? (
          <p className="text-sm text-muted-foreground">No coupons at the moment. Check back soon.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {coupons.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/[0.03] p-3">
                <Gift className="size-5 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-bold text-foreground">{c.code}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {c.description ?? (c.discount_type === "percent" ? `${c.discount_value}% off` : c.discount_value ? `${formatINR(Number(c.discount_value))} off` : "Discount")}
                    {c.expires_at ? ` · Expires ${new Date(c.expires_at).toLocaleDateString("en-IN")}` : ""}
                  </p>
                </div>
                <button onClick={() => copy(c.code)} className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold">
                  {copied === c.code ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied === c.code ? "Copied" : "Copy"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>

      <GlassPanel>
        <SectionHeading title="Recent activity" />
        {ledger.length === 0 ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2"><Sparkles className="size-4" /> Start ordering to earn your first points.</p>
        ) : (
          <ul className="divide-y divide-border/60 text-sm">
            {ledger.map((l) => (
              <li key={l.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-foreground capitalize">{l.reason.replace(/_/g, " ")}</p>
                  <p className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString("en-IN")}</p>
                </div>
                <p className={`font-semibold ${l.points >= 0 ? "text-primary" : "text-destructive"}`}>{l.points >= 0 ? "+" : ""}{l.points}</p>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>
    </AccountShell>
  );
}