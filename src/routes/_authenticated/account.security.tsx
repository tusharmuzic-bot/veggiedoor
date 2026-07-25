import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Lock, Mail, LogOut, Download, Trash2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/security")({
  component: SecurityPage,
  head: () => ({ meta: [{ title: "Security & privacy · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

function SecurityPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [events, setEvents] = useState<Array<{ id: string; kind: string; created_at: string; user_agent: string | null }>>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.from("security_events").select("id, kind, created_at, user_agent").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
      setEvents((data ?? []) as typeof events);
    })();
  }, [user]);

  async function logSec(kind: string, meta: Record<string, unknown> = {}) {
    if (!user) return;
    await supabase.from("security_events").insert({ user_id: user.id, kind, user_agent: navigator.userAgent, metadata: meta } as never);
  }

  async function changePassword() {
    if (pw.length < 8) return toast.error("Password must be at least 8 characters");
    if (pw !== pw2) return toast.error("Passwords don't match");
    setBusy("pw");
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(null);
    if (error) return toast.error("Could not update password", { description: error.message });
    setPw(""); setPw2("");
    await logSec("password_changed");
    toast.success("Password updated");
  }

  async function changeEmail() {
    if (!newEmail || !/@/.test(newEmail)) return toast.error("Enter a valid email");
    setBusy("email");
    const { error } = await supabase.auth.updateUser({ email: newEmail });
    setBusy(null);
    if (error) return toast.error("Could not update email", { description: error.message });
    await logSec("email_change_requested", { new_email: newEmail });
    toast.success("Check your inbox to confirm the new email");
    setNewEmail("");
  }

  async function signOutEverywhere() {
    if (!confirm("Sign out on all devices?")) return;
    setBusy("logout");
    await logSec("global_signout");
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut({ scope: "global" });
    setBusy(null);
    toast.success("Signed out on all devices");
    navigate({ to: "/", replace: true });
  }

  async function exportData() {
    if (!user) return;
    setBusy("export");
    try {
      await supabase.from("data_export_requests").insert({ user_id: user.id, status: "requested" } as never);
      const [profile, orders, addresses, rewards, prefs] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("orders").select("*").eq("user_id", user.id),
        supabase.from("addresses").select("*").eq("user_id", user.id),
        supabase.from("reward_ledger").select("*").eq("user_id", user.id),
        supabase.from("user_preferences").select("*").eq("user_id", user.id).maybeSingle(),
      ]);
      const bundle = { exported_at: new Date().toISOString(), user: { id: user.id, email: user.email }, profile: profile.data, orders: orders.data, addresses: addresses.data, rewards: rewards.data, preferences: prefs.data };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `veggiedoor-export-${Date.now()}.json`; a.click();
      URL.revokeObjectURL(url);
      await logSec("data_exported");
      toast.success("Your data has been downloaded");
    } catch (e) { toast.error("Export failed", { description: (e as Error).message }); }
    finally { setBusy(null); }
  }

  async function requestDeletion() {
    if (!user) return;
    const reason = prompt("This will schedule account deletion in 30 days. You can cancel by contacting support.\n\nReason (optional):");
    if (reason === null) return;
    setBusy("delete");
    const { error } = await supabase.from("account_deletion_requests").insert({ user_id: user.id, reason, status: "requested" } as never);
    setBusy(null);
    if (error) return toast.error("Could not submit", { description: error.message });
    await logSec("deletion_requested");
    toast.success("Deletion request submitted");
  }

  const inp = "w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <AccountShell title="Security & privacy" description="Protect your account and control your data.">
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassPanel>
          <SectionHeading title="Change password" />
          <div className="space-y-2">
            <input type="password" placeholder="New password (min 8)" value={pw} onChange={(e) => setPw(e.target.value)} className={inp} />
            <input type="password" placeholder="Confirm new password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={inp} />
            <button onClick={changePassword} disabled={busy === "pw"} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {busy === "pw" ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />} Update password
            </button>
          </div>
        </GlassPanel>

        <GlassPanel>
          <SectionHeading title="Change email" />
          <p className="mb-2 text-xs text-muted-foreground">Currently: <span className="font-semibold text-foreground">{user?.email}</span></p>
          <div className="space-y-2">
            <input type="email" placeholder="new@example.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={inp} />
            <button onClick={changeEmail} disabled={busy === "email"} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {busy === "email" ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />} Send confirmation
            </button>
          </div>
        </GlassPanel>

        <GlassPanel>
          <SectionHeading title="Active sessions" />
          <p className="text-sm text-muted-foreground mb-3">Sign out of every device, including this one.</p>
          <button onClick={signOutEverywhere} disabled={busy === "logout"} className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60">
            <LogOut className="size-4" /> Sign out everywhere
          </button>
        </GlassPanel>

        <GlassPanel>
          <SectionHeading title="Your data" />
          <p className="text-sm text-muted-foreground mb-3">Download a JSON copy of everything we store about you.</p>
          <button onClick={exportData} disabled={busy === "export"} className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60">
            {busy === "export" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Export my data
          </button>
        </GlassPanel>

        <GlassPanel className="lg:col-span-2 border-destructive/30">
          <SectionHeading title="Delete account" />
          <div className="flex items-start gap-3">
            <ShieldAlert className="size-5 text-destructive shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-foreground">Requests are queued for 30 days so you can change your mind. All personal data will be removed after that.</p>
              <button onClick={requestDeletion} disabled={busy === "delete"} className="mt-3 inline-flex items-center gap-2 rounded-full bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-60">
                <Trash2 className="size-4" /> Request deletion
              </button>
            </div>
          </div>
        </GlassPanel>

        <GlassPanel className="lg:col-span-2">
          <SectionHeading title="Recent security activity" />
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No events logged yet.</p>
          ) : (
            <ul className="divide-y divide-border/60 text-sm">
              {events.map((e) => (
                <li key={e.id} className="py-2.5">
                  <p className="font-medium text-foreground capitalize">{e.kind.replace(/_/g, " ")}</p>
                  <p className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("en-IN")} · {e.user_agent?.slice(0, 60) ?? "unknown device"}</p>
                </li>
              ))}
            </ul>
          )}
        </GlassPanel>
      </div>
    </AccountShell>
  );
}