import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Loader2, LifeBuoy, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ErrorState } from "@/components/veggie/AsyncState";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/support")({
  component: SupportPage,
  head: () => ({
    meta: [{ title: "Help & support · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type Ticket = {
  id: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  last_message_at: string;
  created_at: string;
};
type Msg = { id: string; ticket_id: string; author_role: string; body: string; created_at: string };

const CATS = ["general", "order", "payment", "delivery", "account", "feedback", "other"] as const;

function SupportPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [reply, setReply] = useState("");
  const [creating, setCreating] = useState(false);
  const [nt, setNt] = useState({ subject: "", category: "general", body: "", priority: "normal" });

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    const { data, error } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("user_id", user.id)
      .order("last_message_at", { ascending: false });
    if (error) setLoadError(error.message);
    setRows((data ?? []) as Ticket[]);
    setLoading(false);
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!openId) {
      setMessages([]);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("support_ticket_messages")
        .select("*")
        .eq("ticket_id", openId)
        .order("created_at", { ascending: true });
      setMessages((data ?? []) as Msg[]);
    })();
  }, [openId]);

  async function submit() {
    if (!user) return;
    if (nt.subject.trim().length < 3) return toast.error("Subject too short");
    if (nt.body.trim().length < 10) return toast.error("Please describe the issue (10+ chars)");
    const { data, error } = await supabase
      .from("support_tickets")
      .insert({
        user_id: user.id,
        subject: nt.subject,
        category: nt.category,
        priority: nt.priority,
      } as never)
      .select("id")
      .single();
    if (error || !data)
      return toast.error("Could not create ticket", { description: error?.message });
    await supabase
      .from("support_ticket_messages")
      .insert({
        ticket_id: (data as { id: string }).id,
        author_id: user.id,
        author_role: "customer",
        body: nt.body,
      } as never);
    toast.success("Ticket created");
    setCreating(false);
    setNt({ subject: "", category: "general", body: "", priority: "normal" });
    load();
    setOpenId((data as { id: string }).id);
  }

  async function send() {
    if (!openId || !user || !reply.trim()) return;
    const body = reply.trim();
    setReply("");
    const { error } = await supabase
      .from("support_ticket_messages")
      .insert({ ticket_id: openId, author_id: user.id, author_role: "customer", body } as never);
    if (error) return toast.error("Could not send", { description: error.message });
    await supabase
      .from("support_tickets")
      .update({ last_message_at: new Date().toISOString(), status: "pending" } as never)
      .eq("id", openId);
    const { data } = await supabase
      .from("support_ticket_messages")
      .select("*")
      .eq("ticket_id", openId)
      .order("created_at", { ascending: true });
    setMessages((data ?? []) as Msg[]);
  }

  const inp =
    "w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <AccountShell
      title="Help & support"
      description="Get help with an order or reach the VeggieDoor team."
    >
      <div className="mb-4 flex justify-end">
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" /> New ticket
        </button>
      </div>

      {creating && (
        <GlassPanel className="mb-6">
          <SectionHeading title="Create a ticket" />
          <div className="grid gap-3">
            <input
              placeholder="Subject"
              value={nt.subject}
              onChange={(e) => setNt({ ...nt, subject: e.target.value })}
              className={inp}
              maxLength={140}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={nt.category}
                onChange={(e) => setNt({ ...nt, category: e.target.value })}
                className={inp}
              >
                {CATS.map((c) => (
                  <option key={c} value={c}>
                    {c[0].toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
              <select
                value={nt.priority}
                onChange={(e) => setNt({ ...nt, priority: e.target.value })}
                className={inp}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <textarea
              placeholder="Describe the issue with as much detail as possible…"
              rows={5}
              value={nt.body}
              onChange={(e) => setNt({ ...nt, body: e.target.value })}
              className={inp}
              maxLength={4000}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setCreating(false)}
                className="rounded-full border border-border/60 bg-card px-4 py-2 text-sm font-semibold hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={submit}
                className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Submit
              </button>
            </div>
          </div>
        </GlassPanel>
      )}

      {loading ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : loadError ? (
        <ErrorState
          message={loadError}
          onRetry={() => {
            setLoading(true);
            void load();
          }}
        />
      ) : rows.length === 0 && !creating ? (
        <GlassPanel className="text-center">
          <LifeBuoy className="mx-auto size-10 text-primary" />
          <p className="mt-3 font-serif text-lg">No tickets yet</p>
          <p className="text-sm text-muted-foreground">
            Open a new ticket and our team will get back within a few hours.
          </p>
        </GlassPanel>
      ) : (
        <ul className="space-y-2">
          {rows.map((t) => {
            const isOpen = openId === t.id;
            return (
              <li
                key={t.id}
                className="rounded-2xl border border-border/60 bg-card/60 overflow-hidden"
              >
                <button
                  onClick={() => setOpenId(isOpen ? null : t.id)}
                  className="w-full flex items-center gap-3 p-4 text-left hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground truncate">{t.subject}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {t.category} · {new Date(t.last_message_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${t.status === "resolved" || t.status === "closed" ? "bg-primary/10 text-primary" : t.status === "pending" ? "bg-amber-500/10 text-amber-600" : "bg-muted text-muted-foreground"}`}
                  >
                    {t.status}
                  </span>
                </button>
                {isOpen && (
                  <div className="border-t border-border/60 p-4 space-y-3 bg-background/40">
                    {messages.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No messages yet.</p>
                    ) : (
                      messages.map((m) => (
                        <div
                          key={m.id}
                          className={`flex ${m.author_role === "customer" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.author_role === "customer" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}
                          >
                            <p className="whitespace-pre-wrap">{m.body}</p>
                            <p className="mt-1 text-[10px] opacity-70">
                              {new Date(m.created_at).toLocaleString("en-IN")}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                    {t.status !== "closed" && (
                      <div className="flex gap-2 pt-2">
                        <input
                          value={reply}
                          onChange={(e) => setReply(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") send();
                          }}
                          placeholder="Write a reply…"
                          className={inp}
                        />
                        <button
                          onClick={send}
                          className="inline-flex items-center gap-1 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                        >
                          <Send className="size-4" /> Send
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </AccountShell>
  );
}
