// Admin Alerts Inbox — server-side notification center. Feeds off
// public.admin_notifications (populated by triggers, background jobs, and
// the app for events like new orders, cancellations, refund requests,
// low stock, and support messages).
//
// Features: search, kind filter, unread-only toggle, mark read / mark all
// read, delete, and live realtime updates via Supabase channel.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  Search,
  Trash2,
  Check,
  CheckCheck,
  Filter,
  Loader2,
  Inbox,
  ShoppingBag,
  XCircle,
  RotateCcw,
  PackageMinus,
  MessageSquare,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/alerts")({
  component: AdminAlerts,
  head: () => ({
    meta: [{ title: "Alerts Inbox · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

type Alert = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  entity: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

const KINDS = [
  { value: "all", label: "All", icon: Inbox },
  { value: "order_new", label: "New orders", icon: ShoppingBag },
  { value: "order_cancelled", label: "Cancellations", icon: XCircle },
  { value: "refund_request", label: "Refund requests", icon: RotateCcw },
  { value: "low_stock", label: "Low stock", icon: PackageMinus },
  { value: "support_message", label: "Support messages", icon: MessageSquare },
  { value: "system", label: "System", icon: AlertTriangle },
] as const;

const KIND_ICON: Record<string, typeof Bell> = {
  order_new: ShoppingBag,
  order_cancelled: XCircle,
  refund_request: RotateCcw,
  low_stock: PackageMinus,
  support_message: MessageSquare,
  system: AlertTriangle,
};

function AdminAlerts() {
  const qc = useQueryClient();
  const [kind, setKind] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const q = useQuery({
    queryKey: ["admin-alerts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as Alert[];
    },
  });

  // Live: refresh whenever the table changes.
  useEffect(() => {
    const ch = supabase
      .channel("admin-alerts-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_notifications" },
        () => {
          qc.invalidateQueries({ queryKey: ["admin-alerts"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [qc]);

  const filtered = useMemo(() => {
    const list = q.data ?? [];
    const term = search.trim().toLowerCase();
    return list.filter((a) => {
      if (kind !== "all" && a.kind !== kind) return false;
      if (unreadOnly && a.read_at) return false;
      if (!term) return true;
      return (
        a.title?.toLowerCase().includes(term) ||
        a.body?.toLowerCase().includes(term) ||
        a.kind?.toLowerCase().includes(term)
      );
    });
  }, [q.data, kind, search, unreadOnly]);

  const unreadCount = useMemo(() => (q.data ?? []).filter((a) => !a.read_at).length, [q.data]);

  const markRead = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase
        .from("admin_notifications")
        .update({ read_at: new Date().toISOString() })
        .in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-alerts"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("admin_notifications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-alerts"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const clearRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("admin_notifications")
        .delete()
        .not("read_at", "is", null);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-alerts"] });
      toast.success("Cleared read alerts");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-3xl">Alerts Inbox</h2>
          <p className="text-sm text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"} · realtime feed
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              markRead.mutate((q.data ?? []).filter((a) => !a.read_at).map((a) => a.id))
            }
            disabled={unreadCount === 0 || markRead.isPending}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted/40 disabled:opacity-50"
          >
            <CheckCheck className="size-3.5" /> Mark all read
          </button>
          <button
            onClick={() => clearRead.mutate()}
            disabled={clearRead.isPending}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-destructive disabled:opacity-50"
          >
            <Trash2 className="size-3.5" /> Clear read
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, body, kind…"
            className="w-full rounded-full border border-border bg-background py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <label className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
          />
          Unread only
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1 overflow-x-auto rounded-full border border-border/60 bg-card p-1">
        <Filter className="ml-3 size-3.5 text-muted-foreground" />
        {KINDS.map((k) => {
          const Ic = k.icon;
          const active = kind === k.value;
          return (
            <button
              key={k.value}
              onClick={() => setKind(k.value)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Ic className="size-3" /> {k.label}
            </button>
          );
        })}
      </div>

      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-16 text-center">
          <Inbox className="mx-auto size-10 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">No alerts match this filter.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((a) => {
            const Ic = KIND_ICON[a.kind] ?? Bell;
            const unread = !a.read_at;
            const linkTo =
              a.entity === "orders" && a.entity_id ? `/admin/orders/${a.entity_id}` : null;
            return (
              <li
                key={a.id}
                className={`flex items-start gap-3 rounded-2xl border p-4 transition-colors ${unread ? "border-primary/40 bg-primary/5" : "border-border/60 bg-card"}`}
              >
                <span
                  className={`grid size-9 place-items-center rounded-full ${unread ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  <Ic className="size-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-foreground">{a.title}</p>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {a.kind.replace(/_/g, " ")}
                    </span>
                    {unread && (
                      <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary">
                        New
                      </span>
                    )}
                  </div>
                  {a.body && <p className="mt-1 text-sm text-muted-foreground">{a.body}</p>}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(a.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {linkTo && (
                    <Link
                      to="/admin/orders/$id"
                      params={{ id: a.entity_id! }}
                      search={{ q: "", page: 1, sortBy: "created_at", sortOrder: "desc", from: "", to: "", payment_status: "all", orderId: undefined }}
                      onClick={() => unread && markRead.mutate([a.id])}
                      className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground"
                    >
                      Open
                    </Link>
                  )}
                  {unread && (
                    <button
                      onClick={() => markRead.mutate([a.id])}
                      className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                    >
                      <Check className="size-3" /> Mark read
                    </button>
                  )}
                  <button
                    onClick={() => del.mutate(a.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3" /> Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
