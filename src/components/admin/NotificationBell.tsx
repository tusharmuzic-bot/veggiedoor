import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  useAdminNotifications,
  markAllRead,
  markNotificationRead,
  type AdminNotifKind,
  type AdminNotif,
} from "@/lib/admin-notifications";
import { SOURCE_LABELS, type NotifSource } from "@/lib/notif-prefs";
import AvatarNotifications, { type NotificationItem } from "@/components/ui/avatar-notifications";
import { NotificationPreferencesPanel } from "@/components/ui/notification-preferences-panel";
import { useFocusTrap } from "@/hooks/use-focus-trap";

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

export function NotificationBell({ className }: { className?: string }) {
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
  
  // Screen-reader live announcements.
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

  const notificationItems = useMemo((): NotificationItem[] => {
    return filtered.map((n) => ({
      id: n.id,
      user: SOURCE_LABELS[n.source] ?? n.source,
      message: n.title,
      time: timeAgo(n.createdAt),
      isUnread: !n.read,
      initials: (SOURCE_LABELS[n.source] ?? n.source).substring(0, 2).toUpperCase(),
      detail: n.detail,
      onClick: () => markNotificationRead(n.id),
    }));
  }, [filtered]);

  return (
    <div className="relative" ref={containerRef}>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {politeMsg}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertiveMsg}
      </div>

      {showPrefs ? (
        <div className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl">
          <div className="px-6 py-4 border-b flex items-center justify-between bg-muted/30">
            <h3 className="font-semibold text-sm">Preferences</h3>
            <button 
              onClick={() => setShowPrefs(false)}
              className="text-xs text-primary font-bold hover:underline uppercase tracking-wider"
            >
              Back
            </button>
          </div>
          <div className="max-h-[400px] overflow-y-auto">
            <NotificationPreferencesPanel role="admin" />
          </div>
        </div>
      ) : (
        <AvatarNotifications
          heading="Admin Notifications"
          items={notificationItems}
          unreadCount={unread}
          onMarkAllRead={() => {
            markAllRead();
            setPoliteMsg("All notifications marked as read");
          }}
          onTogglePreferences={() => setShowPrefs(true)}
          className={className}
        />
      )}
    </div>
  );
}
