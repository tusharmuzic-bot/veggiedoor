import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
  AlertOctagon,
  Filter,
} from "lucide-react";
import {
  useAdminNotifications,
  markAllRead,
  clearNotifications,
  dismissNotification,
  type AdminNotifKind,
  type AdminNotif,
} from "@/lib/admin-notifications";
import { SOURCE_LABELS, type NotifSource } from "@/lib/notif-prefs";

function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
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
  const [source, setSource] = useState<"all" | NotifSource>("all");
  const [kind, setKind] = useState<"all" | AdminNotifKind>("all");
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
        (kind === "all" || i.kind === kind) &&
        (cutoff === 0 || i.createdAt >= cutoff),
    );
  }, [items, source, kind, range]);
  const unread = items.filter((i) => !i.read).length;
  const activeFilters =
    (source !== "all" ? 1 : 0) + (kind !== "all" ? 1 : 0) + (range !== "all" ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {politeMsg}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertiveMsg}
      </div>
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open) {
            markAllRead();
            // Clear items entirely once they have been "seen" in the panel,
            // satisfying the request for notifications to be gone once seen.
            setTimeout(() => clearNotifications(), 300);
          }
        }}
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
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Notifications
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowFilters((s) => !s)}
                title="Filters"
                className={`relative grid size-7 place-items-center rounded-full hover:bg-muted ${showFilters ? "bg-muted" : ""}`}
              >
                <Filter className="size-3.5" />
                {activeFilters > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid size-3.5 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                    {activeFilters}
                  </span>
                )}
              </button>
              <button
                onClick={markAllRead}
                title="Mark all read"
                className="grid size-7 place-items-center rounded-full hover:bg-muted"
              >
                <CheckCheck className="size-3.5" />
              </button>
              <button
                onClick={clearNotifications}
                title="Clear all"
                className="grid size-7 place-items-center rounded-full hover:bg-muted"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
          {showFilters && (
            <div className="grid gap-2 border-b border-border/60 bg-muted/20 p-2 text-[11px]">
              <div className="grid grid-cols-3 gap-1">
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as typeof source)}
                  className="rounded-md border border-border bg-background px-1.5 py-1"
                >
                  <option value="all">All sources</option>
                  {(Object.keys(SOURCE_LABELS) as NotifSource[]).map((s) => (
                    <option key={s} value={s}>
                      {SOURCE_LABELS[s]}
                    </option>
                  ))}
                </select>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as typeof kind)}
                  className="rounded-md border border-border bg-background px-1.5 py-1"
                >
                  <option value="all">All statuses</option>
                  <option value="success">Success</option>
                  <option value="error">Error</option>
                  <option value="warning">Warning</option>
                  <option value="info">Info</option>
                </select>
                <select
                  value={range}
                  onChange={(e) => setRange(e.target.value as typeof range)}
                  className="rounded-md border border-border bg-background px-1.5 py-1"
                >
                  <option value="all">Any time</option>
                  <option value="24h">Last 24h</option>
                  <option value="7d">Last 7d</option>
                  <option value="30d">Last 30d</option>
                </select>
              </div>
              {activeFilters > 0 && (
                <button
                  onClick={() => {
                    setSource("all");
                    setKind("all");
                    setRange("all");
                  }}
                  className="justify-self-end text-[10px] font-semibold uppercase tracking-wider text-primary hover:underline"
                >
                  Reset filters
                </button>
              )}
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No notifications yet.
            </div>
          ) : (
            <ul className="max-h-96 divide-y divide-border/60 overflow-y-auto">
              {filtered.map((n) => (
                <li key={n.id} className="flex items-start gap-2 p-3 text-sm">
                  <span className="mt-0.5 shrink-0">
                    <KindIcon kind={n.kind} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" title={n.title}>
                      {n.title}
                      {n.count && n.count > 1 ? (
                        <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 align-middle text-[10px] font-bold text-muted-foreground">
                          ×{n.count}
                        </span>
                      ) : null}
                    </p>
                    {n.detail && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground" title={n.detail}>
                        {n.detail}
                      </p>
                    )}
                    <p className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                      {n.source.replace("-", " ")} · {timeAgo(n.createdAt)}
                    </p>
                  </div>
                  <button
                    onClick={() => dismissNotification(n.id)}
                    className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label="Dismiss"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
