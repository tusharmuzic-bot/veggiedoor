import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Bell,
  Bookmark,
  BookmarkPlus,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  LifeBuoy,
  List,
  Loader2,
  MailOpen,
  MousePointerClick,
  RefreshCw,
  Rows,
  Search,
  Send,
  Settings2,
  Square,
  SquareCheck,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";

export const Route = createFileRoute("/_authenticated/account/inbox")({
  component: InboxPage,
  head: () => ({
    meta: [{ title: "Notification inbox · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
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
  metadata: Record<string, unknown> | null;
};

type TimelineEvent = {
  id: string;
  event: string;
  attempts: number;
  response_status: number | null;
  response_body: string | null;
  delivered_at: string | null;
  next_retry_at: string | null;
  created_at: string;
};

type FailedAttempt = {
  delivery_id: string;
  event: string;
  attempts: number;
  response_status: number | null;
  response_body: string | null;
  next_retry_at: string | null;
  delivered_at: string | null;
  created_at: string;
};

const PAGE_SIZE = 25;
const SELECT_COLS =
  "id, campaign_id, title, body, image_url, category, channel, priority, cta_label, cta_link, sent_at, opened_at, clicked_at, dismissed_at, metadata";
const PRESETS_KEY = "veggiedoor.inbox.filter-presets.v1";

type FilterPreset = {
  id: string;
  name: string;
  status: StatusFilter;
  category: string;
  channel: string;
  dateFrom: string;
  dateTo: string;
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
  opened: { label: "Opened", className: "bg-sky-500/10 text-sky-600" },
  clicked: { label: "Clicked", className: "bg-emerald-500/10 text-emerald-600" },
  dismissed: { label: "Dismissed", className: "bg-muted text-muted-foreground" },
  ignored: { label: "Ignored", className: "bg-amber-500/10 text-amber-600" },
};

function InboxPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const [items, setItems] = useState<Delivery[] | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState<string>("all");
  const [channel, setChannel] = useState<string>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [timelines, setTimelines] = useState<Record<string, TimelineEvent[] | "loading">>({});
  const [resending, setResending] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [failed, setFailed] = useState<FailedAttempt[]>([]);
  const [presets, setPresets] = useState<FilterPreset[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(PRESETS_KEY) ?? "[]") as FilterPreset[];
    } catch {
      return [];
    }
  });
  const [timelineMode, setTimelineMode] = useState<Record<string, "grouped" | "detailed">>({});
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [typeQuick, setTypeQuick] = useState<string>("all");

  // Retry queue for failed mark-read / delete actions. When a network error
  // or RPC failure happens we roll back the optimistic UI, then surface a
  // small banner offering "Retry" so the user isn't left stuck.
  type RetryOp =
    | { id: string; kind: "mark_read"; ids: string[]; error: string }
    | { id: string; kind: "mark_unread"; ids: string[]; error: string }
    | { id: string; kind: "delete"; ids: string[]; error: string };
  const [retryQueue, setRetryQueue] = useState<RetryOp[]>([]);
  function pushRetry(op: Omit<RetryOp, "id">) {
    const id = crypto.randomUUID();
    setRetryQueue((q) => [{ ...op, id } as RetryOp, ...q].slice(0, 5));
  }
  function dropRetry(id: string) {
    setRetryQueue((q) => q.filter((op) => op.id !== id));
  }

  // Map quick-filter chip → substring match against category names.
  const TYPE_CHIPS: Array<{ id: string; label: string; match: (cat: string) => boolean }> = [
    { id: "all", label: "All types", match: () => true },
    { id: "order", label: "Orders", match: (c) => /order/i.test(c) && !/cancel|refund/i.test(c) },
    { id: "cancel", label: "Cancellations", match: (c) => /cancel/i.test(c) },
    { id: "refund", label: "Refunds", match: (c) => /refund/i.test(c) },
    { id: "stock", label: "Low stock", match: (c) => /stock|inventory/i.test(c) },
    { id: "support", label: "Support", match: (c) => /support|ticket|message/i.test(c) },
  ];

  function persistPresets(next: FilterPreset[]) {
    setPresets(next);
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }
  function saveCurrentPreset() {
    const name = window.prompt("Name this filter preset");
    if (!name || !name.trim()) return;
    const p: FilterPreset = {
      id: crypto.randomUUID(),
      name: name.trim(),
      status,
      category,
      channel,
      dateFrom,
      dateTo,
    };
    persistPresets([p, ...presets].slice(0, 12));
    toast.success(`Saved "${p.name}"`);
  }
  function applyPreset(p: FilterPreset) {
    setStatus(p.status);
    setCategory(p.category);
    setChannel(p.channel);
    setDateFrom(p.dateFrom);
    setDateTo(p.dateTo);
    toast.success(`Applied "${p.name}"`);
  }
  function deletePreset(id: string) {
    persistPresets(presets.filter((p) => p.id !== id));
  }

  // Initial page
  useEffect(() => {
    let alive = true;
    void supabase
      .from("notification_deliveries" as never)
      .select(SELECT_COLS)
      .eq("user_id", user.id)
      .order("sent_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) toast.error(error.message);
        const rows = (data as unknown as Delivery[] | null) ?? [];
        setItems(rows);
        setHasMore(rows.length === PAGE_SIZE);
      });
    return () => {
      alive = false;
    };
  }, [user.id]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || !items || items.length === 0) return;
    setLoadingMore(true);
    const last = items[items.length - 1];
    // Cursor: rows strictly older than (sent_at, id) desc pair.
    const { data, error } = await supabase
      .from("notification_deliveries" as never)
      .select(SELECT_COLS)
      .eq("user_id", user.id)
      .or(`sent_at.lt.${last.sent_at},and(sent_at.eq.${last.sent_at},id.lt.${last.id})`)
      .order("sent_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE);
    setLoadingMore(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const rows = (data as unknown as Delivery[] | null) ?? [];
    setItems((cur) => {
      const seen = new Set((cur ?? []).map((r) => r.id));
      return [...(cur ?? []), ...rows.filter((r) => !seen.has(r.id))];
    });
    setHasMore(rows.length === PAGE_SIZE);
  }, [loadingMore, hasMore, items, user.id]);

  // Infinite scroll sentinel
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore]);

  // Realtime: subscribe to my deliveries + timeline webhook attempts.
  useEffect(() => {
    const ch = supabase
      .channel(`inbox:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notification_deliveries",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as unknown as Delivery;
          setItems((cur) =>
            cur && cur.some((x) => x.id === row.id) ? cur : [row, ...(cur ?? [])],
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notification_deliveries",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as unknown as Delivery;
          setItems((cur) => cur?.map((x) => (x.id === row.id ? { ...x, ...row } : x)) ?? null);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "notification_deliveries",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const oldRow = payload.old as { id?: string } | null;
          if (!oldRow?.id) return;
          setItems((cur) => cur?.filter((x) => x.id !== oldRow.id) ?? null);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notification_webhook_deliveries" },
        (payload) => {
          const row = (payload.new ?? payload.old) as { payload?: { delivery_id?: string } } | null;
          const did = row?.payload?.delivery_id;
          if (!did) return;
          // Refresh timeline for this delivery if we've loaded it before.
          setTimelines((cur) => {
            if (!(did in cur)) return cur;
            void loadTimeline(did, true);
            return cur;
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [user.id]);

  // Load failed provider deliveries for the currently loaded items.
  useEffect(() => {
    if (!items || items.length === 0) {
      setFailed([]);
      return;
    }
    const ids = items.map((i) => i.id);
    let alive = true;
    void supabase
      .from("notification_webhook_deliveries" as never)
      .select(
        "id, event, attempts, response_status, response_body, delivered_at, next_retry_at, created_at, payload",
      )
      .in("payload->>delivery_id", ids)
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          console.warn("[inbox] failed alerts", error.message);
          return;
        }
        const rows = (data ?? []) as unknown as Array<
          TimelineEvent & { payload: { delivery_id?: string } }
        >;
        const latest = new Map<string, FailedAttempt>();
        for (const r of rows) {
          const did = r.payload?.delivery_id;
          if (!did) continue;
          if (latest.has(did)) continue;
          const stalled = !r.delivered_at && r.attempts >= 3;
          const failedStatus =
            !!r.response_status && (r.response_status < 200 || r.response_status >= 400);
          if (failedStatus || stalled) {
            latest.set(did, {
              delivery_id: did,
              event: r.event,
              attempts: r.attempts,
              response_status: r.response_status,
              response_body: r.response_body,
              next_retry_at: r.next_retry_at,
              delivered_at: r.delivered_at,
              created_at: r.created_at,
            });
          }
        }
        setFailed(Array.from(latest.values()));
      });
    return () => {
      alive = false;
    };
  }, [items]);

  async function loadTimeline(deliveryId: string, silent = false) {
    if (!silent) setTimelines((cur) => ({ ...cur, [deliveryId]: "loading" }));
    const { data, error } = await supabase
      .from("notification_webhook_deliveries" as never)
      .select(
        "id, event, attempts, response_status, response_body, delivered_at, next_retry_at, created_at",
      )
      .eq("payload->>delivery_id", deliveryId)
      .order("created_at", { ascending: true });
    if (error) {
      toast.error(error.message);
      setTimelines((cur) => ({ ...cur, [deliveryId]: [] }));
      return;
    }
    setTimelines((cur) => ({ ...cur, [deliveryId]: (data as unknown as TimelineEvent[]) ?? [] }));
  }

  function toggleTimeline(id: string) {
    const next = expanded === id ? null : id;
    setExpanded(next);
    if (next && !(next in timelines)) void loadTimeline(next);
  }

  async function resend(id: string) {
    setResending(id);
    const { error } = await supabase.rpc("resend_delivery" as never, { _id: id } as never);
    setResending(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Resent — check the top of your inbox");
  }

  async function markUnread(id: string) {
    const before = items;
    setItems(
      (cur) =>
        cur?.map((x) =>
          x.id === id ? { ...x, opened_at: null, clicked_at: null, dismissed_at: null } : x,
        ) ?? null,
    );
    const { error } = await supabase.rpc("mark_delivery_unread" as never, { _id: id } as never);
    if (error) {
      setItems(before);
      toast.error(error.message);
    }
  }

  async function bulkMarkUnread() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    setBulkBusy(true);
    setItems(
      (cur) =>
        cur?.map((x) =>
          ids.includes(x.id) ? { ...x, opened_at: null, clicked_at: null, dismissed_at: null } : x,
        ) ?? null,
    );
    await Promise.all(
      ids.map((id) => supabase.rpc("mark_delivery_unread" as never, { _id: id } as never)),
    );
    setBulkBusy(false);
    toast.success(`Marked ${ids.length} as unread`);
    setSelected(new Set());
  }

  function contactSupportLink(all: FailedAttempt[]) {
    const top = all.slice(0, 10);
    const idList = top.map((f) => f.delivery_id).join(", ");
    const worst = top.reduce<FailedAttempt | null>((w, c) => {
      if (!w) return c;
      const cScore =
        (c.response_status ?? 0) >= 500
          ? 3
          : (c.response_status ?? 0) >= 400
            ? 2
            : c.attempts >= 3
              ? 1
              : 0;
      const wScore =
        (w.response_status ?? 0) >= 500
          ? 3
          : (w.response_status ?? 0) >= 400
            ? 2
            : w.attempts >= 3
              ? 1
              : 0;
      return cScore > wScore ? c : w;
    }, null);
    const err = worst?.response_body
      ? worst.response_body.slice(0, 240)
      : `HTTP ${worst?.response_status ?? "timeout"} on event "${worst?.event ?? "delivered"}"`;
    const retry = worst?.next_retry_at
      ? new Date(worst.next_retry_at).toLocaleString()
      : "retries exhausted";
    const lines = [
      `Hi VeggieDoor support,`,
      ``,
      `${all.length} of my notifications failed to deliver. Please investigate.`,
      ``,
      `Affected notification ids (${top.length}${all.length > top.length ? ` of ${all.length}` : ""}):`,
      idList,
      ``,
      `Latest provider error: ${err}`,
      `Attempts so far: ${worst?.attempts ?? "?"}`,
      `Next retry: ${retry}`,
      ``,
      `Account: ${user.email ?? user.id}`,
    ];
    return {
      to: "/contact" as const,
      search: { subject: "Order support", message: lines.join("\n") },
    };
  }

  const categories = useMemo(() => {
    const s = new Set<string>();
    (items ?? []).forEach((d) => s.add(d.category));
    return ["all", ...Array.from(s).sort()];
  }, [items]);
  const channels = useMemo(() => {
    const s = new Set<string>();
    (items ?? []).forEach((d) => {
      if (d.channel) s.add(d.channel);
    });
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

  const filteredWithDates = useMemo(() => {
    const fromTs = dateFrom ? new Date(dateFrom).getTime() : -Infinity;
    const toTs = dateTo ? new Date(dateTo).getTime() + 24 * 60 * 60 * 1000 : Infinity;
    const q = searchQuery.trim().toLowerCase();
    const chip = TYPE_CHIPS.find((c) => c.id === typeQuick) ?? TYPE_CHIPS[0];
    return filtered.filter((d) => {
      const t = new Date(d.sent_at).getTime();
      if (t < fromTs || t >= toTs) return false;
      if (!chip.match(d.category)) return false;
      if (q) {
        const hay = `${d.title} ${d.body ?? ""} ${d.category} ${d.cta_label ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, dateFrom, dateTo, searchQuery, typeQuick]);

  const visibleIds = useMemo(() => filteredWithDates.map((d) => d.id), [filteredWithDates]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));

  function exportCsv() {
    const rows = filteredWithDates;
    if (rows.length === 0) {
      toast.error("Nothing to export with current filters");
      return;
    }
    const header = [
      "id",
      "sent_at",
      "status",
      "category",
      "channel",
      "priority",
      "title",
      "body",
      "cta_label",
      "cta_link",
      "opened_at",
      "clicked_at",
      "dismissed_at",
      "campaign_id",
    ];
    const escape = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [header.join(",")];
    for (const d of rows) {
      lines.push(
        [
          d.id,
          d.sent_at,
          statusOf(d),
          d.category,
          d.channel ?? "in_app",
          d.priority,
          d.title,
          d.body ?? "",
          d.cta_label ?? "",
          d.cta_link ?? "",
          d.opened_at ?? "",
          d.clicked_at ?? "",
          d.dismissed_at ?? "",
          d.campaign_id ?? "",
        ]
          .map(escape)
          .join(","),
      );
    }
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `veggiedoor-inbox-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(`Exported ${rows.length} row${rows.length === 1 ? "" : "s"}`);
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = {
      all: items?.length ?? 0,
      unread: 0,
      opened: 0,
      clicked: 0,
      dismissed: 0,
      ignored: 0,
    };
    (items ?? []).forEach((d) => {
      const st = statusOf(d);
      if (st === "delivered") c.unread += 1;
      else if (st in c) c[st] += 1;
    });
    return c;
  }, [items]);

  async function mark(id: string, next: "opened" | "clicked" | "dismissed") {
    const before = items;
    setItems(
      (cur) =>
        cur?.map((x) => {
          if (x.id !== id) return x;
          const now = new Date().toISOString();
          if (next === "opened") return { ...x, opened_at: x.opened_at ?? now };
          if (next === "clicked")
            return { ...x, opened_at: x.opened_at ?? now, clicked_at: x.clicked_at ?? now };
          return { ...x, dismissed_at: x.dismissed_at ?? now };
        }) ?? null,
    );
    const { error } = await supabase.rpc(
      "mark_delivery_status" as never,
      { _id: id, _status: next } as never,
    );
    if (error) {
      setItems(before);
      toast.error(error.message);
      if (next === "opened") pushRetry({ kind: "mark_read", ids: [id], error: error.message });
    }
  }

  async function markAllRead() {
    const unread = (items ?? []).filter((d) => statusOf(d) === "delivered").map((d) => d.id);
    if (unread.length === 0) return;
    const now = new Date().toISOString();
    setItems(
      (cur) =>
        cur?.map((x) => (unread.includes(x.id) ? { ...x, opened_at: x.opened_at ?? now } : x)) ??
        null,
    );
    await Promise.all(
      unread.map((id) =>
        supabase.rpc("mark_delivery_status" as never, { _id: id, _status: "opened" } as never),
      ),
    );
    toast.success(`Marked ${unread.length} as read`);
  }

  async function bulkMarkRead() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    setBulkBusy(true);
    const now = new Date().toISOString();
    setItems(
      (cur) =>
        cur?.map((x) => (ids.includes(x.id) ? { ...x, opened_at: x.opened_at ?? now } : x)) ?? null,
    );
    const results = await Promise.all(
      ids.map((id) =>
        supabase.rpc("mark_delivery_status" as never, { _id: id, _status: "opened" } as never),
      ),
    );
    const failed = ids.filter((_, i) => (results[i] as { error?: unknown }).error);
    setBulkBusy(false);
    if (failed.length > 0) {
      const firstErr = (
        results.find((r) => (r as { error?: { message: string } }).error) as {
          error: { message: string };
        }
      ).error.message;
      toast.error(`${failed.length} could not be marked read`);
      pushRetry({ kind: "mark_read", ids: failed, error: firstErr });
    } else {
      toast.success(`Marked ${ids.length} as read`);
    }
    setSelected(new Set());
  }

  async function bulkDismiss() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    setBulkBusy(true);
    const now = new Date().toISOString();
    setItems(
      (cur) =>
        cur?.map((x) => (ids.includes(x.id) ? { ...x, dismissed_at: x.dismissed_at ?? now } : x)) ??
        null,
    );
    await Promise.all(
      ids.map((id) =>
        supabase.rpc("mark_delivery_status" as never, { _id: id, _status: "dismissed" } as never),
      ),
    );
    setBulkBusy(false);
    toast.success(`Dismissed ${ids.length}`);
    setSelected(new Set());
  }

  async function bulkDelete() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `Permanently delete ${ids.length} notification${ids.length === 1 ? "" : "s"}? This cannot be undone.`,
      )
    )
      return;
    setBulkBusy(true);
    const before = items;
    setItems((cur) => cur?.filter((x) => !ids.includes(x.id)) ?? null);
    const { error } = await supabase
      .from("notification_deliveries" as never)
      .delete()
      .in("id", ids);
    setBulkBusy(false);
    if (error) {
      setItems(before);
      toast.error(error.message);
      pushRetry({ kind: "delete", ids, error: error.message });
      return;
    }
    toast.success(`Deleted ${ids.length}`);
    setSelected(new Set());
  }

  async function retryOp(op: RetryOp) {
    if (op.kind === "delete") {
      const before = items;
      setItems((cur) => cur?.filter((x) => !op.ids.includes(x.id)) ?? null);
      const { error } = await supabase
        .from("notification_deliveries" as never)
        .delete()
        .in("id", op.ids);
      if (error) {
        setItems(before);
        toast.error(error.message);
        return;
      }
      dropRetry(op.id);
      toast.success(`Deleted ${op.ids.length}`);
      return;
    }
    const status = op.kind === "mark_read" ? "opened" : null;
    const now = new Date().toISOString();
    const before = items;
    setItems(
      (cur) =>
        cur?.map((x) => {
          if (!op.ids.includes(x.id)) return x;
          if (op.kind === "mark_read") return { ...x, opened_at: x.opened_at ?? now };
          return { ...x, opened_at: null, clicked_at: null, dismissed_at: null };
        }) ?? null,
    );
    const results = await Promise.all(
      op.ids.map((id) =>
        status
          ? supabase.rpc("mark_delivery_status" as never, { _id: id, _status: status } as never)
          : supabase.rpc("mark_delivery_unread" as never, { _id: id } as never),
      ),
    );
    const firstErr = results.find((r) => (r as { error?: { message: string } | null }).error);
    if (firstErr) {
      setItems(before);
      const msg = (firstErr as { error: { message: string } }).error.message;
      toast.error(msg);
      return;
    }
    dropRetry(op.id);
    toast.success("Retried successfully");
  }

  function toggleSelect(id: string) {
    setSelected((cur) => {
      const n = new Set(cur);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function toggleSelectAllVisible(ids: string[]) {
    setSelected((cur) => {
      const allIn = ids.length > 0 && ids.every((id) => cur.has(id));
      const n = new Set(cur);
      if (allIn) ids.forEach((id) => n.delete(id));
      else ids.forEach((id) => n.add(id));
      return n;
    });
  }

  function toggleTimelineMode(id: string) {
    setTimelineMode((cur) => ({
      ...cur,
      [id]: (cur[id] ?? "grouped") === "grouped" ? "detailed" : "grouped",
    }));
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-10">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Inbox</p>
            <h1 className="mt-1 font-serif text-4xl">Your notifications</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              All notifications delivered to you, with real-time status. Adjust which topics reach
              you in preferences.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              <Download className="size-3.5" /> Export CSV
            </button>
            <Link
              to="/account/notifications"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Settings2 className="size-3.5" /> Preferences
            </Link>
          </div>
        </header>

        {failed.length > 0 && (
          <div className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
            <div className="flex flex-wrap items-start gap-3">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-red-600" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-red-700 dark:text-red-400">
                  {failed.length} provider delivery attempt{failed.length === 1 ? "" : "s"} need
                  attention
                </p>
                <p className="mt-0.5 text-xs text-red-700/80 dark:text-red-400/80">
                  Some notification webhooks returned an error or are still retrying. Expand a
                  notification to view its timeline.
                </p>
                <ul className="mt-2 space-y-1">
                  {failed.slice(0, 3).map((f) => {
                    const item = items?.find((i) => i.id === f.delivery_id);
                    return (
                      <li key={f.delivery_id} className="flex items-center gap-2 text-xs">
                        <span className="rounded bg-red-500/10 px-1.5 py-0.5 font-mono text-[10px] text-red-700">
                          {f.response_status ?? "timeout"}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-red-700/90 dark:text-red-400/90">
                          {item ? item.title : f.delivery_id.slice(0, 8)} · attempt {f.attempts}
                          {f.next_retry_at
                            ? ` · next retry ${new Date(f.next_retry_at).toLocaleTimeString()}`
                            : " · retries exhausted"}
                        </span>
                        {item && (
                          <button
                            onClick={() => {
                              setExpanded(f.delivery_id);
                              void loadTimeline(f.delivery_id);
                            }}
                            className="shrink-0 rounded-full border border-red-500/30 px-2 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-500/10"
                          >
                            View
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <button
                onClick={() => {
                  const args = contactSupportLink(failed);
                  void navigate(args);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                <LifeBuoy className="size-3.5" /> Contact support
              </button>
            </div>
          </div>
        )}

        {/* Status pills */}
        <div className="mb-3 flex flex-wrap gap-1.5"></div>
        {retryQueue.length > 0 && (
          <div className="mb-3 space-y-1.5" data-testid="retry-queue">
            {retryQueue.map((op) => (
              <div
                key={op.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs"
                data-testid="retry-item"
                data-retry-kind={op.kind}
              >
                <AlertTriangle className="size-4 text-amber-600" />
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-amber-700 dark:text-amber-400 capitalize">
                    {op.kind.replace(/_/g, " ")}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    failed for {op.ids.length} notification{op.ids.length === 1 ? "" : "s"} —{" "}
                    {op.error}
                  </span>
                </span>
                <button
                  onClick={() => void retryOp(op)}
                  data-testid="retry-btn"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700"
                >
                  <RefreshCw className="size-3" /> Retry
                </button>
                <button
                  onClick={() => dropRetry(op.id)}
                  aria-label="Dismiss retry"
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(["all", "unread", "opened", "clicked", "dismissed", "ignored"] as StatusFilter[]).map(
            (s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold capitalize ${status === s ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}
              >
                {s} <span className="tabular-nums opacity-70">{counts[s] ?? 0}</span>
              </button>
            ),
          )}
        </div>

        {/* Search + quick type chips */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, body, category…"
              aria-label="Search notifications"
              className="w-full rounded-full border border-border bg-background pl-9 pr-9 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {TYPE_CHIPS.map((chip) => (
            <button
              key={chip.id}
              onClick={() => setTypeQuick(chip.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${typeQuick === chip.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Category + channel + date filters */}
        <div className="mb-4 grid gap-2 sm:grid-cols-4">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Channel
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
            >
              {channels.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            From
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            To
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
            />
          </label>
        </div>

        {/* Saved filter presets */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            <Bookmark className="size-3" /> Presets
          </span>
          {presets.length === 0 && (
            <span className="text-[11px] text-muted-foreground">
              Save the current filter set for one-click re-apply.
            </span>
          )}
          {presets.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background pl-3 pr-1 py-0.5 text-[11px] font-semibold"
            >
              <button onClick={() => applyPreset(p)} className="hover:text-primary">
                {p.name}
              </button>
              <button
                onClick={() => deletePreset(p.id)}
                aria-label={`Delete preset ${p.name}`}
                className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <button
            onClick={saveCurrentPreset}
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground hover:bg-muted"
          >
            <BookmarkPlus className="size-3" /> Save current
          </button>
        </div>

        {filteredWithDates.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3 py-2">
            <button
              onClick={() => toggleSelectAllVisible(visibleIds)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted"
            >
              {allVisibleSelected ? (
                <SquareCheck className="size-3.5 text-primary" />
              ) : (
                <Square className="size-3.5" />
              )}
              {allVisibleSelected ? "Unselect all" : "Select all visible"}
            </button>
            <span className="text-xs text-muted-foreground">{selected.size} selected</span>
            <div className="ml-auto flex flex-wrap gap-2">
              <button
                onClick={bulkMarkRead}
                disabled={selected.size === 0 || bulkBusy}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground disabled:opacity-40"
              >
                {bulkBusy ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <MailOpen className="size-3.5" />
                )}{" "}
                Mark read
              </button>
              <button
                onClick={bulkMarkUnread}
                disabled={selected.size === 0 || bulkBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted disabled:opacity-40"
              >
                <Bell className="size-3.5" /> Mark unread
              </button>
              <button
                onClick={bulkDismiss}
                disabled={selected.size === 0 || bulkBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted disabled:opacity-40"
              >
                <X className="size-3.5" /> Dismiss
              </button>
              <button
                onClick={bulkDelete}
                disabled={selected.size === 0 || bulkBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 bg-background px-3 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-40"
                data-testid="bulk-delete"
              >
                <Trash2 className="size-3.5" /> Delete
              </button>
              {selected.size > 0 && (
                <button
                  onClick={() => setSelected(new Set())}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        {items === null ? (
          <div className="grid place-items-center p-16">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : filteredWithDates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 p-12 text-center">
            <Bell className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-serif text-lg">Nothing here</p>
            <p className="text-sm text-muted-foreground">No notifications match this filter.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {filteredWithDates.map((d) => {
              const st = statusOf(d);
              const meta = STATUS_META[st];
              const unread = st === "delivered";
              const isOpen = expanded === d.id;
              const tl = timelines[d.id];
              const resendOf =
                d.metadata && typeof d.metadata === "object" && "resend_of" in d.metadata
                  ? String((d.metadata as Record<string, unknown>).resend_of)
                  : null;
              const isSelected = selected.has(d.id);
              return (
                <li
                  key={d.id}
                  className={`overflow-hidden rounded-2xl border p-4 ${unread ? "border-primary/40 bg-primary/5" : "border-border/60 bg-card"}`}
                >
                  <div className="flex gap-4">
                    <button
                      onClick={() => toggleSelect(d.id)}
                      aria-label={isSelected ? "Unselect notification" : "Select notification"}
                      className="mt-1 shrink-0 rounded-md p-0.5 text-muted-foreground hover:text-foreground"
                    >
                      {isSelected ? (
                        <SquareCheck className="size-5 text-primary" />
                      ) : (
                        <Square className="size-5" />
                      )}
                    </button>
                    {d.image_url ? (
                      <img
                        src={d.image_url}
                        alt=""
                        className="size-14 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="grid size-14 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <Bell className="size-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                          {d.category}
                        </span>
                        {d.channel && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                            {d.channel}
                          </span>
                        )}
                        {resendOf && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                            Resent
                          </span>
                        )}
                        <span className="ml-auto text-[11px] text-muted-foreground">
                          {new Date(d.sent_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1.5 font-semibold text-foreground">{d.title}</p>
                      {d.body && <p className="mt-0.5 text-sm text-muted-foreground">{d.body}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {d.cta_link && (
                          <Link
                            to={d.cta_link.startsWith("/") ? d.cta_link : "/"}
                            onClick={() => mark(d.id, "clicked")}
                            className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground"
                          >
                            <ExternalLink className="size-3" /> {d.cta_label ?? "Open"}
                          </Link>
                        )}
                        {!d.opened_at && (
                          <button
                            onClick={() => mark(d.id, "opened")}
                            className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted"
                          >
                            <MailOpen className="size-3" /> Mark read
                          </button>
                        )}
                        {!d.clicked_at && d.cta_link && (
                          <button
                            onClick={() => mark(d.id, "clicked")}
                            className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted"
                          >
                            <MousePointerClick className="size-3" /> Mark clicked
                          </button>
                        )}
                        {!d.dismissed_at && (
                          <button
                            onClick={() => mark(d.id, "dismissed")}
                            className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted"
                          >
                            <X className="size-3" /> Dismiss
                          </button>
                        )}
                        {(d.opened_at || d.clicked_at || d.dismissed_at) && (
                          <button
                            onClick={() => markUnread(d.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted"
                          >
                            <Bell className="size-3" /> Mark unread
                          </button>
                        )}
                        <button
                          onClick={() => resend(d.id)}
                          disabled={resending === d.id}
                          className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50"
                        >
                          {resending === d.id ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <Send className="size-3" />
                          )}{" "}
                          Resend
                        </button>
                        <button
                          onClick={() => toggleTimeline(d.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted"
                        >
                          {isOpen ? (
                            <ChevronUp className="size-3" />
                          ) : (
                            <ChevronDown className="size-3" />
                          )}{" "}
                          Timeline
                        </button>
                        {(d.opened_at || d.clicked_at || d.dismissed_at) && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-transparent px-3 py-1 text-[11px] font-semibold text-muted-foreground">
                            <Check className="size-3 text-emerald-600" /> Recorded
                          </span>
                        )}
                      </div>
                      {isOpen && (
                        <div className="mt-3 rounded-xl border border-border/60 bg-background/50 p-3">
                          <div className="mb-2 flex items-center gap-2">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                              Delivery timeline
                            </p>
                            <div className="ml-auto inline-flex rounded-full border border-border bg-background p-0.5 text-[10px] font-semibold">
                              <button
                                onClick={() => toggleTimelineMode(d.id)}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${(timelineMode[d.id] ?? "grouped") === "grouped" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                              >
                                <Rows className="size-3" /> Grouped
                              </button>
                              <button
                                onClick={() => toggleTimelineMode(d.id)}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${(timelineMode[d.id] ?? "grouped") === "detailed" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                              >
                                <List className="size-3" /> Detailed
                              </button>
                            </div>
                          </div>
                          <TimelineView
                            delivery={d}
                            events={tl}
                            mode={timelineMode[d.id] ?? "grouped"}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {items && items.length > 0 && (
          <div ref={sentinelRef} className="mt-4 grid place-items-center py-6">
            {loadingMore ? (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            ) : hasMore ? (
              <button
                onClick={() => void loadMore()}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
              >
                Load older
              </button>
            ) : (
              <p className="text-xs text-muted-foreground">You've reached the beginning.</p>
            )}
          </div>
        )}

        <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Trash2 className="size-3.5" /> Old dismissed and ignored items are kept for 90 days for
          your records.
        </p>
      </main>
      <Footer />
    </div>
  );
}

function TimelineView({
  delivery,
  events,
  mode = "grouped",
}: {
  delivery: Delivery;
  events: TimelineEvent[] | "loading" | undefined;
  mode?: "grouped" | "detailed";
}) {
  if (events === "loading")
    return (
      <div className="grid place-items-center py-4">
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      </div>
    );
  const webhook = Array.isArray(events) ? events : [];
  const recipientChannel = delivery.channel ?? "in_app";

  // Final outcome summary based on intrinsic recipient events.
  let finalLabel = "Delivered";
  let finalTone = "bg-primary/10 text-primary";
  let FinalIcon: ReactNode = <Zap className="size-3.5" />;
  if (delivery.dismissed_at) {
    finalLabel = "Dismissed";
    finalTone = "bg-muted text-muted-foreground";
    FinalIcon = <X className="size-3.5" />;
  } else if (delivery.clicked_at) {
    finalLabel = "Clicked";
    finalTone = "bg-emerald-500/10 text-emerald-600";
    FinalIcon = <MousePointerClick className="size-3.5" />;
  } else if (delivery.opened_at) {
    finalLabel = "Opened";
    finalTone = "bg-sky-500/10 text-sky-600";
    FinalIcon = <MailOpen className="size-3.5" />;
  }

  // Recipient channel intrinsic events.
  const intrinsic: Array<{ at: string; label: string; icon: ReactNode; tone: string }> = [
    {
      at: delivery.sent_at,
      label: "Queued",
      icon: <Zap className="size-3" />,
      tone: "text-primary",
    },
  ];
  if (delivery.opened_at)
    intrinsic.push({
      at: delivery.opened_at,
      label: "Opened by recipient",
      icon: <MailOpen className="size-3" />,
      tone: "text-sky-600",
    });
  if (delivery.clicked_at)
    intrinsic.push({
      at: delivery.clicked_at,
      label: "CTA clicked",
      icon: <MousePointerClick className="size-3" />,
      tone: "text-emerald-600",
    });
  if (delivery.dismissed_at)
    intrinsic.push({
      at: delivery.dismissed_at,
      label: "Dismissed",
      icon: <X className="size-3" />,
      tone: "text-muted-foreground",
    });
  intrinsic.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  // Group webhook attempts by event type (delivered/opened/clicked/dismissed).
  const byEvent = new Map<string, TimelineEvent[]>();
  for (const e of webhook) {
    const list = byEvent.get(e.event) ?? [];
    list.push(e);
    byEvent.set(e.event, list);
  }
  for (const list of byEvent.values())
    list.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const webhookOk = webhook.some(
    (e) =>
      !!e.delivered_at ||
      (e.response_status && e.response_status >= 200 && e.response_status < 300),
  );
  const webhookFail = webhook.some(
    (e) => !!e.response_status && (e.response_status < 200 || e.response_status >= 400),
  );

  // Detailed mode: one chronological, flat list of every attempt + recipient event.
  if (mode === "detailed") {
    type Row = {
      at: string;
      kind: "recipient" | "webhook";
      label: string;
      sub?: string;
      error?: string;
      tone: string;
      icon: ReactNode;
    };
    const rows: Row[] = [
      ...intrinsic.map((x) => ({
        at: x.at,
        kind: "recipient" as const,
        label: `Recipient · ${x.label}`,
        sub: recipientChannel,
        tone: x.tone,
        icon: x.icon,
      })),
      ...webhook.map((e) => {
        const ok =
          !!e.delivered_at ||
          (e.response_status && e.response_status >= 200 && e.response_status < 300);
        const bad = !!e.response_status && !ok;
        return {
          at: e.created_at,
          kind: "webhook" as const,
          label: `Webhook · ${e.event} · attempt ${e.attempts}`,
          sub: `HTTP ${e.response_status ?? "pending"}${e.delivered_at ? ` · delivered ${new Date(e.delivered_at).toLocaleTimeString()}` : e.next_retry_at ? ` · next retry ${new Date(e.next_retry_at).toLocaleTimeString()}` : ""}`,
          error: bad && e.response_body ? e.response_body.slice(0, 240) : undefined,
          tone: ok ? "text-emerald-600" : bad ? "text-red-600" : "text-muted-foreground",
          icon: ok ? (
            <Check className="size-3" />
          ) : bad ? (
            <RefreshCw className="size-3" />
          ) : (
            <Clock className="size-3" />
          ),
        };
      }),
    ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    return (
      <ol className="space-y-1.5">
        {rows.map((r, i) => (
          <li key={i} className="flex items-start gap-2 text-xs">
            <span
              className={`mt-0.5 grid size-5 place-items-center rounded-full bg-muted ${r.tone}`}
            >
              {r.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground">{r.label}</p>
              <p className="text-muted-foreground">
                {new Date(r.at).toLocaleString()}
                {r.sub ? ` · ${r.sub}` : ""}
              </p>
              {r.error && <p className="mt-0.5 text-[11px] text-red-600">Error: {r.error}</p>}
            </div>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div>
      {/* Final outcome summary */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-lg bg-muted/40 p-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold ${finalTone}`}
        >
          {FinalIcon} Final: {finalLabel}
        </span>
        {delivery.opened_at && (
          <span className="rounded-full bg-sky-500/10 px-2 py-1 text-[10px] font-semibold text-sky-600">
            Opened {new Date(delivery.opened_at).toLocaleTimeString()}
          </span>
        )}
        {delivery.clicked_at && (
          <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-600">
            Clicked {new Date(delivery.clicked_at).toLocaleTimeString()}
          </span>
        )}
        {webhook.length > 0 && (
          <span
            className={`ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${webhookFail && !webhookOk ? "bg-red-500/10 text-red-600" : webhookOk ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}
          >
            {webhookFail && !webhookOk ? (
              <AlertTriangle className="size-3" />
            ) : (
              <Check className="size-3" />
            )}
            Webhooks: {webhook.length} attempt{webhook.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {/* Recipient channel group */}
      <ChannelGroup title={`Recipient · ${recipientChannel}`} tone="bg-primary/10 text-primary">
        <ol className="space-y-1.5">
          {intrinsic.map((x, i) => (
            <li key={i} className="flex items-start gap-2 text-xs">
              <span
                className={`mt-0.5 grid size-5 place-items-center rounded-full bg-muted ${x.tone}`}
              >
                {x.icon}
              </span>
              <div className="flex-1">
                <p className="font-semibold text-foreground">{x.label}</p>
                <p className="text-muted-foreground">{new Date(x.at).toLocaleString()}</p>
              </div>
            </li>
          ))}
        </ol>
      </ChannelGroup>

      {/* Webhook subscriber groups */}
      {byEvent.size > 0 ? (
        <div className="mt-3 space-y-3">
          {Array.from(byEvent.entries()).map(([evt, list]) => {
            const okCount = list.filter(
              (e) =>
                !!e.delivered_at ||
                (e.response_status && e.response_status >= 200 && e.response_status < 300),
            ).length;
            const failCount = list.filter(
              (e) => !!e.response_status && (e.response_status < 200 || e.response_status >= 400),
            ).length;
            const summary =
              failCount > 0 && okCount === 0 ? "failed" : okCount > 0 ? "delivered" : "pending";
            const summaryTone =
              summary === "delivered"
                ? "bg-emerald-500/10 text-emerald-600"
                : summary === "failed"
                  ? "bg-red-500/10 text-red-600"
                  : "bg-muted text-muted-foreground";
            return (
              <ChannelGroup
                key={evt}
                title={`Webhook · ${evt}`}
                tone="bg-muted text-muted-foreground"
                right={
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${summaryTone}`}
                  >
                    {summary} · {list.length} attempt{list.length === 1 ? "" : "s"}
                  </span>
                }
              >
                <ol className="space-y-1.5">
                  {list.map((e) => {
                    const ok =
                      !!e.delivered_at ||
                      (e.response_status && e.response_status >= 200 && e.response_status < 300);
                    const bad = !!e.response_status && !ok;
                    return (
                      <li key={e.id} className="flex items-start gap-2 text-xs">
                        <span
                          className={`mt-0.5 grid size-5 place-items-center rounded-full ${ok ? "bg-emerald-500/10 text-emerald-600" : bad ? "bg-red-500/10 text-red-600" : "bg-muted text-muted-foreground"}`}
                        >
                          {ok ? (
                            <Check className="size-3" />
                          ) : bad ? (
                            <RefreshCw className="size-3" />
                          ) : (
                            <Clock className="size-3" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-foreground">
                            Attempt {e.attempts}
                            <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                              {e.response_status ?? "pending"}
                            </span>
                          </p>
                          <p className="text-muted-foreground">
                            {new Date(e.created_at).toLocaleString()}
                            {e.delivered_at
                              ? ` · delivered ${new Date(e.delivered_at).toLocaleTimeString()}`
                              : e.next_retry_at
                                ? ` · next retry ${new Date(e.next_retry_at).toLocaleTimeString()}`
                                : ""}
                          </p>
                          {bad && e.response_body && (
                            <p className="mt-0.5 text-[11px] text-red-600">
                              Error: {e.response_body.slice(0, 160)}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </ChannelGroup>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function ChannelGroup({
  title,
  tone,
  right,
  children,
}: {
  title: string;
  tone: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border/40 bg-background/60 p-2.5">
      <div className="mb-2 flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${tone}`}
        >
          {title}
        </span>
        {right && <span className="ml-auto">{right}</span>}
      </div>
      {children}
    </div>
  );
}
