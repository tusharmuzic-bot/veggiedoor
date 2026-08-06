import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bell, Check, Trash2, Bookmark, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { playSfx } from "@/lib/sfx";

/**
 * Customer-facing notification center. Reads from `notification_deliveries`
 * (per-user, admin-authored campaigns + order-status auto pings). Realtime
 * INSERT subscription fires a bottom-right toast + bell bump whenever a new
 * delivery arrives. Bell dropdown supports category filter, mark-read,
 * save/pin, delete, and a deep-link CTA routed via TanStack Router.
 */

type Delivery = {
  id: string;
  campaign_id: string | null;
  title: string;
  body: string | null;
  image_url: string | null;
  icon: string | null;
  category: string;
  priority: string;
  cta_label: string | null;
  cta_link: string | null;
  sent_at: string;
  opened_at: string | null;
  clicked_at: string | null;
  dismissed_at: string | null;
  saved: boolean;
};

const CAT_LABELS: Record<string, string> = {
  flash_sale: "Flash sale",
  discount: "Discount",
  coupon: "Coupon",
  new_product: "New product",
  limited_stock: "Limited stock",
  back_in_stock: "Back in stock",
  delivery_update: "Delivery",
  order_update: "Order",
  recipe: "Recipe",
  blog: "Blog",
  video: "Video",
  festival_offer: "Festival",
  seasonal: "Seasonal",
  referral: "Referral",
  membership: "Membership",
  maintenance: "Notice",
  emergency: "Emergency",
  announcement: "Announcement",
  custom: "Update",
};

function timeAgo(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function NotificationBell() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Delivery[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const ref = useRef<HTMLDivElement | null>(null);
  const prefsRef = useRef<{
    enabled: boolean;
    sound_muted: boolean;
    categories: Record<string, boolean>;
  }>({
    enabled: true,
    sound_muted: false,
    categories: {},
  });
  const snoozeRef = useRef<{ all?: number; cats: Record<string, number> }>({ cats: {} });
  // Realtime toasts are wired up inside an effect that only re-runs on user
  // change, so they must call the latest handler through a ref instead of
  // capturing a stale closure from the render that created the channel.
  const handleClickRef = useRef<(n: Delivery) => void>(() => {});

  const unread = useMemo(
    () => items.filter((i) => !i.opened_at && !i.dismissed_at).length,
    [items],
  );
  const visible = useMemo(
    () => items.filter((i) => !i.dismissed_at && (filter === "all" || i.category === filter)),
    [items, filter],
  );
  const categories = useMemo(() => Array.from(new Set(items.map((i) => i.category))), [items]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    let alive = true;
    void supabase
      .from("notification_preferences" as never)
      .select("enabled, sound_muted, categories")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }: { data: unknown }) => {
        if (!alive || !data || typeof data !== "object") return;
        const row = data as {
          enabled?: boolean;
          sound_muted?: boolean;
          categories?: Record<string, boolean>;
        };
        prefsRef.current = {
          enabled: row.enabled ?? true,
          sound_muted: row.sound_muted ?? false,
          categories: row.categories ?? {},
        };
      });
    void supabase
      .from("notification_snoozes" as never)
      .select("category, until_at")
      .eq("user_id", user.id)
      .gt("until_at", new Date().toISOString())
      .then(({ data }: { data: unknown }) => {
        if (!alive || !Array.isArray(data)) return;
        const rows = data as { category: string | null; until_at: string }[];
        const map: { all?: number; cats: Record<string, number> } = { cats: {} };
        rows.forEach((r) => {
          const t = new Date(r.until_at).getTime();
          if (!r.category) map.all = Math.max(map.all ?? 0, t);
          else map.cats[r.category] = Math.max(map.cats[r.category] ?? 0, t);
        });
        snoozeRef.current = map;
      });
    void supabase
      .from("notification_deliveries" as never)
      .select("*")
      .order("sent_at", { ascending: false })
      .limit(50)
      .then(({ data }: { data: unknown }) => {
        if (alive && Array.isArray(data)) setItems(data as Delivery[]);
      });

    const ch = supabase
      .channel(`nd:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notification_deliveries",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const n = payload.new as unknown as Delivery;
          setItems((prev) => [n, ...prev].slice(0, 100));
          const p = prefsRef.current;
          const catOn = p.categories[n.category] !== false;
          const isEmergency = n.category === "emergency" || n.priority === "urgent";
          const now = Date.now();
          const snoozed =
            !isEmergency &&
            ((snoozeRef.current.all && snoozeRef.current.all > now) ||
              (snoozeRef.current.cats[n.category] && snoozeRef.current.cats[n.category] > now));
          const showToast = isEmergency || (p.enabled && catOn && !snoozed);
          if (showToast) {
            if (!p.sound_muted || isEmergency) playSfx("notify");
            toast(n.title, {
              description: n.body ?? undefined,
              action: n.cta_link
                ? { label: n.cta_label ?? "Open", onClick: () => handleClickRef.current(n) }
                : undefined,
            });
          }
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
          const n = payload.new as unknown as Delivery;
          setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, ...n } : i)));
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
          const oldRow = payload.old as unknown as { id?: string };
          if (!oldRow?.id) return;
          setItems((prev) => prev.filter((i) => i.id !== oldRow.id));
        },
      )
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(ch);
    };
  }, [user]);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  async function markAll() {
    if (!user || items.every((i) => i.opened_at || i.dismissed_at)) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => (i.opened_at || i.dismissed_at ? i : { ...i, opened_at: now })));
    await supabase
      .from("notification_deliveries" as never)
      .update({ opened_at: now } as never)
      .eq("user_id", user.id)
      .is("opened_at", null);
  }

  async function toggleSave(n: Delivery) {
    const nextSaved = !n.saved;
    setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, saved: nextSaved } : i)));
    await supabase
      .from("notification_deliveries" as never)
      .update({ saved: nextSaved } as never)
      .eq("id", n.id);
  }

  async function dismiss(n: Delivery) {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, dismissed_at: now } : i)));
    await supabase
      .from("notification_deliveries" as never)
      .update({ dismissed_at: now } as never)
      .eq("id", n.id);
  }

  function handleClick(n: Delivery) {
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((i) =>
        i.id === n.id ? { ...i, clicked_at: now, opened_at: i.opened_at ?? now } : i,
      ),
    );
    void supabase
      .from("notification_deliveries" as never)
      .update({ clicked_at: now, opened_at: now } as never)
      .eq("id", n.id);
    if (!n.cta_link) return;
    if (/^https?:\/\//i.test(n.cta_link)) {
      window.open(n.cta_link, "_blank", "noopener,noreferrer");
    } else {
      setOpen(false);
      void nav({ to: n.cta_link as string });
    }
  }
  handleClickRef.current = handleClick;

  if (!user) return null;
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void markAll();
        }}
        aria-label={`Notifications, ${unread} unread`}
        className="relative grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 grid min-w-4 h-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/60 bg-popover/95 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Notifications</p>
            {unread > 0 && (
              <button
                onClick={markAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Check className="size-3" /> Mark all read
              </button>
            )}
          </div>
          {categories.length > 1 && (
            <div className="flex gap-1 overflow-x-auto border-b border-border/60 px-3 py-2">
              <button
                onClick={() => setFilter("all")}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${filter === "all" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
              >
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setFilter(c)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${filter === c ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  {CAT_LABELS[c] ?? c}
                </button>
              ))}
            </div>
          )}
          <div className="max-h-[26rem] overflow-y-auto">
            {visible.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {visible.map((n) => (
                  <li
                    key={n.id}
                    className={`group relative px-4 py-3 text-sm transition-colors ${!n.opened_at ? "bg-primary/5" : ""} hover:bg-muted/50`}
                  >
                    <div className="flex gap-3">
                      {n.image_url && (
                        <img
                          src={n.image_url}
                          alt=""
                          className="size-12 shrink-0 rounded-lg object-cover"
                          loading="lazy"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-foreground">{n.title}</p>
                          {!n.opened_at && (
                            <span
                              className="mt-1 size-2 shrink-0 rounded-full bg-primary"
                              aria-label="unread"
                            />
                          )}
                        </div>
                        {n.body && (
                          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                            {n.body}
                          </p>
                        )}
                        <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                          {CAT_LABELS[n.category] ?? n.category} · {timeAgo(n.sent_at)}
                        </p>
                        <div className="mt-2 flex items-center gap-1">
                          {n.cta_link && (
                            <button
                              onClick={() => handleClick(n)}
                              className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
                            >
                              <ExternalLink className="size-3" /> {n.cta_label ?? "Open"}
                            </button>
                          )}
                          <button
                            onClick={() => toggleSave(n)}
                            aria-label={n.saved ? "Unsave notification" : "Save notification"}
                            title={n.saved ? "Unsave" : "Save"}
                            className={`grid size-7 place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/40 ${n.saved ? "text-primary" : "text-muted-foreground"}`}
                          >
                            <Bookmark className="size-3.5" />
                          </button>
                          <button
                            onClick={() => dismiss(n)}
                            aria-label="Delete notification"
                            title="Delete"
                            className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive focus-visible:ring-2 focus-visible:ring-primary/40"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
