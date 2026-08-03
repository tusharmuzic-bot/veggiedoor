import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Mail, Check, Archive, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/messages")({ component: AdminMessages });

type Msg = {
  id: string;
  kind: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  subject: string | null;
  message: string | null;
  is_read: boolean;
  is_archived: boolean;
  admin_notes: string | null;
  created_at: string;
};

const KINDS = [
  "all",
  "contact",
  "support",
  "career",
  "feedback",
  "partnership",
  "newsletter",
] as const;

function AdminMessages() {
  const qc = useQueryClient();
  const [kind, setKind] = useState<(typeof KINDS)[number]>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [open, setOpen] = useState<Msg | null>(null);

  const q = useQuery({
    queryKey: ["admin-messages", kind, showArchived],
    queryFn: async () => {
      let query = supabase
        .from("contact_messages" as never)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (kind !== "all") query = query.eq("kind", kind);
      query = query.eq("is_archived", showArchived);
      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as Msg[];
    },
  });

  const update = useMutation({
    mutationFn: async (p: { id: string; patch: Partial<Msg> }) => {
      const { error } = await supabase
        .from("contact_messages" as never)
        .update(p.patch as never)
        .eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-messages"] }),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("contact_messages" as never)
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-messages"] });
      setOpen(null);
      toast.success("Deleted");
    },
  });

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Email Center ({q.data?.length ?? 0})</h2>
        <div className="flex flex-wrap gap-1 rounded-full border border-border/60 bg-card p-1">
          {KINDS.map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {k}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />{" "}
          Show archived
        </label>
      </div>

      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : q.data?.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Mail className="mx-auto size-8 text-primary" />
          <p className="mt-2">Inbox zero.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/60 bg-card">
          <ul className="divide-y divide-border/60">
            {q.data?.map((m) => (
              <li
                key={m.id}
                className={`flex items-start gap-3 p-4 ${!m.is_read ? "bg-primary/5" : ""}`}
              >
                <button
                  onClick={() => {
                    setOpen(m);
                    if (!m.is_read) update.mutate({ id: m.id, patch: { is_read: true } });
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${m.is_read ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground"}`}
                    >
                      {m.kind}
                    </span>
                    <span className="truncate font-semibold text-sm">
                      {m.name ?? m.email ?? "Anonymous"}
                    </span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {new Date(m.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {m.subject ?? m.message}
                  </p>
                </button>
                <button
                  onClick={() =>
                    update.mutate({ id: m.id, patch: { is_archived: !m.is_archived } })
                  }
                  title={m.is_archived ? "Unarchive" : "Archive"}
                  className="grid size-8 place-items-center rounded-full hover:bg-muted"
                >
                  <Archive className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4"
          onClick={() => setOpen(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl border border-border/60 bg-card shadow-2xl"
          >
            <div className="border-b border-border/60 p-6">
              <p className="text-xs font-bold uppercase text-primary">{open.kind}</p>
              <h3 className="mt-1 font-serif text-2xl">{open.subject ?? "(no subject)"}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                From <b>{open.name ?? "—"}</b> · {open.email ?? "—"} · {open.phone ?? "—"} ·{" "}
                {new Date(open.created_at).toLocaleString()}
              </p>
            </div>
            <div className="p-6">
              <p className="whitespace-pre-wrap text-sm">{open.message}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-border/60 p-4">
              {open.email && (
                <a
                  href={`mailto:${open.email}?subject=Re: ${encodeURIComponent(open.subject ?? "")}`}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                >
                  <Check className="size-4" /> Reply by email
                </a>
              )}
              <button
                onClick={() => confirm("Delete?") && del.mutate(open.id)}
                className="inline-flex items-center gap-2 rounded-full border border-destructive/30 px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-4" /> Delete
              </button>
              <button
                onClick={() => setOpen(null)}
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
