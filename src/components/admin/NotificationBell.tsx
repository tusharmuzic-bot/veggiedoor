import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Trash2, X, CheckCircle2, AlertTriangle, Info, AlertOctagon } from "lucide-react";
import { useAdminNotifications, markAllRead, clearNotifications, dismissNotification, type AdminNotifKind } from "@/lib/admin-notifications";

function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

function KindIcon({ kind }: { kind: AdminNotifKind }) {
  if (kind === "success") return <CheckCircle2 className="size-4 text-primary" />;
  if (kind === "error") return <AlertOctagon className="size-4 text-destructive" />;
  if (kind === "warning") return <AlertTriangle className="size-4 text-amber-600" />;
  return <Info className="size-4 text-muted-foreground" />;
}

export function NotificationBell() {
  const items = useAdminNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = items.filter((i) => !i.read).length;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => { setOpen((o) => !o); if (!open) markAllRead(); }}
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        className="relative grid size-9 place-items-center rounded-full hover:bg-muted"
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-[18px] text-destructive-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl">
          <div className="flex items-center justify-between border-b border-border/60 bg-muted/40 px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notifications</span>
            <div className="flex items-center gap-1">
              <button onClick={markAllRead} title="Mark all read" className="grid size-7 place-items-center rounded-full hover:bg-muted"><CheckCheck className="size-3.5" /></button>
              <button onClick={clearNotifications} title="Clear all" className="grid size-7 place-items-center rounded-full hover:bg-muted"><Trash2 className="size-3.5" /></button>
            </div>
          </div>
          {items.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">No notifications yet.</div>
          ) : (
            <ul className="max-h-96 divide-y divide-border/60 overflow-y-auto">
              {items.map((n) => (
                <li key={n.id} className="flex items-start gap-2 p-3 text-sm">
                  <span className="mt-0.5 shrink-0"><KindIcon kind={n.kind} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" title={n.title}>{n.title}</p>
                    {n.detail && <p className="mt-0.5 truncate text-xs text-muted-foreground" title={n.detail}>{n.detail}</p>}
                    <p className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">{n.source.replace("-", " ")} · {timeAgo(n.createdAt)}</p>
                  </div>
                  <button onClick={() => dismissNotification(n.id)} className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Dismiss"><X className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}