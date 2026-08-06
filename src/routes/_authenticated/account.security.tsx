import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Lock, Mail, LogOut, Download, Trash2, ShieldAlert, FileDown, ShieldCheck, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { useSiteContent } from "@/lib/use-site-bundle";
import { motion } from "framer-motion";

export const Route = createFileRoute("/_authenticated/account/security")({
  component: SecurityPage,
  head: () => ({
    meta: [{ title: "Security & privacy · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type SecEvent = {
  id: string;
  kind: string;
  created_at: string;
  user_agent: string | null;
  metadata?: Record<string, unknown> | null;
};

function SecurityPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [events, setEvents] = useState<SecEvent[]>([]);
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [exportFmt, setExportFmt] = useState<"json" | "csv">("csv");

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("security_events")
        .select("id, kind, created_at, user_agent, metadata")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(500);
      setEvents((data ?? []) as typeof events);
    })();
  }, [user]);

  async function logSec(kind: string, meta: Record<string, unknown> = {}) {
    if (!user) return;
    await supabase
      .from("security_events")
      .insert({ user_id: user.id, kind, user_agent: navigator.userAgent, metadata: meta } as never);
  }

  async function changePassword() {
    if (pw.length < 8) return toast.error("Password must be at least 8 characters");
    if (pw !== pw2) return toast.error("Passwords don't match");
    setBusy("pw");
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(null);
    if (error) return toast.error("Could not update password", { description: error.message });
    setPw("");
    setPw2("");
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
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut({ scope: "global" });
    setBusy(null);
    toast.success("Signed out on all devices");
    navigate({ to: "/", replace: true });
  }

  async function exportData() {
    if (!user) return;
    setBusy("export");
    try {
      // status must match data_export_requests_status_check: pending|ready|failed
      const { error: reqErr } = await supabase
        .from("data_export_requests")
        .insert({ user_id: user.id, status: "pending" } as never);
      if (reqErr) throw reqErr;
      const [profile, orders, addresses, rewards, prefs] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("orders").select("*").eq("user_id", user.id),
        supabase.from("addresses").select("*").eq("user_id", user.id),
        supabase.from("reward_ledger").select("*").eq("user_id", user.id),
        supabase.from("user_preferences").select("*").eq("user_id", user.id).maybeSingle(),
      ]);
      const bundle = {
        exported_at: new Date().toISOString(),
        user: { id: user.id, email: user.email },
        profile: profile.data,
        orders: orders.data,
        addresses: addresses.data,
        rewards: rewards.data,
        preferences: prefs.data,
      };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `veggiedoor-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      await logSec("data_exported");
      toast.success("Your data has been downloaded");
    } catch (e) {
      toast.error("Export failed", { description: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function requestDeletion() {
    if (!user) return;
    const reason = prompt(
      "This will schedule account deletion in 30 days. You can cancel by contacting support.\n\nReason (optional):",
    );
    if (reason === null) return;
    setBusy("delete");
    // status must match account_deletion_requests_status_check: pending|cancelled|completed
    const { error } = await supabase
      .from("account_deletion_requests")
      .insert({ user_id: user.id, reason, status: "pending" } as never);
    setBusy(null);
    if (error) return toast.error("Could not submit", { description: error.message });
    await logSec("deletion_requested");
    toast.success("Deletion request submitted");
  }

  const kinds = useMemo(
    () => ["all", ...Array.from(new Set(events.map((e) => e.kind))).sort()],
    [events],
  );
  // Timezone-safe local-midnight parser so an ISO "YYYY-MM-DD" from a
  // <input type="date"> maps to the user's calendar day, not UTC midnight.
  // Without this, users east of UTC see rows from the "day before" leak in
  // (and rows near midnight leak out) whenever they filter by a date range.
  function localDayStart(d: string): number {
    const [y, m, day] = d.split("-").map(Number);
    if (!y || !m || !day) return NaN;
    return new Date(y, m - 1, day, 0, 0, 0, 0).getTime();
  }
  function localDayEndExclusive(d: string): number {
    const [y, m, day] = d.split("-").map(Number);
    if (!y || !m || !day) return NaN;
    // First instant of the following calendar day, in local time.
    return new Date(y, m - 1, day + 1, 0, 0, 0, 0).getTime();
  }
  const filteredEvents = useMemo(() => {
    const fromTs = fromDate ? localDayStart(fromDate) : -Infinity;
    const toTs = toDate ? localDayEndExclusive(toDate) : Infinity;
    return events.filter((e) => {
      if (kindFilter !== "all" && e.kind !== kindFilter) return false;
      const t = new Date(e.created_at).getTime();
      return t >= fromTs && t < toTs;
    });
  }, [events, kindFilter, fromDate, toDate]);

  function exportAudit() {
    if (filteredEvents.length === 0) {
      toast.error("No events match the current filter");
      return;
    }
    let blob: Blob;
    let ext: string;
    if (exportFmt === "json") {
      blob = new Blob([JSON.stringify(filteredEvents, null, 2)], { type: "application/json" });
      ext = "json";
    } else {
      const header = ["id", "kind", "created_at", "user_agent", "metadata"];
      const esc = (v: unknown) => {
        const s = v == null ? "" : typeof v === "string" ? v : JSON.stringify(v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const rows = [header.join(",")];
      for (const e of filteredEvents)
        rows.push(
          [e.id, e.kind, e.created_at, e.user_agent ?? "", e.metadata ?? ""].map(esc).join(","),
        );
      blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8" });
      ext = "csv";
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `veggiedoor-security-audit-${new Date().toISOString().slice(0, 10)}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    void logSec("audit_exported", {
      count: filteredEvents.length,
      format: exportFmt,
      kind: kindFilter,
      from: fromDate || null,
      to: toDate || null,
    });
    toast.success(
      `Exported ${filteredEvents.length} event${filteredEvents.length === 1 ? "" : "s"}`,
    );
  }

  const inp =
    "w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

  const { language = "en" } = useAuth().user?.user_metadata || {};

  const securityDocsRaw = useSiteContent("security_docs_session", {
    en: {
      title: "Performance & Responsive Layouts",
      what_is_it: "Synchronize notification read states instantly. When a user reloads, the notification bar must accurately reflect unread alerts, ensuring already read messages are marked appropriately across sessions. Implement an automated test suite that opens every modal/drawer and verifies all text inputs keep focus while typing without being restored to close buttons. Implement the automatic emailing of the invoice PDF to the customer after every successful order, including the email body with order summary and buttons. Create an admin UI to edit the invoice email body template with order summary, buttons, and branding content. Add a live preview that renders the invoice email template using a sample order so I can verify layout, buttons, and branding. Implement a live preview of the generated PDF invoice attachment for the selected sample order so I can verify typography, spacing, and branding before saving. Add bilingual support by letting me edit separate English and Hindi invoice email templates and choose the customer language automatically. Add template variable validation and safe fallbacks in the Admin UI so missing order fields don’t break the email layout. Add an audit log in the Admin CMS that records who updated the invoice email template and when, with the previous version available for review. Implement automatic selection of the invoice email language based on the customer’s saved preference so the correct template is used when sending emails after orders. Add a “Restore Previous Version” action in the Admin audit log so I can revert invoice email template changes to an earlier saved version. Recreate the PDF invoice with premium styling, layout, and branding identical to the official reference design, ensuring it includes QR codes, dynamic customer details, product images, and automated tax calculations. Add an Invoices section to the Customer Dashboard where customers can view and download invoices for past successful orders.   Implement secure invoice download links so customers can only download invoices for orders they own.   Enforce invoice access using Supabase Row Level Security so unauthorized customers cannot retrieve invoice files. Add an admin action to resend invoice emails to customers for a selected order, using the stored invoice PDF and the latest customer email.   Record an audit trail of invoice downloads and resends (user id, order id, timestamp, action) so I can review access events in the Admin CMS.",
      why_it_matters: "Adjust the mobile header and section spacing in the account and basket views so content is not pushed below the viewport.",
      common_mistake: "Using placeholder data or manual synchronization instead of a production-ready, automated database-backed workflow.",
      best_practices: [
        "Synchronize every order instantly across all dashboards",
        "Automate PDF invoice generation and email notifications",
        "Clear separation of Active Orders and Order History",
        "Real-time status updates and live tracking visibility"
      ],
      quick_example: "await supabase.from('orders').update({ status: 'packed' }).eq('id', orderId); // Syncs UI & Admin instantly"
    }
  }) as Record<string, {
    title: string;
    what_is_it: string;
    why_it_matters: string;
    common_mistake: string;
    best_practices: string[];
    quick_example: string;
  }>;

  const securityDocs = securityDocsRaw[language] || securityDocsRaw["en"];

  return (
    <AccountShell
      title="Security & privacy"
      description="Protect your account and control your data."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassPanel className="lg:col-span-2 overflow-hidden relative">
          <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
            <ShieldCheck className="size-32" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <ShieldCheck className="size-6" />
              </div>
              <div>
                <h3 className="text-xl font-serif">{securityDocs.title}</h3>
                <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Educational Resource</p>
              </div>
            </div>

            <div className="grid gap-8 md:grid-cols-2">
              <div className="space-y-6 text-sm">
                <section>
                  <h4 className="font-bold text-primary mb-1 uppercase text-[10px] tracking-wider">What is it?</h4>
                  <p className="text-muted-foreground leading-relaxed">{securityDocs.what_is_it}</p>
                </section>

                <section>
                  <h4 className="font-bold text-primary mb-1 uppercase text-[10px] tracking-wider">Why it matters</h4>
                  <p className="text-muted-foreground leading-relaxed">{securityDocs.why_it_matters}</p>
                </section>

                <div className="bg-destructive/5 border border-destructive/10 rounded-xl p-4 flex gap-3">
                  <AlertCircle className="size-5 text-destructive shrink-0" />
                  <div>
                    <h4 className="font-bold text-destructive mb-1 uppercase text-[10px] tracking-wider">Common Mistake</h4>
                    <p className="text-destructive/80 leading-relaxed">{securityDocs.common_mistake}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-6 text-sm">
                <section>
                  <h4 className="font-bold text-primary mb-2 uppercase text-[10px] tracking-wider">Best Practices</h4>
                  <ul className="space-y-2">
                    {securityDocs.best_practices.map((p, i) => (
                      <motion.li 
                        key={i} 
                        initial={{ opacity: 0, x: -5 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="flex items-center gap-2 text-muted-foreground"
                      >
                        <div className="size-1.5 rounded-full bg-primary" />
                        {p}
                      </motion.li>
                    ))}
                  </ul>
                </section>

                <section className="bg-muted/50 rounded-xl p-4 border border-border/50">
                  <h4 className="font-bold text-muted-foreground mb-2 uppercase text-[10px] tracking-wider">Quick Example</h4>
                  <code className="text-xs font-mono break-all text-foreground bg-background p-2 block rounded border">
                    {securityDocs.quick_example}
                  </code>
                </section>
              </div>
            </div>
          </div>
        </GlassPanel>

        <GlassPanel>
          <SectionHeading title="Change password" />
          <div className="space-y-2">
            <input
              type="password"
              placeholder="New password (min 8)"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className={inp}
            />
            <input
              type="password"
              placeholder="Confirm new password"
              value={pw2}
              onChange={(e) => setPw2(e.target.value)}
              className={inp}
            />
            <button
              onClick={changePassword}
              disabled={busy === "pw"}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {busy === "pw" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Lock className="size-4" />
              )}{" "}
              Update password
            </button>
          </div>
        </GlassPanel>

        <GlassPanel>
          <SectionHeading title="Change email" />
          <p className="mb-2 text-xs text-muted-foreground">
            Currently: <span className="font-semibold text-foreground">{user?.email}</span>
          </p>
          <div className="space-y-2">
            <input
              type="email"
              placeholder="new@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className={inp}
            />
            <button
              onClick={changeEmail}
              disabled={busy === "email"}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {busy === "email" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Mail className="size-4" />
              )}{" "}
              Send confirmation
            </button>
          </div>
        </GlassPanel>

        <GlassPanel>
          <SectionHeading title="Active sessions" />
          <p className="text-sm text-muted-foreground mb-3">
            Sign out of every device, including this one.
          </p>
          <button
            onClick={signOutEverywhere}
            disabled={busy === "logout"}
            className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60"
          >
            <LogOut className="size-4" /> Sign out everywhere
          </button>
        </GlassPanel>

        <GlassPanel>
          <SectionHeading title="Your data" />
          <p className="text-sm text-muted-foreground mb-3">
            Download a JSON copy of everything we store about you.
          </p>
          <button
            onClick={exportData}
            disabled={busy === "export"}
            className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60"
          >
            {busy === "export" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}{" "}
            Export my data
          </button>
        </GlassPanel>

        <GlassPanel className="lg:col-span-2 border-destructive/30">
          <SectionHeading title="Delete account" />
          <div className="flex items-start gap-3">
            <ShieldAlert className="size-5 text-destructive shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-foreground">
                Requests are queued for 30 days so you can change your mind. All personal data will
                be removed after that.
              </p>
              <button
                onClick={requestDeletion}
                disabled={busy === "delete"}
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-60"
              >
                <Trash2 className="size-4" /> Request deletion
              </button>
            </div>
          </div>
        </GlassPanel>

        <GlassPanel className="lg:col-span-2">
          <SectionHeading title="Recent security activity" />
          <div className="mb-3 grid gap-2 sm:grid-cols-4">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Event type
              <select
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
              >
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {k === "all" ? "All types" : k.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              From
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
              />
            </label>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              To
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
              />
            </label>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Format
              <div className="mt-1 flex gap-2">
                <select
                  value={exportFmt}
                  onChange={(e) => setExportFmt(e.target.value as "json" | "csv")}
                  className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                >
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                </select>
                <button
                  onClick={exportAudit}
                  aria-label="Export audit log"
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-semibold hover:bg-muted"
                >
                  <FileDown className="size-3.5" /> Export
                </button>
              </div>
            </label>
          </div>
          <p className="mb-2 text-xs text-muted-foreground">
            {filteredEvents.length} of {events.length} event{events.length === 1 ? "" : "s"}
          </p>
          {filteredEvents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No events logged yet.</p>
          ) : (
            <ul className="divide-y divide-border/60 text-sm">
              {filteredEvents.map((e) => (
                <li key={e.id} className="py-2.5">
                  <p className="font-medium text-foreground capitalize">
                    {e.kind.replace(/_/g, " ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(e.created_at).toLocaleString("en-IN")} ·{" "}
                    {e.user_agent?.slice(0, 60) ?? "unknown device"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </GlassPanel>
      </div>
    </AccountShell>
  );
}
