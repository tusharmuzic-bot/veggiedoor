import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

type Notification = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  kind: string;
  is_read: boolean;
  created_at: string;
};

export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const ref = useRef<HTMLDivElement | null>(null);
  const unread = items.filter((i) => !i.is_read).length;

  useEffect(() => {
    if (!user) return;
    let alive = true;
    supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (alive && data) setItems(data as Notification[]);
      });
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, (payload) => {
        setItems((prev) => [payload.new as Notification, ...prev].slice(0, 20));
      })
      .subscribe();
    return () => { alive = false; supabase.removeChannel(channel); };
  }, [user]);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  async function markAll() {
    if (!user || unread === 0) return;
    await supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  if (!user) return null;
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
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
        <div role="menu" className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-xl">
          <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Notifications</p>
            {unread > 0 && (
              <button onClick={markAll} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                <Check className="size-3" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">You're all caught up.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {items.map((n) => {
                  const Node = n.link ? "a" : "div";
                  return (
                    <li key={n.id}>
                      <Node
                        {...(n.link ? { href: n.link } : {})}
                        className={`block px-4 py-3 text-sm ${!n.is_read ? "bg-primary/5" : ""} hover:bg-muted/50 transition-colors`}
                      >
                        <p className="font-semibold text-foreground">{n.title}</p>
                        {n.body && <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{n.body}</p>}
                        <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                          {new Date(n.created_at).toLocaleString()}
                        </p>
                      </Node>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Link to="/account" onClick={() => setOpen(false)} className="block border-t border-border/60 py-2.5 text-center text-xs font-semibold text-primary hover:bg-muted">
            Open account
          </Link>
        </div>
      )}
    </div>
  );
}