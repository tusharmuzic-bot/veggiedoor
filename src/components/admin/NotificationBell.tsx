import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  Bell,
  CheckCheck,
  Trash2,
  X,
  Filter,
} from "lucide-react";
import {
  useAdminNotifications,
  markAllRead,
  clearNotifications,
  dismissNotification,
  markNotificationRead,
  type AdminNotifKind,
  type AdminNotif,
} from "@/lib/admin-notifications";
import { SOURCE_LABELS, type NotifSource } from "@/lib/notif-prefs";
import Notification2, { type TeamUpdate, type UpdateType, type UpdatePriority } from "@/components/ui/notification2";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { NotificationPreferencesPanel } from "@/components/ui/notification-preferences-panel";

function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

// KindIcon removed in favor of Notification2 design system

export function NotificationBell() {
  const items = useAdminNotifications();
  const [open, setOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setShowPrefs(false);
    triggerRef.current?.focus();
  }, []);

  useFocusTrap(containerRef, open, close);
  const [source, setSource] = useState<"all" | NotifSource>("all");
  const [kind, setKind] = useState<"all" | AdminNotifKind | "unread">("all");
  const [range, setRange] = useState<"all" | "24h" | "7d" | "30d">("all");
  const [showFilters, setShowFilters] = useState(false);
  // Screen-reader live announcements. Errors/warnings go through an
  // assertive region so they interrupt; info/success stays polite.
  const [politeMsg, setPoliteMsg] = useState("");
  const [assertiveMsg, setAssertiveMsg] = useState("");
  const lastAnnouncedId = useRef<string | null>(null);
  useEffect(() => {
    const latest = items[0];
    if (!latest || latest.id === lastAnnouncedId.current) return;
    lastAnnouncedId.current = latest.id;
    const label = SOURCE_LABELS[latest.source] ?? latest.source;
    const prefix =
      latest.kind === "error"
        ? "Error"
        : latest.kind === "warning"
          ? "Warning"
          : latest.kind === "success"
            ? "Success"
            : "Notification";
    const repeat = latest.count && latest.count > 1 ? ` (repeated ${latest.count} times)` : "";
    const msg = `${prefix} from ${label}: ${latest.title}${latest.detail ? `. ${latest.detail}` : ""}${repeat}`;
    if (latest.kind === "error" || latest.kind === "warning") {
      setAssertiveMsg(msg);
      window.setTimeout(() => setAssertiveMsg(""), 1500);
    } else {
      setPoliteMsg(msg);
      window.setTimeout(() => setPoliteMsg(""), 1500);
    }
  }, [items]);

  const filtered = useMemo<AdminNotif[]>(() => {
    const cutoff =
      range === "24h"
        ? Date.now() - 24 * 3600_000
        : range === "7d"
          ? Date.now() - 7 * 24 * 3600_000
          : range === "30d"
            ? Date.now() - 30 * 24 * 3600_000
            : 0;
    return items.filter(
      (i) =>
        (source === "all" || i.source === source) &&
        (kind === "all" || kind === "unread" || i.kind === kind) &&
        (cutoff === 0 || i.createdAt >= cutoff),
    );
  }, [items, source, kind, range]);
  const unread = items.filter((i) => !i.read).length;
  const activeFilters =
    (source !== "all" ? 1 : 0) + (kind !== "all" ? 1 : 0) + (range !== "all" ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShowPrefs(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {politeMsg}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertiveMsg}
      </div>
      <button
        ref={triggerRef}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            (window as any).posthog?.capture('admin_notification_bell_opened');
          } else {
            setShowPrefs(false);
          }
        }}

        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative grid size-9 place-items-center rounded-full hover:bg-muted"
      >
        <Bell className="size-4" aria-hidden="true" />
        {unread > 0 && (
          <span 
            className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-[18px] text-destructive-foreground"
            aria-hidden="true"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl">
          <div className="w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl">
            {showPrefs ? (
              <div className="bg-popover">
                <div className="px-6 py-4 border-b flex items-center justify-between">
                  <h3 className="font-semibold">Preferences</h3>
                  <button 
                    onClick={() => setShowPrefs(false)}
                    className="text-sm text-primary font-medium hover:underline"
                  >
                    Back
                  </button>
                </div>
                <NotificationPreferencesPanel />
              </div>
            ) : (
              <Notification2
                heading="Admin Notifications"
                onMarkAllRead={() => {
                  markAllRead();
                  setKind('all');
                  setPoliteMsg("All notifications marked as read");
                }}
                onTogglePreferences={() => setShowPrefs(true)}
            onTabChange={(tab) => {
              setKind(tab === 'unread' ? 'unread' as any : 'all');
              (window as any).posthog?.capture('notification_tab_switched', { tab, context: 'admin' });
            }}
            onUpdateClick={(u) => {
              (window as any).posthog?.capture('notification_item_clicked', { 
                id: u.id, 
                type: u.type,
                context: 'admin'
              });
              markNotificationRead(u.id);
            }}
            updates={filtered
              .filter(n => kind !== 'unread' || !n.read)
              .map(n => ({
              id: n.id,
              type: (n.kind === 'error' ? 'alert' : n.kind === 'warning' ? 'alert' : 'team') as UpdateType,
              priority: (n.kind === 'error' ? 'urgent' : n.kind === 'warning' ? 'normal' : 'low') as UpdatePriority,
              author: {
                name: (SOURCE_LABELS as any)[n.source] ?? n.source,
                initials: ((SOURCE_LABELS as any)[n.source] ?? n.source).substring(0, 2).toUpperCase(),
              },
              project: "System",
              message: n.title,
              detail: n.detail,
              timestamp: timeAgo(n.createdAt),
              isUnread: !n.read,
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
