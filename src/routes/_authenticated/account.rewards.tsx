import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Gift, Sparkles, Copy, Check, TicketCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ErrorState } from "@/components/veggie/AsyncState";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { formatINR } from "@/lib/veggie-data";

export const Route = createFileRoute("/_authenticated/account/rewards")({
  component: RewardsPage,
  head: () => ({
    meta: [{ title: "Coupons & rewards · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type Ledger = { id: string; points: number; reason: string; created_at: string };
type Coupon = {
  id: string;
  code: string;
  description: string | null;
  discount_type: string | null;
  discount_value: number | null;
  expires_at: string | null;
  is_active: boolean | null;
};
type Referral = {
  id: string;
  code: string;
  status: string;
  credit_amount: number;
  invitee_email: string | null;
  created_at: string;
};
type Redemption = {
  id: string;
  discount_amount: number;
  redeemed_at: string;
  order_id: string | null;
  coupon_id: string;
  coupons: { code: string | null } | null;
};

function RewardsPage() {
  const { user } = useAuth();
  const [ledger, setLedger] = useState<Ledger[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    (async () => {
      const [
        { data: l, error: le },
        { data: c, error: ce },
        { data: r, error: re },
        { data: rd, error: rde },
      ] = await Promise.all([
        supabase
          .from("reward_ledger")
          .select("id, points, reason, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("coupons")
          .select("*")
          .eq("is_active", true)
          .order("expires_at", { ascending: true }),
        supabase
          .from("referrals")
          .select("id, code, status, credit_amount, invitee_email, created_at")
          .eq("referrer_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("coupon_redemptions")
          .select("id, discount_amount, redeemed_at, order_id, coupon_id, coupons(code)")
          .eq("user_id", user.id)
          .order("redeemed_at", { ascending: false })
          .limit(100),
      ]);
      const firstError = le ?? ce ?? re ?? rde;
      if (firstError) setLoadError(firstError.message);
      setLedger((l ?? []) as Ledger[]);
      setCoupons((c ?? []) as unknown as Coupon[]);
      setReferrals((r ?? []) as Referral[]);
      setRedemptions((rd ?? []) as unknown as Redemption[]);
      setLoading(false);
    })();
  }, [user, reloadKey]);

  const pointsBalance = useMemo(
    () => ledger.reduce((n, x) => n + Number(x.points || 0), 0),
    [ledger],
  );
  const creditedReferralAmount = useMemo(
    () =>
      referrals
        .filter((r) => r.status === "credited")
        .reduce((n, r) => n + Number(r.credit_amount || 0), 0),
    [referrals],
  );
  const pendingReferralAmount = useMemo(
    () =>
      referrals
        .filter((r) => r.status !== "credited")
        .reduce((n, r) => n + Number(r.credit_amount || 0), 0),
    [referrals],
  );
  const totalBalance = pointsBalance + creditedReferralAmount;
  const totalSaved = useMemo(
    () => redemptions.reduce((n, r) => n + Number(r.discount_amount || 0), 0),
    [redemptions],
  );
  const redeemedCodes = useMemo(
    () => new Set(redemptions.map((r) => (r.coupons?.code ?? "").toUpperCase()).filter(Boolean)),
    [redemptions],
  );

  async function copy(code: string) {
    await navigator.clipboard.writeText(code);
    setCopied(code);
    toast.success(`Copied ${code}`);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <AccountShell
      title="Coupons & rewards"
      description="Your reward balance, activity, and coupons ready to use."
    >
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <GlassPanel>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Total balance</p>
          <p className="mt-2 font-serif text-4xl">{formatINR(totalBalance)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {pointsBalance.toLocaleString("en-IN")} points + {formatINR(creditedReferralAmount)}{" "}
            referral credit
          </p>
        </GlassPanel>
        <GlassPanel>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            Referral credits
          </p>
          <p className="mt-2 font-serif text-4xl">{formatINR(creditedReferralAmount)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {referrals.filter((r) => r.status === "credited").length} credited
            {pendingReferralAmount > 0 ? ` · ${formatINR(pendingReferralAmount)} pending` : ""}
          </p>
        </GlassPanel>
        <GlassPanel>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Ways to earn</p>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            <li>• Earn 2 points per ₹100 spent</li>
            <li>• ₹100 credit for every friend who orders via your invite</li>
            <li>• Bonus points on featured products</li>
          </ul>
        </GlassPanel>
      </div>

      <GlassPanel className="mb-6">
        <SectionHeading title="Available coupons" />
        {loading ? (
          <Loader2 className="mx-auto my-6 size-5 animate-spin text-primary" />
        ) : loadError ? (
          <ErrorState
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setReloadKey((n) => n + 1);
            }}
          />
        ) : coupons.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No coupons at the moment. Check back soon.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {coupons.map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/[0.03] p-3"
              >
                <Gift className="size-5 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-bold text-foreground">{c.code}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {c.description ??
                      (c.discount_type === "percent"
                        ? `${c.discount_value}% off`
                        : c.discount_value
                          ? `${formatINR(Number(c.discount_value))} off`
                          : "Discount")}
                    {c.expires_at
                      ? ` · Expires ${new Date(c.expires_at).toLocaleDateString("en-IN")}`
                      : ""}
                    {redeemedCodes.has(c.code.toUpperCase()) ? " · Used before" : ""}
                  </p>
                </div>
                <button
                  onClick={() => copy(c.code)}
                  className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold"
                >
                  {copied === c.code ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copied === c.code ? "Copied" : "Copy"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>

      <GlassPanel className="mb-6">
        <SectionHeading
          title="Coupon redemption history"
          action={
            redemptions.length > 0 ? (
              <span className="text-xs font-semibold text-primary">
                {formatINR(totalSaved)} saved
              </span>
            ) : undefined
          }
        />
        {loading ? (
          <Loader2 className="mx-auto my-6 size-5 animate-spin text-primary" />
        ) : redemptions.length === 0 ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <TicketCheck className="size-4" /> No coupons redeemed yet. Apply one at checkout to see
            it here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="redemption-history">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Date
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Coupon code
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="py-2 text-right font-semibold">
                    Saved
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {redemptions.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 text-muted-foreground whitespace-nowrap">
                      {new Date(r.redeemed_at).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-foreground">
                      {r.coupons?.code ?? "—"}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        <Check className="size-3" /> Redeemed
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-semibold text-foreground">
                      {formatINR(Number(r.discount_amount || 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassPanel>

      <GlassPanel>
        <SectionHeading title="Recent activity" />
        {ledger.length === 0 && referrals.length === 0 ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <Sparkles className="size-4" /> Start ordering to earn your first points.
          </p>
        ) : (
          <ul className="divide-y divide-border/60 text-sm">
            {ledger.map((l) => (
              <li key={l.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-foreground capitalize">
                    {l.reason.replace(/_/g, " ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(l.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <p
                  className={`font-semibold ${l.points >= 0 ? "text-primary" : "text-destructive"}`}
                >
                  {l.points >= 0 ? "+" : ""}
                  {l.points}
                </p>
              </li>
            ))}
            {referrals.map((r) => (
              <li key={`ref-${r.id}`} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-foreground">
                    Referral · <span className="font-mono">{r.code}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString("en-IN")}
                    {r.invitee_email ? ` · ${r.invitee_email}` : ""}
                    {r.status !== "credited" ? ` · ${r.status}` : ""}
                  </p>
                </div>
                <p
                  className={`font-semibold ${r.status === "credited" ? "text-primary" : "text-muted-foreground"}`}
                >
                  {r.status === "credited" ? "+" : ""}
                  {formatINR(Number(r.credit_amount || 0))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>
    </AccountShell>
  );
}
