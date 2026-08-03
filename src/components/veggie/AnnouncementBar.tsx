import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Site-wide announcement strip driven by `announcement_bar`. Shows the
 * highest-priority active row whose window matches now(). Dismissed rows
 * are remembered per-tab in sessionStorage so refreshing the page doesn't
 * spam the same message.
 */
type Row = {
  id: string;
  message: string;
  cta_label: string | null;
  cta_link: string | null;
  bg_color: string | null;
  fg_color: string | null;
  priority: number;
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
};

const KEY = "veggiedoor.dismissed-ann";

function loadDismissed(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set(JSON.parse(sessionStorage.getItem(KEY) || "[]"));
  } catch {
    return new Set();
  }
}
function saveDismissed(s: Set<string>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(Array.from(s)));
  } catch {
    /* quota */
  }
}

export function AnnouncementBar() {
  const [rows, setRows] = useState<Row[]>([]);
  // Seeded after mount only — reading sessionStorage during the first render
  // diverges from the server-rendered HTML and breaks hydration.
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const stored = loadDismissed();
    if (stored.size > 0) setDismissed(stored);
  }, []);

  useEffect(() => {
    let alive = true;
    void supabase
      .from("announcement_bar" as never)
      .select("*")
      .eq("active", true)
      .order("priority", { ascending: false })
      .limit(10)
      .then(({ data }: { data: unknown }) => {
        if (alive && Array.isArray(data)) setRows(data as Row[]);
      });
    const ch = supabase
      .channel("announcement_bar")
      .on("postgres_changes", { event: "*", schema: "public", table: "announcement_bar" }, () => {
        void supabase
          .from("announcement_bar" as never)
          .select("*")
          .eq("active", true)
          .order("priority", { ascending: false })
          .limit(10)
          .then(({ data }: { data: unknown }) => {
            if (Array.isArray(data)) setRows(data as Row[]);
          });
      })
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(ch);
    };
  }, []);

  const active = useMemo(() => {
    const now = Date.now();
    return rows.find((r) => {
      if (dismissed.has(r.id)) return false;
      if (r.starts_at && new Date(r.starts_at).getTime() > now) return false;
      if (r.ends_at && new Date(r.ends_at).getTime() < now) return false;
      return true;
    });
  }, [rows, dismissed]);

  if (!active) return null;

  function dismiss() {
    const next = new Set(dismissed);
    next.add(active!.id);
    setDismissed(next);
    saveDismissed(next);
  }

  const bg = active.bg_color || "hsl(var(--primary))";
  const fg = active.fg_color || "hsl(var(--primary-foreground))";
  const isExternal = active.cta_link && /^https?:\/\//i.test(active.cta_link);

  return (
    <div
      role="region"
      aria-label="Site announcement"
      data-storefront-chrome="announcement"
      className="relative flex items-center justify-center gap-3 px-4 py-2 text-xs font-medium"
      style={{ background: bg, color: fg }}
    >
      <Megaphone className="size-3.5 shrink-0 opacity-80" />
      <span className="text-center">{active.message}</span>
      {active.cta_link &&
        active.cta_label &&
        (isExternal ? (
          <a
            href={active.cta_link}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 underline underline-offset-2 font-semibold"
          >
            {active.cta_label}
          </a>
        ) : (
          <Link
            to={active.cta_link}
            className="shrink-0 underline underline-offset-2 font-semibold"
          >
            {active.cta_label}
          </Link>
        ))}
      <button
        onClick={dismiss}
        aria-label="Dismiss announcement"
        className="absolute right-2 top-1/2 -translate-y-1/2 grid size-6 place-items-center rounded-full hover:bg-black/10"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
