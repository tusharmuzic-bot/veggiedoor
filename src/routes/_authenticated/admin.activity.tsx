import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Activity, Search, Route as RouteIcon, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/activity")({ component: AdminActivity });

type Log = {
  id: string;
  action: string;
  entity: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  actor_id: string | null;
  actor_email?: string | null;
  route?: string | null;
};

function AdminActivity() {
  const [needle, setNeedle] = useState("");
  const [action, setAction] = useState<string>("all");
  const q = useQuery({
    queryKey: ["admin-activity"],
    queryFn: async () => {
      const { data, error } = await supabase.from("admin_activity_log" as never).select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data as unknown as Log[];
    },
  });

  const actions = useMemo(() => {
    const s = new Set<string>();
    (q.data ?? []).forEach((l) => s.add(l.action));
    return Array.from(s).sort();
  }, [q.data]);
  const filtered = useMemo(() => {
    const t = needle.trim().toLowerCase();
    return (q.data ?? []).filter((l) => {
      if (action !== "all" && l.action !== action) return false;
      if (!t) return true;
      const hay = `${l.action} ${l.entity ?? ""} ${l.entity_id ?? ""} ${l.actor_email ?? ""} ${l.route ?? ""} ${JSON.stringify(l.metadata ?? {})}`.toLowerCase();
      return hay.includes(t);
    });
  }, [q.data, needle, action]);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl">Activity Log</h2>
          <p className="text-xs text-muted-foreground">Who changed what, when, and from which admin route.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input value={needle} onChange={(e) => setNeedle(e.target.value)} placeholder="Search actor, entity, route…" className="w-64 rounded-full border border-border bg-background pl-9 pr-3 py-2 text-sm" />
          </div>
          <select value={action} onChange={(e) => setAction(e.target.value)} className="rounded-full border border-border bg-background px-3 py-2 text-sm">
            <option value="all">All actions</option>
            {actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>
      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground"><Activity className="mx-auto size-8 text-primary" /><p className="mt-2">No admin actions match your filter yet.</p></div>
      ) : (
        <ul className="divide-y divide-border/60 rounded-3xl border border-border/60 bg-card">
          {filtered.map((l) => (
            <li key={l.id} className="flex items-start justify-between gap-4 p-4 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">
                  {l.action}{" "}
                  <span className="font-normal text-muted-foreground">{l.entity ?? ""} {l.entity_id ?? ""}</span>
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  {l.actor_email && <span className="inline-flex items-center gap-1"><User className="size-3" /> {l.actor_email}</span>}
                  {l.route && <span className="inline-flex items-center gap-1"><RouteIcon className="size-3" /> {l.route}</span>}
                </p>
                {l.metadata && Object.keys(l.metadata).length > 0 && (
                  <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">{JSON.stringify(l.metadata)}</p>
                )}
              </div>
              <p className="whitespace-nowrap text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}