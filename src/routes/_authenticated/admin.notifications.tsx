import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Pencil, Trash2, Send, Megaphone, X, Bell } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logAdminAction } from "@/lib/admin-audit";

export const Route = createFileRoute("/_authenticated/admin/notifications")({
  component: AdminNotifications,
  head: () => ({ meta: [{ title: "Notifications · Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
});

/* ------------------------------------------------------------------ */
/*  Campaigns                                                          */
/* ------------------------------------------------------------------ */

type Campaign = {
  id?: string;
  title: string;
  subtitle: string | null;
  body: string | null;
  image_url: string | null;
  category: string;
  priority: string;
  cta_label: string | null;
  cta_link: string | null;
  status: string;
  targeting: { segment?: string } | null;
  schedule_at: string | null;
  expires_at: string | null;
  published_at?: string | null;
};

const CATEGORIES = [
  "flash_sale","discount","coupon","new_product","limited_stock","back_in_stock",
  "delivery_update","order_update","recipe","blog","video",
  "festival_offer","seasonal","referral","membership",
  "maintenance","emergency","announcement","custom",
];
const PRIORITIES = ["low","normal","high","urgent"];
const SEGMENTS = ["all","authenticated","vip","new_customers","inactive","cart_abandoners"];

const EMPTY: Campaign = {
  title: "", subtitle: null, body: null, image_url: null,
  category: "announcement", priority: "normal",
  cta_label: null, cta_link: null, status: "draft",
  targeting: { segment: "all" }, schedule_at: null, expires_at: null,
};

function AdminNotifications() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"campaigns" | "announcements">("campaigns");
  const [editing, setEditing] = useState<Campaign | null>(null);

  const q = useQuery({
    queryKey: ["admin-campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase.from("notification_campaigns" as never)
        .select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Campaign[];
    },
  });

  const save = useMutation({
    mutationFn: async (c: Campaign) => {
      if (c.id) {
        const { id, published_at, ...rest } = c;
        const { error } = await supabase.from("notification_campaigns" as never)
          .update(rest as never).eq("id", id);
        if (error) throw error;
        await logAdminAction("notification.campaign.update", "notification_campaigns", id, { title: c.title });
      } else {
        const { data, error } = await supabase.from("notification_campaigns" as never)
          .insert(c as never).select("id").single();
        if (error) throw error;
        await logAdminAction("notification.campaign.create", "notification_campaigns", (data as { id: string }).id, { title: c.title });
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-campaigns"] }); setEditing(null); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notification_campaigns" as never).delete().eq("id", id);
      if (error) throw error;
      await logAdminAction("notification.campaign.delete", "notification_campaigns", id, null);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-campaigns"] }); toast.success("Deleted"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const publish = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc("publish_campaign" as never, { p_campaign_id: id } as never);
      if (error) throw error;
      await logAdminAction("notification.campaign.publish", "notification_campaigns", id, { deliveries: data });
      return data as unknown as number;
    },
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
      toast.success(`Published to ${n ?? 0} recipient${n === 1 ? "" : "s"}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">Author campaigns, publish to segments, and manage the site announcement bar.</p>
        </div>
        {tab === "campaigns" && (
          <button onClick={() => setEditing({ ...EMPTY })} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            <Plus className="size-4" /> New campaign
          </button>
        )}
      </div>

      <div className="flex gap-1 rounded-full border border-border/60 bg-muted/40 p-1 w-fit">
        <button onClick={() => setTab("campaigns")} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "campaigns" ? "bg-background shadow" : "text-muted-foreground"}`}>
          <Bell className="size-3.5" /> Campaigns
        </button>
        <button onClick={() => setTab("announcements")} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "announcements" ? "bg-background shadow" : "text-muted-foreground"}`}>
          <Megaphone className="size-3.5" /> Announcement bar
        </button>
      </div>

      {tab === "campaigns" ? (
        <div className="rounded-2xl border border-border/60 bg-card">
          {q.isLoading ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : !q.data || q.data.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No campaigns yet. Create your first one to notify customers.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Segment</th>
                  <th className="px-4 py-3">Published</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {q.data.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{c.title}</p>
                      {c.subtitle && <p className="text-xs text-muted-foreground">{c.subtitle}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs">{c.category}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${c.status === "sent" ? "bg-emerald-500/10 text-emerald-600" : c.status === "draft" ? "bg-muted text-muted-foreground" : "bg-amber-500/10 text-amber-600"}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{c.targeting?.segment ?? "all"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{c.published_at ? new Date(c.published_at).toLocaleString() : "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {c.status !== "sent" && (
                          <button
                            onClick={() => { if (confirm(`Publish "${c.title}" now?`)) publish.mutate(c.id!); }}
                            className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
                            disabled={publish.isPending}
                          >
                            <Send className="size-3" /> Publish
                          </button>
                        )}
                        <button onClick={() => setEditing(c)} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Pencil className="size-3.5" /></button>
                        <button onClick={() => { if (confirm("Delete campaign?")) del.mutate(c.id!); }} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <AnnouncementsPanel />
      )}

      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setEditing(null)}>
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <p className="font-semibold">{editing.id ? "Edit campaign" : "New campaign"}</p>
              <button onClick={() => setEditing(null)} className="grid size-7 place-items-center rounded-full hover:bg-muted"><X className="size-4" /></button>
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); save.mutate(editing); }}
              className="grid gap-3 p-5 max-h-[70vh] overflow-y-auto"
            >
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Title
                <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
              </label>
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Subtitle
                <input value={editing.subtitle ?? ""} onChange={(e) => setEditing({ ...editing, subtitle: e.target.value || null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
              </label>
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Body
                <textarea value={editing.body ?? ""} onChange={(e) => setEditing({ ...editing, body: e.target.value || null })} rows={3} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
              </label>
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Image URL
                <input value={editing.image_url ?? ""} onChange={(e) => setEditing({ ...editing, image_url: e.target.value || null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
              </label>
              <div className="grid grid-cols-3 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Category
                  <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="rounded-md border border-border bg-background px-2 py-2 text-sm font-normal normal-case tracking-normal text-foreground">
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Priority
                  <select value={editing.priority} onChange={(e) => setEditing({ ...editing, priority: e.target.value })} className="rounded-md border border-border bg-background px-2 py-2 text-sm font-normal normal-case tracking-normal text-foreground">
                    {PRIORITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Segment
                  <select
                    value={editing.targeting?.segment ?? "all"}
                    onChange={(e) => setEditing({ ...editing, targeting: { ...(editing.targeting ?? {}), segment: e.target.value } })}
                    className="rounded-md border border-border bg-background px-2 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  >
                    {SEGMENTS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA label
                  <input value={editing.cta_label ?? ""} onChange={(e) => setEditing({ ...editing, cta_label: e.target.value || null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA link
                  <input value={editing.cta_link ?? ""} onChange={(e) => setEditing({ ...editing, cta_link: e.target.value || null })} placeholder="/shop or https://…" className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Schedule at
                  <input type="datetime-local" value={editing.schedule_at ? editing.schedule_at.slice(0, 16) : ""} onChange={(e) => setEditing({ ...editing, schedule_at: e.target.value ? new Date(e.target.value).toISOString() : null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Expires at
                  <input type="datetime-local" value={editing.expires_at ? editing.expires_at.slice(0, 16) : ""} onChange={(e) => setEditing({ ...editing, expires_at: e.target.value ? new Date(e.target.value).toISOString() : null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="rounded-full px-4 py-2 text-sm hover:bg-muted">Cancel</button>
                <button type="submit" disabled={save.isPending} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Announcement bar                                                    */
/* ------------------------------------------------------------------ */

type Announcement = {
  id?: string;
  message: string;
  cta_label: string | null;
  cta_link: string | null;
  bg_color: string | null;
  fg_color: string | null;
  active: boolean;
  priority: number;
  starts_at: string | null;
  ends_at: string | null;
};

const EMPTY_ANN: Announcement = {
  message: "", cta_label: null, cta_link: null,
  bg_color: null, fg_color: null, active: true, priority: 0,
  starts_at: null, ends_at: null,
};

function AnnouncementsPanel() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Announcement | null>(null);

  const q = useQuery({
    queryKey: ["admin-announcements"],
    queryFn: async () => {
      const { data, error } = await supabase.from("announcement_bar" as never).select("*").order("priority", { ascending: false });
      if (error) throw error;
      return data as unknown as Announcement[];
    },
  });

  const save = useMutation({
    mutationFn: async (a: Announcement) => {
      if (a.id) {
        const { id, ...rest } = a;
        const { error } = await supabase.from("announcement_bar" as never).update(rest as never).eq("id", id);
        if (error) throw error;
        await logAdminAction("announcement.update", "announcement_bar", id, { message: a.message });
      } else {
        const { data, error } = await supabase.from("announcement_bar" as never).insert(a as never).select("id").single();
        if (error) throw error;
        await logAdminAction("announcement.create", "announcement_bar", (data as { id: string }).id, { message: a.message });
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-announcements"] }); setEditing(null); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("announcement_bar" as never).delete().eq("id", id);
      if (error) throw error;
      await logAdminAction("announcement.delete", "announcement_bar", id, null);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-announcements"] }); toast.success("Deleted"); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setEditing({ ...EMPTY_ANN })} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <Plus className="size-4" /> New announcement
        </button>
      </div>
      <div className="rounded-2xl border border-border/60 bg-card">
        {q.isLoading ? (
          <p className="p-8 text-center text-sm text-muted-foreground">Loading…</p>
        ) : !q.data || q.data.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No announcements yet.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {q.data.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${a.active ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}>
                      {a.active ? "Live" : "Paused"}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Priority {a.priority}</span>
                  </div>
                  <p className="mt-1 truncate font-medium">{a.message}</p>
                  {a.cta_label && <p className="text-xs text-muted-foreground">CTA: {a.cta_label} → {a.cta_link}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => setEditing(a)} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button>
                  <button onClick={() => { if (confirm("Delete?")) del.mutate(a.id!); }} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setEditing(null)}>
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <p className="font-semibold">{editing.id ? "Edit announcement" : "New announcement"}</p>
              <button onClick={() => setEditing(null)} className="grid size-7 place-items-center rounded-full hover:bg-muted"><X className="size-4" /></button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); save.mutate(editing); }} className="grid gap-3 p-5">
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Message
                <input required value={editing.message} onChange={(e) => setEditing({ ...editing, message: e.target.value })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA label
                  <input value={editing.cta_label ?? ""} onChange={(e) => setEditing({ ...editing, cta_label: e.target.value || null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA link
                  <input value={editing.cta_link ?? ""} onChange={(e) => setEditing({ ...editing, cta_link: e.target.value || null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Background
                  <input type="color" value={editing.bg_color ?? "#16a34a"} onChange={(e) => setEditing({ ...editing, bg_color: e.target.value })} className="h-10 w-full rounded-md border border-border bg-background" />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Text
                  <input type="color" value={editing.fg_color ?? "#ffffff"} onChange={(e) => setEditing({ ...editing, fg_color: e.target.value })} className="h-10 w-full rounded-md border border-border bg-background" />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Priority
                  <input type="number" value={editing.priority} onChange={(e) => setEditing({ ...editing, priority: Number(e.target.value) })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Starts at
                  <input type="datetime-local" value={editing.starts_at ? editing.starts_at.slice(0, 16) : ""} onChange={(e) => setEditing({ ...editing, starts_at: e.target.value ? new Date(e.target.value).toISOString() : null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Ends at
                  <input type="datetime-local" value={editing.ends_at ? editing.ends_at.slice(0, 16) : ""} onChange={(e) => setEditing({ ...editing, ends_at: e.target.value ? new Date(e.target.value).toISOString() : null })} className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground" />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} />
                Active
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="rounded-full px-4 py-2 text-sm hover:bg-muted">Cancel</button>
                <button type="submit" disabled={save.isPending} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
