import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { playSfx } from "@/lib/sfx";
import { checkNotificationDesync } from "@/lib/notification-monitor";
import Notification2, { type TeamUpdate, type UpdateType, type UpdatePriority } from "@/components/ui/notification2";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { NotificationPreferencesPanel } from "@/components/ui/notification-preferences-panel";
import { markAllNotificationsReadServer, markNotificationReadServer } from "@/lib/notifications.server.functions";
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

export function NotificationBell() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [items, setItems] = useState<Delivery[]>([]);
  const [filter, setFilter] = useState<string | "unread">("all");
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  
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

  // Live region announcements & Desync monitoring
  const [announcement, setAnnouncement] = useState("");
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
            void supabase
              .from("notification_deliveries" as never)
              .select("*")
              .order("sent_at", { ascending: false })
              .limit(50)
              .then(({ data }) => {
                if (data) setItems(data as Delivery[]);
              });
          }
        });
      }, 5000); // Check 5s after stable unread state
      return () => clearTimeout(timer);
    }
  }, [unread, user]);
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

  const visible = useMemo(
    () => items.filter((i) => !i.dismissed_at && (filter === "all" || filter === "unread" || i.category === filter)),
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
  }, [user]);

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
    
    // 1. Optimistic UI update
    setItems((prev) => prev.map((i) => (i.opened_at || i.dismissed_at ? i : { ...i, opened_at: now })));
    setAnnouncement("All notifications marked as read");

    // 2. Broadcast optimistic state to other tabs
    if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("veggiedoor:notifications");
      bc.postMessage({ type: "MARK_ALL_READ", userId: user.id, openedAt: now });
      bc.close();
    }
    
    // 3. Persist to database with retry logic
    let attempts = 0;
    const maxAttempts = 3;
    let success = false;
    let lastError = null;
    
    while (attempts < maxAttempts && !success) {
      try {
        const result = await markAllReadFn({ data: { userId: user.id } });
        if (result.success) {
          success = true;
        } else {
          attempts++;
          if (attempts < maxAttempts) {
            await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempts)));
          }
        }
      } catch (err) {
        attempts++;
        if (attempts < maxAttempts) {
          await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempts)));
        }
      }
    }
    
    if (!success) {
      // 4. Rollback on failure
      setItems(previousItems);
      toast.error("Sync failed", {
        description: "We couldn't mark all as read. Please try again.",
        action: {
          label: "Retry",
          onClick: () => markAll()
        }
      });
      setIsMarkingAll(false);
      return;
    }

    toast.success("All caught up!");
    
    // 5. Final sync to ensure accuracy
    const { data } = await supabase
      .from("notification_deliveries" as never)
      .select("*")
      .eq("user_id", user.id)
      .order("sent_at", { ascending: false })
      .limit(50);
    
    if (data) {
      setItems(data as Delivery[]);
    }
    setIsMarkingAll(false);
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

  async function handleClick(n: Delivery) {
    if (!user || n.opened_at) {
      if (n.cta_link) {
        if (/^https?:\/\//i.test(n.cta_link)) {
          window.open(n.cta_link, "_blank", "noopener,noreferrer");
        } else {
          setOpen(false);
          void nav({ to: n.cta_link as string });
        }
      }
      return;
    }

    const now = new Date().toISOString();
    const previousItems = [...items];

    // 1. Optimistic Update
    setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, opened_at: now } : i)));

    // 2. Broadcast to other tabs
    if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("veggiedoor:notifications");
      bc.postMessage({ type: "MARK_READ", userId: user.id, id: n.id, openedAt: now });
      bc.close();
    }

    // 3. Persist with retry
    let attempts = 0;
    const maxAttempts = 3;
    let success = false;

    while (attempts < maxAttempts && !success) {
      try {
        const result = await markReadFn({ data: { id: n.id } });
        if (result.success) {
          success = true;
        } else {
          attempts++;
          if (attempts < maxAttempts) await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempts)));
        }
      } catch (err) {
        attempts++;
        if (attempts < maxAttempts) await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempts)));
      }
    }

    if (!success) {
      setItems(previousItems);
      toast.error("Failed to sync", { description: "Notification status might not persist." });
    }

    if (n.cta_link) {
      if (/^https?:\/\//i.test(n.cta_link)) {
        window.open(n.cta_link, "_blank", "noopener,noreferrer");
      } else {
        setOpen(false);
        void nav({ to: n.cta_link as string });
      }
    }
  }
  handleClickRef.current = handleClick;

  return (
    <div ref={containerRef} className="relative">
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <button
        ref={triggerRef}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            (window as any).posthog?.capture('notification_bell_opened');
          } else {
            setShowPrefs(false);
          }
        }}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <Bell className="size-4" aria-hidden="true" />
        {unread > 0 && (
          <span 
            className="absolute right-1.5 top-1.5 grid min-w-4 h-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground"
            aria-hidden="true"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/60 bg-popover/95 shadow-2xl backdrop-blur-xl"
        >
          <div className="w-[22rem] max-w-[calc(100vw-2rem)]">
            {showPrefs ? (
              <div className="bg-popover rounded-2xl">
                <div className="px-6 py-4 border-b flex items-center justify-between">
                  <h3 className="font-semibold">Preferences</h3>
                  <button 
                    onClick={() => setShowPrefs(false)}
                    className="text-sm text-primary font-medium hover:underline"
                  >
                    Back
                  </button>
                </div>
                <NotificationPreferencesPanel role="customer" />
              </div>
            ) : (
              <Notification2
                heading="Notifications"
                onMarkAllRead={markAll}
                isLoading={isMarkingAll}
                onTogglePreferences={() => setShowPrefs(true)}
                onTabChange={(tab) => {
                  setFilter(tab === "unread" ? "unread" : "all");
                  (window as any).posthog?.capture('notification_tab_switched', { tab, context: 'storefront' });
                }}
            onUpdateClick={(u) => {
              (window as any).posthog?.capture('notification_item_clicked', { 
                id: u.id, 
                type: u.type,
                context: 'storefront'
              });
              const raw = items.find(i => i.id === u.id);
              if (raw) handleClick(raw);
            }}
            updates={visible
              .filter(n => filter !== 'unread' || (!n.opened_at && !n.dismissed_at))
              .map(n => ({
              id: n.id,
              type: (n.category === 'emergency' ? 'alert' : 'team') as UpdateType,
              priority: (n.category === 'emergency' ? 'urgent' : 'normal') as UpdatePriority,
              author: {
                name: CAT_LABELS[n.category] ?? n.category,
                initials: (CAT_LABELS[n.category] ?? n.category).substring(0, 2).toUpperCase(),
                avatar: n.image_url ?? undefined,
              },
              project: n.title,
              message: n.body ?? "",
              detail: n.cta_link ? `Link: ${n.cta_label || 'Open'}` : undefined,
              timestamp: timeAgo(n.sent_at),
              isUnread: !n.opened_at,
              isMention: false,
            }))}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
