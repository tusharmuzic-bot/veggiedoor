import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { playSfx } from "@/lib/sfx";
import { checkNotificationDesync } from "@/lib/notification-monitor";
import AvatarNotifications, { type NotificationItem } from "@/components/ui/avatar-notifications";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { markAllNotificationsReadServer, markNotificationReadServer, getNotificationsServer } from "@/lib/notifications.server.functions";
import { useServerFn } from "@tanstack/react-start";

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
  order_update: "Order Update",
  delivery_update: "Delivery Tracking",
  flash_sale: "Exclusive Offer",
  discount: "Savings",
  coupon: "Reward",
  new_product: "Fresh Arrival",
  limited_stock: "Low Stock Alert",
  back_in_stock: "Available Now",
  recipe: "Kitchen Tip",
  blog: "Community Story",
  video: "Watch Now",
  festival_offer: "Celebration",
  seasonal: "Seasonal Pick",
  referral: "Referral Gift",
  membership: "VIP Perks",
  maintenance: "System Notice",
  emergency: "Urgent Alert",
  announcement: "Official News",
  custom: "Personal Update",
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

export function NotificationBell({ className }: { className?: string }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [items, setItems] = useState<Delivery[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [error, setError] = useState<Error | string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  
  const getNotificationsFn = useServerFn(getNotificationsServer);
  const markAllReadFn = useServerFn(markAllNotificationsReadServer);
  const markReadFn = useServerFn(markNotificationReadServer);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  
  const close = useCallback(() => {
    setOpen(false);
    setShowPrefs(false);
    triggerRef.current?.focus();
  }, []);

  useFocusTrap(containerRef, open, close);

  const unread = useMemo(
    () => items.filter((i) => !i.opened_at && !i.dismissed_at).length,
    [items],
  );

  const [announcement, setAnnouncement] = useState("");

  const fetchNotifications = useCallback(async (isManual = false, targetPage = 0, targetFilter = filter) => {
    if (!user) return;
    
    const isInitial = targetPage === 0;
    if (isInitial) {
      setIsLoading(true);
      if (isManual) setPage(0);
    } else {
      setIsLoadingMore(true);
    }
    
    setError(null);
    try {
      const result = await getNotificationsFn({ 
        data: { 
          userId: user.id, 
          page: targetPage, 
          category: targetFilter === "all" ? undefined : targetFilter 
        } 
      });
      
      const newDeliveries = result.notifications as Delivery[];
      if (targetPage === 0) {
        setItems(newDeliveries);
      } else {
        setItems(prev => {
          const existingIds = new Set(prev.map(p => p.id));
          const filtered = newDeliveries.filter(n => !existingIds.has(n.id));
          return [...prev, ...filtered];
        });
      }
      
      setHasMore(result.hasMore);
      setPage(targetPage);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
      setError(err instanceof Error ? err : "Failed to load notifications");
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, [user, filter, getNotificationsFn]);

  useEffect(() => {
    if (unread > 0) {
      setAnnouncement(`${unread} unread notifications`);
    } else {
      setAnnouncement("No unread notifications");
    }

    if (user) {
      const timer = setTimeout(() => {
        void checkNotificationDesync(user.id, unread).then(dbCount => {
          if (dbCount !== undefined) {
            void fetchNotifications(false, 0);
          }
        });
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [unread, user, fetchNotifications]);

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
  const handleClickRef = useRef<(n: Delivery) => void>(() => {});

  const availableCategories = useMemo(() => {
    const distinct = Array.from(new Set(items.map((i) => i.category)));
    const enabledCategories = prefsRef.current.categories;
    
    return distinct
      .filter(cat => enabledCategories[cat] !== false)
      .map(cat => ({
        id: cat,
        label: CAT_LABELS[cat] || cat
      }));
  }, [items]);


  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    let alive = true;
    setIsLoading(true);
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
    void fetchNotifications(false, 0);

    const ch = supabase
      .channel(`nd:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notification_deliveries",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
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
          } else if (payload.eventType === "UPDATE") {
            const n = payload.new as unknown as Delivery;
            setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, ...n } : i)));
          } else if (payload.eventType === "DELETE") {
            const oldRow = payload.old as unknown as { id?: string };
            if (oldRow?.id) {
              setItems((prev) => prev.filter((i) => i.id !== oldRow.id));
            }
          }
        },
      )
      .subscribe();
    
    const syncBc = typeof window !== "undefined" && typeof BroadcastChannel !== "undefined" 
      ? new BroadcastChannel("veggiedoor:notifications") 
      : null;
    
    if (syncBc) {
      syncBc.onmessage = (ev) => {
        if (ev.data?.userId === user.id) {
          if (ev.data?.type === "MARK_ALL_READ") {
            const openedAt = ev.data.openedAt;
            setItems((prev) => prev.map((i) => (i.opened_at || i.dismissed_at ? i : { ...i, opened_at: openedAt })));
          } else if (ev.data?.type === "MARK_READ") {
            const { id, openedAt } = ev.data;
            setItems((prev) => prev.map((i) => (i.id === id ? { ...i, opened_at: openedAt } : i)));
          }
        }
      };
    }

    return () => {
      alive = false;
      supabase.removeChannel(ch);
      syncBc?.close();
    };
  }, [user, fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShowPrefs(false);
      }
    }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  async function markAll() {
    if (!user || isMarkingAll || items.every((i) => i.opened_at || i.dismissed_at)) return;
    
    setIsMarkingAll(true);
    const now = new Date().toISOString();
    const previousItems = [...items];
    
    setItems((prev) => prev.map((i) => (i.opened_at || i.dismissed_at ? i : { ...i, opened_at: now })));
    setAnnouncement("All notifications marked as read");

    if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("veggiedoor:notifications");
      bc.postMessage({ type: "MARK_ALL_READ", userId: user.id, openedAt: now });
      bc.close();
    }
    
    let success = false;
    let attempts = 0;
    while (attempts < 3 && !success) {
      try {
        const result = await markAllReadFn({ data: { userId: user.id } });
        if (result.success) success = true;
        else attempts++;
      } catch (err) {
        attempts++;
      }
    }
    
    if (!success) {
      setItems(previousItems);
      toast.error("Sync failed", {
        description: "We couldn't mark all as read.",
        action: { label: "Retry", onClick: () => markAll() }
      });
    } else {
      toast.success("All caught up!");
      void fetchNotifications(false, 0);
    }
    setIsMarkingAll(false);
  }

  async function handleClick(n: Delivery) {
    if (!user || n.opened_at) {
      if (n.cta_link) {
        if (/^https?:\/\//i.test(n.cta_link)) window.open(n.cta_link, "_blank", "noopener,noreferrer");
        else { setOpen(false); void nav({ to: n.cta_link as string }); }
      }
      return;
    }

    const now = new Date().toISOString();
    const previousItems = [...items];
    setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, opened_at: now } : i)));

    if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("veggiedoor:notifications");
      bc.postMessage({ type: "MARK_READ", userId: user.id, id: n.id, openedAt: now });
      bc.close();
    }

    let success = false;
    try {
      const result = await markReadFn({ data: { id: n.id } });
      if (result.success) success = true;
    } catch (err) {}

    if (!success) {
      setItems(previousItems);
      toast.error("Failed to sync status");
    }

    if (n.cta_link) {
      if (/^https?:\/\//i.test(n.cta_link)) window.open(n.cta_link, "_blank", "noopener,noreferrer");
      else { setOpen(false); void nav({ to: n.cta_link as string }); }
    }
  }
  handleClickRef.current = handleClick;

  const loadMore = useCallback(() => {
    if (!hasMore || isLoadingMore) return;
    void fetchNotifications(false, page + 1);
  }, [hasMore, isLoadingMore, page, fetchNotifications]);

  const handleFilterChange = useCallback((newFilter: string) => {
    setFilter(newFilter);
    void fetchNotifications(false, 0, newFilter);
  }, [fetchNotifications]);

  const notificationItems = useMemo((): NotificationItem[] => {
    return items.map((n) => ({
      id: n.id,
      user: CAT_LABELS[n.category] ?? n.category,
      message: n.body ?? n.title,
      time: timeAgo(n.sent_at),
      isUnread: !n.opened_at,
      avatarUrl: n.image_url ?? undefined,
      initials: (CAT_LABELS[n.category] ?? n.category).substring(0, 2).toUpperCase(),
      detail: n.cta_label ?? undefined,
      onClick: () => handleClick(n),
    }));
  }, [items, handleClick]);

  return (
    <div className="relative" ref={containerRef}>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      
      <AvatarNotifications
        items={notificationItems}
        unreadCount={unread}
        isLoading={isLoading}
        isLoadingMore={isLoadingMore}
        hasMore={hasMore}
        onLoadMore={loadMore}
        error={error}
        onMarkAllRead={markAll}
        onTogglePreferences={() => setShowPrefs(true)}
        onRetry={() => fetchNotifications(true, 0)}
        onFilterChange={handleFilterChange}
        activeFilter={filter}
        availableCategories={availableCategories}
        className={className}
      />
    </div>
  );
}
