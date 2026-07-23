import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Bell, Check, CheckCheck, ExternalLink, Loader2, MailOpen, MousePointerClick, Settings2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";

export const Route = createFileRoute("/_authenticated/account/inbox")({
  component: InboxPage,
  head: () => ({ meta: [{ title: "Notification inbox · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

type Delivery = {
  id: string;
  campaign_id: string | null;
  title: string;
  body: string | null;
  image_url: string | null;
  category: string;
  channel: string | null;
  priority: string;
  cta_label: string | null;
  cta_link: string | null;
  sent_at: string;
  opened_at: string | null;
  clicked_at: string | null;
  dismissed_at: string | null;
};

type StatusFilter = "all" | "unread" | "opened" | "clicked" | "dismissed" | "ignored";

function statusOf(d: Delivery): Exclude<StatusFilter, "all" | "unread"> | "delivered" {
  if (d.dismissed_at) return "dismissed";
  if (d.clicked_at) return "clicked";
  if (d.opened_at) return "opened";
  // ignored = old delivery user never touched
  const ageMs = Date.now() - new Date(d.sent_at).getTime();
  if (ageMs > 7 * 24 * 60 * 60 * 1000) return "ignored";
  return "delivered";
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  delivered: { label: "Delivered", className: "bg-primary/10 text-primary" },
  opened:    { label: "Opened",    className: "bg-sky-500/10 text-sky-600" },
  clicked:   { label: "Clicked",   className: "bg-emerald-500/10 text-emerald-600" },
  dismissed: { label: "Dismissed", className: "bg-muted text-muted-foreground" },
  ignored:   { label: "Ignored",   className: "bg-amber-500/10 text-amber-600" },
};

function InboxPage() {
  const { user } = Route.useRouteContext();
  const [items, setItems] = useState<Delivery[] | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState<string>("all");
  const [channel, setChannel] = useState<string>("all");

  useEffect(() => {
    let alive = true;
    void supabase.from("notification_deliveries" as never)
      .select("id, campaign_id, title, body, image_url, category, channel, priority, cta_label, cta_link, sent_at, opened_at, clicked_at, dismissed_at")
      .eq("user_id", user.id)
      .order("sent_at", { ascending: false })
      .limit(200)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) toast.error(error.message);
        setItems((data as unknown as Delivery[] | null) ?? []);
      });
    return () => { alive = false; };
  }, [user.id]);

  const categories = useMemo(() => {
    const s = new Set<string>();
    (items ?? []).forEach((d) => s.add(d.category));
    return ["all", ...Array.from(s).sort()];
  }, [items]);
  const channels = useMemo(() => {
    const s = new Set<string>();
    (items ?? []).forEach((d) => { if (d.channel) s.add(d.channel); });
    return ["all", ...Array.from(s).sort()];
  }, [items]);

  const filtered = useMemo(() => {
    if (!items) return [];
    return items.filter((d) => {
      if (category !== "all" && d.category !== category) return false;
      if (channel !== "all" && (d.channel ?? "in_app") !== channel) return false;
      if (status === "all") return true;
      const st = statusOf(d);
      if (status === "unread") return st === "delivered";
      return st === status;
    });
  }, [items, status, category, channel]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: items?.length ?? 0, unread: 0, opened: 0, clicked: 0, dismissed: 0, ignored: 0 };
    (items ?? []).forEach((d) => {
      const st = statusOf(d);
      if (st === "delivered") c.unread += 1;
      else if (st in c) c[st] += 1;
    });
    return c;
  }, [items]);

  async function mark(id: string, next: "opened" | "clicked" | "dismissed") {
    const before = items;
    setItems((cur) => cur?.map((x) => {
      if (x.id !== id) return x;
      const now = new Date().toISOString();
      if (next === "opened") return { ...x, opened_at: x.opened_at ?? now };
      if (next === "clicked") return { ...x, opened_at: x.opened_at ?? now, clicked_at: x.clicked_at ?? now };
      return { ...x, dismissed_at: x.dismissed_at ?? now };
    }) ?? null);
    const { error } = await supabase.rpc("mark_delivery_status" as never, { _id: id, _status: next } as never);
    if (error) { setItems(before); toast.error(error.message); }
  }

  async function markAllRead() {
    const unread = (items ?? []).filter((d) => statusOf(d) === "delivered").map((d) => d.id);
    if (unread.length === 0) return;
    const now = new Date().toISOString();
    setItems((cur) => cur?.map((x) => unread.includes(x.id) ? { ...x, opened_at: x.opened_at ?? now } : x) ?? null);
    await Promise.all(unread.map((id) => supabase.rpc("mark_delivery_status" as never, { _id: id, _status: "opened" } as never)));
    toast.success(`Marked ${unread.length} as read`);
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-10">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Inbox</p>
            <h1 className="mt-1 font-serif text-4xl">Your notifications</h1>
            <p className="mt-2 text-sm text-muted-foreground">All notifications delivered to you, with real-time status. Adjust which topics reach you in preferences.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={markAllRead} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
            <Link to="/account/notifications" className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
              <Settings2 className="size-3.5" /> Preferences
            </Link>
          </div>
        </header>

        {/* Status pills */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(["all","unread","opened","clicked","dismissed","ignored"] as StatusFilter[]).map((s) => (
            <button key={s} onClick={() => setStatus(s)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold capitalize ${status === s ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}>
              {s} <span className="tabular-nums opacity-70">{counts[s] ?? 0}</span>
            </button>
          ))}
        </div>

        {/* Category + channel filters */}
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground">
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Channel
            <select value={channel} onChange={(e) => setChannel(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground">
              {channels.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>

        {items === null ? (
          <div className="grid place-items-center p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 p-12 text-center">
            <Bell className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-serif text-lg">Nothing here</p>
            <p className="text-sm text-muted-foreground">No notifications match this filter.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {filtered.map((d) => {
              const st = statusOf(d);
              const meta = STATUS_META[st];
              const unread = st === "delivered";
              return (
                <li key={d.id} className={`overflow-hidden rounded-2xl border p-4 ${unread ? "border-primary/40 bg-primary/5" : "border-border/60 bg-card"}`}>
                  <div className="flex gap-4">
                    {d.image_url ? (
                      <img src={d.image_url} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="grid size-14 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Bell className="size-5" /></div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${meta.className}`}>{meta.label}</span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">{d.category}</span>
                        {d.channel && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">{d.channel}</span>}
                        <span className="ml-auto text-[11px] text-muted-foreground">{new Date(d.sent_at).toLocaleString()}</span>
                      </div>
                      <p className="mt-1.5 font-semibold text-foreground">{d.title}</p>
                      {d.body && <p className="mt-0.5 text-sm text-muted-foreground">{d.body}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {d.cta_link && (
                          <Link to={d.cta_link.startsWith("/") ? d.cta_link : "/"} onClick={() => mark(d.id, "clicked")} className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
                            <ExternalLink className="size-3" /> {d.cta_label ?? "Open"}
                          </Link>
                        )}
                        {!d.opened_at && (
                          <button onClick={() => mark(d.id, "opened")} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted">
                            <MailOpen className="size-3" /> Mark read
                          </button>
                        )}
                        {!d.clicked_at && d.cta_link && (
                          <button onClick={() => mark(d.id, "clicked")} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted">
                            <MousePointerClick className="size-3" /> Mark clicked
                          </button>
                        )}
                        {!d.dismissed_at && (
                          <button onClick={() => mark(d.id, "dismissed")} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted">
                            <X className="size-3" /> Dismiss
                          </button>
                        )}
                        {(d.opened_at || d.clicked_at || d.dismissed_at) && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-transparent px-3 py-1 text-[11px] font-semibold text-muted-foreground">
                            <Check className="size-3 text-emerald-600" /> Recorded
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Trash2 className="size-3.5" /> Old dismissed and ignored items are kept for 90 days for your records.
        </p>
      </main>
      <Footer />
    </div>
  );
}