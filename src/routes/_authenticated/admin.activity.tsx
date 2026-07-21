import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Activity } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/activity")({ component: AdminActivity });

type Log = { id: string; action: string; entity: string | null; entity_id: string | null; metadata: Record<string, unknown> | null; created_at: string; actor_id: string | null };

function AdminActivity() {
  const q = useQuery({
    queryKey: ["admin-activity"],
    queryFn: async () => {
      const { data, error } = await supabase.from("admin_activity_log" as never).select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data as unknown as Log[];
    },
  });

  return (
    <section>
      <h2 className="mb-4 font-serif text-2xl">Activity Log</h2>
      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
      ) : q.data?.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground"><Activity className="mx-auto size-8 text-primary" /><p className="mt-2">No admin actions logged yet.</p></div>
      ) : (
        <ul className="divide-y divide-border/60 rounded-3xl border border-border/60 bg-card">
          {q.data?.map((l) => (
            <li key={l.id} className="flex items-start justify-between gap-3 p-4 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">{l.action} <span className="font-normal text-muted-foreground">{l.entity ?? ""} {l.entity_id ?? ""}</span></p>
                {l.metadata && <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{JSON.stringify(l.metadata)}</p>}
              </div>
              <p className="whitespace-nowrap text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}