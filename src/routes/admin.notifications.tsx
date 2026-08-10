import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Send,
  Megaphone,
  X,
  Bell,
  Copy,
  Pause,
  Play,
  Eye,
  BarChart3,
  Webhook,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logAdminAction } from "@/lib/admin-audit";
import { NotificationTemplates } from "@/components/admin/NotificationTemplates";

export const Route = createFileRoute("/admin/notifications")({
  component: AdminNotifications,
  head: () => ({
    meta: [{ title: "Notifications · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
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
  repeat_rule: string | null;
  channels: string[] | null;
  max_recipients: number | null;
  send_rate_per_min: number | null;
  max_per_user_per_day: number | null;
  published_at?: string | null;
};

const CATEGORIES = [
  "flash_sale",
  "discount",
  "coupon",
  "new_product",
  "limited_stock",
  "back_in_stock",
  "delivery_update",
  "order_update",
  "recipe",
  "blog",
  "video",
  "festival_offer",
  "seasonal",
  "referral",
  "membership",
  "maintenance",
  "emergency",
  "announcement",
  "custom",
];
const PRIORITIES = ["low", "normal", "high", "urgent"];
const SEGMENTS = ["all", "authenticated", "vip", "new_customers", "inactive", "cart_abandoners"];
const REPEAT_RULES = [
  { value: "", label: "Once (no repeat)" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

const EMPTY: Campaign = {
  title: "",
  subtitle: null,
  body: null,
  image_url: null,
  category: "announcement",
  priority: "normal",
  cta_label: null,
  cta_link: null,
  status: "draft",
  targeting: { segment: "all" },
  schedule_at: null,
  expires_at: null,
  repeat_rule: null,
  channels: ["in_app"],
  max_recipients: null,
  send_rate_per_min: null,
  max_per_user_per_day: null,
};

const CHANNEL_CHOICES: { key: string; label: string }[] = [
  { key: "in_app", label: "In-app" },
  { key: "email", label: "Email" },
  { key: "sms", label: "SMS" },
  { key: "push", label: "Push" },
];

function AdminNotifications() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"campaigns" | "announcements" | "templates" | "analytics">("campaigns");
  const [tab2, setTab2] = useState<"main" | "webhooks">("main");
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [previewing, setPreviewing] = useState<Campaign | null>(null);

  const q = useQuery({
    queryKey: ["admin-campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notification_campaigns" as never)
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Campaign[];
    },
  });

  const save = useMutation({
    mutationFn: async (c: Campaign) => {
      if (c.id) {
        const { id, published_at, ...rest } = c;
        const { error } = await supabase
          .from("notification_campaigns" as never)
          .update(rest as never)
          .eq("id", id);
        if (error) throw error;
        await logAdminAction("notification.campaign.update", "notification_campaigns", id, {
          title: c.title,
        });
      } else {
        const { data, error } = await supabase
          .from("notification_campaigns" as never)
          .insert(c as never)
          .select("id")
          .single();
        if (error) throw error;
        await logAdminAction(
          "notification.campaign.create",
          "notification_campaigns",
          (data as { id: string }).id,
          { title: c.title },
        );
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
      setEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notification_campaigns" as never)
        .delete()
        .eq("id", id);
      if (error) throw error;
      await logAdminAction("notification.campaign.delete", "notification_campaigns", id, null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
      toast.success("Deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const publish = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc(
        "publish_campaign" as never,
        { p_campaign_id: id } as never,
      );
      if (error) throw error;
      await logAdminAction("notification.campaign.publish", "notification_campaigns", id, {
        deliveries: data,
      });
      return data as unknown as number;
    },
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
      toast.success(`Published to ${n ?? 0} recipient${n === 1 ? "" : "s"}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("notification_campaigns" as never)
        .update({ status } as never)
        .eq("id", id);
      if (error) throw error;
      await logAdminAction(`notification.campaign.${status}`, "notification_campaigns", id, null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
      toast.success("Updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const duplicate = useMutation({
    mutationFn: async (c: Campaign) => {
      const { id: _id, published_at: _p, ...rest } = c;
      const copy = { ...rest, title: `${c.title} (copy)`, status: "draft", schedule_at: null };
      const { data, error } = await supabase
        .from("notification_campaigns" as never)
        .insert(copy as never)
        .select("id")
        .single();
      if (error) throw error;
      await logAdminAction(
        "notification.campaign.duplicate",
        "notification_campaigns",
        (data as { id: string }).id,
        { source: c.id },
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
      toast.success("Duplicated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            Author campaigns, publish to segments, and manage the site announcement bar.
          </p>
        </div>
        {tab === "campaigns" && (
          <button
            onClick={() => setEditing({ ...EMPTY })}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" /> New campaign
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="flex gap-1 rounded-full border border-border/60 bg-muted/40 p-1 w-fit">
          <button
            onClick={() => setTab2("main")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${tab2 === "main" ? "bg-background shadow" : "text-muted-foreground"}`}
          >
            Notifications
          </button>
          <button
            onClick={() => setTab2("webhooks")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${tab2 === "webhooks" ? "bg-background shadow" : "text-muted-foreground"}`}
          >
            <Webhook className="size-3.5" /> Webhooks
          </button>
        </div>
        {tab2 === "main" && (
          <div className="flex gap-1 rounded-full border border-border/60 bg-muted/40 p-1 w-fit">
            <button
              onClick={() => setTab("campaigns")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "campaigns" ? "bg-background shadow" : "text-muted-foreground"}`}
            >
              <Bell className="size-3.5" /> Campaigns
            </button>
            <button
              onClick={() => setTab("announcements")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "announcements" ? "bg-background shadow" : "text-muted-foreground"}`}
            >
              <Megaphone className="size-3.5" /> Announcement bar
            </button>
            <button
              onClick={() => setTab("templates")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "templates" ? "bg-background shadow" : "text-muted-foreground"}`}
            >
              <Pencil className="size-3.5" /> Templates
            </button>
            <button
              onClick={() => setTab("analytics")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "analytics" ? "bg-background shadow" : "text-muted-foreground"}`}
            >
              <BarChart3 className="size-3.5" /> Analytics
            </button>
          </div>
        )}
      </div>

      {tab2 === "webhooks" ? (
        <WebhooksPanel />
      ) : tab === "campaigns" ? (
        <div className="rounded-2xl border border-border/60 bg-card">
          {q.isLoading ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : !q.data || q.data.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No campaigns yet. Create your first one to notify customers.
            </p>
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
                      {(c.schedule_at || c.repeat_rule) && (
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground/70">
                          {c.schedule_at
                            ? `Scheduled ${new Date(c.schedule_at).toLocaleString()}`
                            : ""}
                          {c.repeat_rule ? ` · Repeats ${c.repeat_rule}` : ""}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">{c.category}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${c.status === "sent" ? "bg-emerald-500/10 text-emerald-600" : c.status === "draft" ? "bg-muted text-muted-foreground" : c.status === "paused" ? "bg-rose-500/10 text-rose-600" : c.status === "archived" ? "bg-slate-500/10 text-slate-500" : "bg-amber-500/10 text-amber-600"}`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {c.targeting?.segment ?? "all"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {c.published_at ? new Date(c.published_at).toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {c.status !== "sent" && (
                          <button
                            onClick={() => {
                              if (confirm(`Publish "${c.title}" now?`)) publish.mutate(c.id!);
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
                            disabled={publish.isPending}
                          >
                            <Send className="size-3" /> Publish
                          </button>
                        )}
                        {c.status === "scheduled" && (
                          <button
                            onClick={() => setStatus.mutate({ id: c.id!, status: "paused" })}
                            title="Pause schedule"
                            className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                          >
                            <Pause className="size-3.5" />
                          </button>
                        )}
                        {c.status === "paused" && (
                          <button
                            onClick={() => setStatus.mutate({ id: c.id!, status: "scheduled" })}
                            title="Resume"
                            className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                          >
                            <Play className="size-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => setPreviewing(c)}
                          title="Preview"
                          className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                        >
                          <Eye className="size-3.5" />
                        </button>
                        <button
                          onClick={() => duplicate.mutate(c)}
                          title="Duplicate"
                          className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                        >
                          <Copy className="size-3.5" />
                        </button>
                        <button
                          onClick={() => setEditing(c)}
                          className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Delete campaign?")) del.mutate(c.id!);
                          }}
                          className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : tab === "announcements" ? (
        <AnnouncementsPanel />
      ) : tab === "templates" ? (
        <NotificationTemplates />
      ) : (
        <CampaignAnalytics />
      )}

      {editing && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <p className="font-semibold">{editing.id ? "Edit campaign" : "New campaign"}</p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewing(editing)}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold hover:bg-muted"
                >
                  <Eye className="size-3.5" /> Preview
                </button>
                <button
                  onClick={() => setEditing(null)}
                  className="grid size-7 place-items-center rounded-full hover:bg-muted"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="grid gap-3 p-5 max-h-[70vh] overflow-y-auto"
            >
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Title
                <input
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Subtitle
                <input
                  value={editing.subtitle ?? ""}
                  onChange={(e) => setEditing({ ...editing, subtitle: e.target.value || null })}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Body
                <textarea
                  value={editing.body ?? ""}
                  onChange={(e) => setEditing({ ...editing, body: e.target.value || null })}
                  rows={3}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Image URL
                <input
                  value={editing.image_url ?? ""}
                  onChange={(e) => setEditing({ ...editing, image_url: e.target.value || null })}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>
              <div className="grid grid-cols-3 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Category
                  <select
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    className="rounded-md border border-border bg-background px-2 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Priority
                  <select
                    value={editing.priority}
                    onChange={(e) => setEditing({ ...editing, priority: e.target.value })}
                    className="rounded-md border border-border bg-background px-2 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  >
                    {PRIORITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Segment
                  <select
                    value={editing.targeting?.segment ?? "all"}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        targeting: { ...(editing.targeting ?? {}), segment: e.target.value },
                      })
                    }
                    className="rounded-md border border-border bg-background px-2 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  >
                    {SEGMENTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA label
                  <input
                    value={editing.cta_label ?? ""}
                    onChange={(e) => setEditing({ ...editing, cta_label: e.target.value || null })}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA link
                  <input
                    value={editing.cta_link ?? ""}
                    onChange={(e) => setEditing({ ...editing, cta_link: e.target.value || null })}
                    placeholder="/shop or https://…"
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Schedule at
                  <input
                    type="datetime-local"
                    value={editing.schedule_at ? editing.schedule_at.slice(0, 16) : ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        schedule_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                      })
                    }
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Expires at
                  <input
                    type="datetime-local"
                    value={editing.expires_at ? editing.expires_at.slice(0, 16) : ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        expires_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                      })
                    }
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Repeat
                  <select
                    value={editing.repeat_rule ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, repeat_rule: e.target.value || null })
                    }
                    className="rounded-md border border-border bg-background px-2 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  >
                    {REPEAT_RULES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Status
                  <select
                    value={editing.status}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                    className="rounded-md border border-border bg-background px-2 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  >
                    {["draft", "scheduled", "paused", "archived"].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <fieldset className="rounded-xl border border-border/60 p-3">
                <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Channels to attempt
                </legend>
                <div className="flex flex-wrap gap-2">
                  {CHANNEL_CHOICES.map((c) => {
                    const on = (editing.channels ?? ["in_app"]).includes(c.key);
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => {
                          const cur = editing.channels ?? ["in_app"];
                          const next = on ? cur.filter((x) => x !== c.key) : [...cur, c.key];
                          setEditing({ ...editing, channels: next.length ? next : ["in_app"] });
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"}`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Email/SMS/Push require provider setup; unavailable channels are skipped per
                  recipient.
                </p>
              </fieldset>
              <fieldset className="rounded-xl border border-border/60 p-3">
                <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Throttling & cadence
                </legend>
                <div className="grid grid-cols-3 gap-3">
                  <label className="grid gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Max recipients
                    <input
                      type="number"
                      min={0}
                      placeholder="unlimited"
                      value={editing.max_recipients ?? ""}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          max_recipients: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="rounded-md border border-border bg-background px-2 py-1.5 text-sm font-normal normal-case tracking-normal text-foreground"
                    />
                  </label>
                  <label className="grid gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Send rate / min
                    <input
                      type="number"
                      min={0}
                      placeholder="no limit"
                      value={editing.send_rate_per_min ?? ""}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          send_rate_per_min: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="rounded-md border border-border bg-background px-2 py-1.5 text-sm font-normal normal-case tracking-normal text-foreground"
                    />
                  </label>
                  <label className="grid gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Max / user / day
                    <input
                      type="number"
                      min={0}
                      placeholder="no cap"
                      value={editing.max_per_user_per_day ?? ""}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          max_per_user_per_day: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="rounded-md border border-border bg-background px-2 py-1.5 text-sm font-normal normal-case tracking-normal text-foreground"
                    />
                  </label>
                </div>
              </fieldset>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-full px-4 py-2 text-sm hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={save.isPending}
                  className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewing && <CampaignPreview c={previewing} onClose={() => setPreviewing(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Preview + Analytics                                                */
/* ------------------------------------------------------------------ */

function CampaignPreview({ c, onClose }: { c: Campaign; onClose: () => void }) {
  const [mockName, setMockName] = useState("Priya");
  const [audience, setAudience] = useState<number | null>(null);
  const [rates, setRates] = useState<{ open: number; click: number } | null>(null);

  useEffect(() => {
    void supabase
      .from("notification_deliveries" as never)
      .select("opened_at, clicked_at")
      .eq("category", c.category as never)
      .limit(500)
      .then(({ data }: { data: unknown }) => {
        const rows =
          (data as { opened_at: string | null; clicked_at: string | null }[] | null) ?? [];
        if (rows.length === 0) {
          setRates({ open: 0.35, click: 0.08 });
          return;
        }
        const opened = rows.filter((r) => r.opened_at).length;
        const clicked = rows.filter((r) => r.clicked_at).length;
        setRates({ open: opened / rows.length, click: clicked / rows.length });
      });
    const seg = c.targeting?.segment ?? "all";
    if (seg === "all" || seg === "authenticated") {
      void supabase
        .from("profiles" as never)
        .select("id", { count: "exact", head: true })
        .then(({ count }) => setAudience(count ?? 0));
    } else {
      void supabase
        .from("profiles" as never)
        .select("id", { count: "exact", head: true })
        .then(({ count }) => setAudience(Math.round((count ?? 0) * 0.25)));
    }
  }, [c.category, c.targeting]);

  const cap = c.max_recipients ?? Number.POSITIVE_INFINITY;
  const est = audience == null ? null : Math.min(audience, cap);
  const projOpen = est != null && rates ? Math.round(est * rates.open) : null;
  const projClick = est != null && rates ? Math.round(est * rates.click) : null;
  const durationMin = c.send_rate_per_min && est ? Math.ceil(est / c.send_rate_per_min) : null;
  const rendered = (s: string) => s.replaceAll("{{name}}", mockName);

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/70 p-4"
      onClick={onClose}
    >
      <div className="my-8 w-full max-w-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between text-white">
          <p className="text-sm font-semibold">Preview with mock data · simulated analytics</p>
          <button
            onClick={onClose}
            className="grid size-7 place-items-center rounded-full bg-white/10 hover:bg-white/20"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-white/70">
              Mock recipient name (use <code>{"{{name}}"}</code> in title/body)
              <input
                value={mockName}
                onChange={(e) => setMockName(e.target.value)}
                className="mt-1 w-full rounded-md border border-white/20 bg-white/10 px-2 py-1.5 text-sm text-white"
              />
            </label>
            <div className="overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-2xl">
              <div className="flex gap-3 p-4">
                {c.image_url && (
                  <img
                    src={c.image_url}
                    alt=""
                    className="size-14 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">{rendered(c.title || "Untitled")}</p>
                  {c.body && (
                    <p className="mt-0.5 text-xs text-muted-foreground line-clamp-4">
                      {rendered(c.body)}
                    </p>
                  )}
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    {c.category} · {c.priority}
                  </p>
                  {c.cta_link && (
                    <div className="mt-2">
                      <span className="inline-flex items-center rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
                        {c.cta_label ?? "Open"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {(c.channels ?? ["in_app"]).map((ch) => (
                <span
                  key={ch}
                  className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-white/80"
                >
                  {ch}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Simulated forecast
            </p>
            <dl className="mt-3 space-y-2">
              <PreviewRow label="Segment" value={c.targeting?.segment ?? "all"} />
              <PreviewRow
                label="Est. audience"
                value={audience == null ? "…" : audience.toLocaleString()}
              />
              <PreviewRow label="Cap applied" value={est == null ? "…" : est.toLocaleString()} />
              <PreviewRow
                label="Projected opens"
                value={
                  projOpen == null
                    ? "…"
                    : `${projOpen.toLocaleString()} (${rates ? Math.round(rates.open * 100) : 0}%)`
                }
              />
              <PreviewRow
                label="Projected clicks"
                value={
                  projClick == null
                    ? "…"
                    : `${projClick.toLocaleString()} (${rates ? Math.round(rates.click * 100) : 0}%)`
                }
              />
              <PreviewRow
                label="Send duration"
                value={
                  durationMin ? `~${durationMin} min at ${c.send_rate_per_min}/min` : "immediate"
                }
              />
              <PreviewRow
                label="Per-user cap"
                value={c.max_per_user_per_day ? `${c.max_per_user_per_day}/day` : "none"}
              />
            </dl>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Forecast uses this category's historical open/click rate. Actual results depend on
              channel availability and delivery time.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-border/40 pb-1 last:border-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-serif text-base tabular-nums">{value}</dd>
    </div>
  );
}

type CampaignStats = {
  id: string;
  title: string;
  status: string;
  published_at: string | null;
  delivered: number;
  opened: number;
  clicked: number;
  dismissed: number;
  conversions: number;
  revenue: number;
};

function CampaignAnalytics() {
  const q = useQuery({
    queryKey: ["admin-campaign-analytics"],
    queryFn: async (): Promise<CampaignStats[]> => {
      const { data: campaigns, error } = await supabase
        .from("notification_campaigns" as never)
        .select("id, title, status, published_at")
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(50);
      if (error) throw error;
      const list =
        (campaigns as unknown as {
          id: string;
          title: string;
          status: string;
          published_at: string | null;
        }[]) ?? [];
      const results = await Promise.all(
        list.map(async (c) => {
          const { data: dels } = await supabase
            .from("notification_deliveries" as never)
            .select("opened_at, clicked_at, dismissed_at, converted_order_id")
            .eq("campaign_id", c.id);
          const rows =
            (dels as unknown as {
              opened_at: string | null;
              clicked_at: string | null;
              dismissed_at: string | null;
              converted_order_id: string | null;
            }[]) ?? [];
          const delivered = rows.length;
          const opened = rows.filter((r) => r.opened_at).length;
          const clicked = rows.filter((r) => r.clicked_at).length;
          const dismissed = rows.filter((r) => r.dismissed_at).length;
          const orderIds = rows
            .map((r) => r.converted_order_id)
            .filter((x): x is string => Boolean(x));
          let revenue = 0;
          if (orderIds.length) {
            const { data: orders } = await supabase
              .from("orders" as never)
              .select("total")
              .in("id", orderIds);
            revenue = ((orders as unknown as { total: number }[]) ?? []).reduce(
              (s, o) => s + Number(o.total || 0),
              0,
            );
          }
          return {
            id: c.id,
            title: c.title,
            status: c.status,
            published_at: c.published_at,
            delivered,
            opened,
            clicked,
            dismissed,
            conversions: orderIds.length,
            revenue,
          };
        }),
      );
      return results;
    },
  });

  if (q.isLoading)
    return <p className="p-8 text-center text-sm text-muted-foreground">Loading analytics…</p>;
  const rows = q.data ?? [];
  const totals = rows.reduce(
    (acc, r) => ({
      delivered: acc.delivered + r.delivered,
      opened: acc.opened + r.opened,
      clicked: acc.clicked + r.clicked,
      dismissed: acc.dismissed + r.dismissed,
      conversions: acc.conversions + r.conversions,
      revenue: acc.revenue + r.revenue,
    }),
    { delivered: 0, opened: 0, clicked: 0, dismissed: 0, conversions: 0, revenue: 0 },
  );
  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "—");

  const stat = (label: string, value: string) => (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-serif text-2xl tabular-nums">{value}</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stat("Delivered", totals.delivered.toLocaleString())}
        {stat(
          "Opened",
          `${totals.opened.toLocaleString()} · ${pct(totals.opened, totals.delivered)}`,
        )}
        {stat(
          "Clicked (CTR)",
          `${totals.clicked.toLocaleString()} · ${pct(totals.clicked, totals.delivered)}`,
        )}
        {stat(
          "Dismissed",
          `${totals.dismissed.toLocaleString()} · ${pct(totals.dismissed, totals.delivered)}`,
        )}
        {stat("Conversions", totals.conversions.toLocaleString())}
        {stat("Revenue", `₹${totals.revenue.toLocaleString()}`)}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            No campaigns published yet.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">Delivered</th>
                <th className="px-4 py-3">Opened</th>
                <th className="px-4 py-3">CTR</th>
                <th className="px-4 py-3">Dismissed</th>
                <th className="px-4 py-3">Conversions</th>
                <th className="px-4 py-3">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.title}</p>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground/70">
                      {r.status} ·{" "}
                      {r.published_at
                        ? new Date(r.published_at).toLocaleDateString()
                        : "not published"}
                    </p>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{r.delivered}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {r.opened}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({pct(r.opened, r.delivered)})
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {r.clicked}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({pct(r.clicked, r.delivered)})
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{r.dismissed}</td>
                  <td className="px-4 py-3 tabular-nums">{r.conversions}</td>
                  <td className="px-4 py-3 tabular-nums">₹{r.revenue.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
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
  message: "",
  cta_label: null,
  cta_link: null,
  bg_color: null,
  fg_color: null,
  active: true,
  priority: 0,
  starts_at: null,
  ends_at: null,
};

function AnnouncementsPanel() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Announcement | null>(null);

  const q = useQuery({
    queryKey: ["admin-announcements"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcement_bar" as never)
        .select("*")
        .order("priority", { ascending: false });
      if (error) throw error;
      return data as unknown as Announcement[];
    },
  });

  const save = useMutation({
    mutationFn: async (a: Announcement) => {
      if (a.id) {
        const { id, ...rest } = a;
        const { error } = await supabase
          .from("announcement_bar" as never)
          .update(rest as never)
          .eq("id", id);
        if (error) throw error;
        await logAdminAction("announcement.update", "announcement_bar", id, { message: a.message });
      } else {
        const { data, error } = await supabase
          .from("announcement_bar" as never)
          .insert(a as never)
          .select("id")
          .single();
        if (error) throw error;
        await logAdminAction(
          "announcement.create",
          "announcement_bar",
          (data as { id: string }).id,
          { message: a.message },
        );
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-announcements"] });
      setEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("announcement_bar" as never)
        .delete()
        .eq("id", id);
      if (error) throw error;
      await logAdminAction("announcement.delete", "announcement_bar", id, null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-announcements"] });
      toast.success("Deleted");
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setEditing({ ...EMPTY_ANN })}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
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
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${a.active ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}
                    >
                      {a.active ? "Live" : "Paused"}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Priority {a.priority}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-medium">{a.message}</p>
                  {a.cta_label && (
                    <p className="text-xs text-muted-foreground">
                      CTA: {a.cta_label} → {a.cta_link}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setEditing(a)}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Delete?")) del.mutate(a.id!);
                    }}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <p className="font-semibold">
                {editing.id ? "Edit announcement" : "New announcement"}
              </p>
              <button
                onClick={() => setEditing(null)}
                className="grid size-7 place-items-center rounded-full hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="grid gap-3 p-5"
            >
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Message
                <input
                  required
                  value={editing.message}
                  onChange={(e) => setEditing({ ...editing, message: e.target.value })}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA label
                  <input
                    value={editing.cta_label ?? ""}
                    onChange={(e) => setEditing({ ...editing, cta_label: e.target.value || null })}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA link
                  <input
                    value={editing.cta_link ?? ""}
                    onChange={(e) => setEditing({ ...editing, cta_link: e.target.value || null })}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Background
                  <input
                    type="color"
                    value={editing.bg_color ?? "#16a34a"}
                    onChange={(e) => setEditing({ ...editing, bg_color: e.target.value })}
                    className="h-10 w-full rounded-md border border-border bg-background"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Text
                  <input
                    type="color"
                    value={editing.fg_color ?? "#ffffff"}
                    onChange={(e) => setEditing({ ...editing, fg_color: e.target.value })}
                    className="h-10 w-full rounded-md border border-border bg-background"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Priority
                  <input
                    type="number"
                    value={editing.priority}
                    onChange={(e) => setEditing({ ...editing, priority: Number(e.target.value) })}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Starts at
                  <input
                    type="datetime-local"
                    value={editing.starts_at ? editing.starts_at.slice(0, 16) : ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        starts_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                      })
                    }
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Ends at
                  <input
                    type="datetime-local"
                    value={editing.ends_at ? editing.ends_at.slice(0, 16) : ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        ends_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                      })
                    }
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.active}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                />
                Active
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-full px-4 py-2 text-sm hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={save.isPending}
                  className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Webhooks                                                            */
/* ------------------------------------------------------------------ */

type WebhookRow = {
  id?: string;
  label: string;
  url: string;
  secret: string;
  events: string[];
  active: boolean;
};
const EVENT_CHOICES = ["delivered", "opened", "clicked", "dismissed"];
const EMPTY_WH: WebhookRow = {
  label: "",
  url: "",
  secret: "",
  events: [...EVENT_CHOICES],
  active: true,
};

function WebhooksPanel() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<WebhookRow | null>(null);
  const [flushing, setFlushing] = useState(false);

  const q = useQuery({
    queryKey: ["admin-webhooks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notification_webhooks" as never)
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as WebhookRow[];
    },
  });
  const deliveries = useQuery({
    queryKey: ["admin-webhook-deliveries"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notification_webhook_deliveries" as never)
        .select("id, webhook_id, event, response_status, delivered_at, attempts, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as unknown as {
        id: string;
        webhook_id: string;
        event: string;
        response_status: number | null;
        delivered_at: string | null;
        attempts: number;
        created_at: string;
      }[];
    },
    refetchInterval: 10_000,
  });

  const save = useMutation({
    mutationFn: async (w: WebhookRow) => {
      if (w.id) {
        const { id, ...rest } = w;
        const { error } = await supabase
          .from("notification_webhooks" as never)
          .update(rest as never)
          .eq("id", id);
        if (error) throw error;
        await logAdminAction("notification.webhook.update", "notification_webhooks", id, {
          label: w.label,
        });
      } else {
        const { data, error } = await supabase
          .from("notification_webhooks" as never)
          .insert(w as never)
          .select("id")
          .single();
        if (error) throw error;
        await logAdminAction(
          "notification.webhook.create",
          "notification_webhooks",
          (data as { id: string }).id,
          { label: w.label },
        );
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-webhooks"] });
      setEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notification_webhooks" as never)
        .delete()
        .eq("id", id);
      if (error) throw error;
      await logAdminAction("notification.webhook.delete", "notification_webhooks", id, null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-webhooks"] });
      toast.success("Deleted");
    },
  });

  async function flush() {
    setFlushing(true);
    try {
      const r = await fetch("/api/public/hooks/dispatch-webhooks", { method: "POST" });
      const j = (await r.json()) as { processed?: number; error?: string };
      if (!r.ok) throw new Error(j.error ?? "Dispatch failed");
      qc.invalidateQueries({ queryKey: ["admin-webhook-deliveries"] });
      toast.success(`Dispatched ${j.processed ?? 0}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setFlushing(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl">Outbound webhooks</h2>
          <p className="text-xs text-muted-foreground">
            External systems receive HMAC-signed <code>X-VeggieDoor-Signature</code> events
            (delivered / opened / clicked / dismissed).
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={flush}
            disabled={flushing}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${flushing ? "animate-spin" : ""}`} /> Flush queue
          </button>
          <button
            onClick={() =>
              setEditing({ ...EMPTY_WH, secret: crypto.randomUUID().replaceAll("-", "") })
            }
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" /> New endpoint
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card">
        {q.isLoading ? (
          <p className="p-8 text-center text-sm text-muted-foreground">Loading…</p>
        ) : !q.data || q.data.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No endpoints yet.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {q.data.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${w.active ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}
                    >
                      {w.active ? "Active" : "Paused"}
                    </span>
                    <span className="font-medium">{w.label}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{w.url}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    Events: {w.events.join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setEditing(w)}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Delete endpoint?")) del.mutate(w.id!);
                    }}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Recent deliveries
        </h3>
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
          {(deliveries.data ?? []).length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">No dispatches yet.</p>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-left uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Event</th>
                  <th className="px-3 py-2">Attempts</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {(deliveries.data ?? []).map((d) => (
                  <tr key={d.id}>
                    <td className="px-3 py-2 font-medium">{d.event}</td>
                    <td className="px-3 py-2 tabular-nums">{d.attempts}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {d.delivered_at ? (
                        <span className="text-emerald-600">{d.response_status}</span>
                      ) : d.response_status ? (
                        <span className="text-rose-600">{d.response_status}</span>
                      ) : (
                        <span className="text-muted-foreground">pending</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {new Date(d.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <p className="font-semibold">{editing.id ? "Edit endpoint" : "New endpoint"}</p>
              <button
                onClick={() => setEditing(null)}
                className="grid size-7 place-items-center rounded-full hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="grid gap-3 p-5"
            >
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Label
                <input
                  required
                  value={editing.label}
                  onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                URL
                <input
                  required
                  type="url"
                  placeholder="https://…"
                  value={editing.url}
                  onChange={(e) => setEditing({ ...editing, url: e.target.value })}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Secret (HMAC-SHA256)
                <input
                  required
                  value={editing.secret}
                  onChange={(e) => setEditing({ ...editing, secret: e.target.value })}
                  className="rounded-md border border-border bg-background px-3 py-2 font-mono text-xs normal-case tracking-normal text-foreground"
                />
              </label>
              <fieldset className="rounded-xl border border-border/60 p-3">
                <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Events
                </legend>
                <div className="flex flex-wrap gap-2">
                  {EVENT_CHOICES.map((ev) => {
                    const on = editing.events.includes(ev);
                    return (
                      <button
                        key={ev}
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            events: on
                              ? editing.events.filter((x) => x !== ev)
                              : [...editing.events, ev],
                          })
                        }
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"}`}
                      >
                        {ev}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.active}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                />
                Active
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-full px-4 py-2 text-sm hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={save.isPending}
                  className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
