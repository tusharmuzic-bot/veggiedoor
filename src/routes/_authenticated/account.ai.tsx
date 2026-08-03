import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Sparkles, Pin, Archive, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ErrorState } from "@/components/veggie/AsyncState";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/ai")({
  component: AiConversationsPage,
  head: () => ({
    meta: [{ title: "AI conversations · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type Conv = {
  id: string;
  title: string;
  pinned: boolean;
  archived: boolean;
  last_message_at: string;
};

function AiConversationsPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Conv[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    const { data, error } = await supabase
      .from("ai_conversations")
      .select("id, title, pinned, archived, last_message_at")
      .eq("user_id", user.id)
      .order("pinned", { ascending: false })
      .order("last_message_at", { ascending: false });
    if (error) setLoadError(error.message);
    setRows((data ?? []) as Conv[]);
    setLoading(false);
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);

  async function togglePin(id: string, pinned: boolean) {
    await supabase
      .from("ai_conversations")
      .update({ pinned: !pinned } as never)
      .eq("id", id);
    load();
  }
  async function archive(id: string, archived: boolean) {
    await supabase
      .from("ai_conversations")
      .update({ archived: !archived } as never)
      .eq("id", id);
    load();
  }
  async function remove(id: string) {
    if (!confirm("Delete this conversation?")) return;
    await supabase.from("ai_conversations").delete().eq("id", id);
    toast.success("Deleted");
    load();
  }
  async function rename(id: string, current: string) {
    const title = prompt("Rename conversation", current);
    if (!title) return;
    await supabase
      .from("ai_conversations")
      .update({ title } as never)
      .eq("id", id);
    load();
  }
  async function create() {
    if (!user) return;
    const { error } = await supabase
      .from("ai_conversations")
      .insert({ user_id: user.id, title: "New conversation" } as never);
    if (error) return toast.error("Could not create", { description: error.message });
    toast.success("Conversation created — open the AI assistant to continue chatting");
    load();
  }

  const active = rows.filter((r) => !r.archived);
  const archived = rows.filter((r) => r.archived);

  return (
    <AccountShell
      title="AI conversations"
      description="Your chats with the VeggieDoor nutrition assistant."
    >
      <div className="mb-4 flex justify-end">
        <button
          onClick={create}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" /> New conversation
        </button>
      </div>
      {loading ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : loadError ? (
        <ErrorState
          message={loadError}
          onRetry={() => {
            setLoading(true);
            void load();
          }}
        />
      ) : (
        <>
          <SectionHeading title="Active" />
          {active.length === 0 ? (
            <GlassPanel className="text-center text-sm text-muted-foreground">
              <Sparkles className="mx-auto mb-2 size-6 text-primary" />
              Start a conversation using the AI assistant on any page — it will show up here.
            </GlassPanel>
          ) : (
            <ul className="space-y-2">
              {active.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 p-4"
                >
                  <Sparkles className="size-4 text-primary" />
                  <button
                    onClick={() => rename(c.id, c.title)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="font-medium text-foreground truncate">{c.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Updated {new Date(c.last_message_at).toLocaleString("en-IN")}
                    </p>
                  </button>
                  <button
                    onClick={() => togglePin(c.id, c.pinned)}
                    aria-label="Pin"
                    className={`grid size-9 place-items-center rounded-full ${c.pinned ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}
                  >
                    <Pin className="size-4" />
                  </button>
                  <button
                    onClick={() => archive(c.id, c.archived)}
                    aria-label="Archive"
                    className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  >
                    <Archive className="size-4" />
                  </button>
                  <button
                    onClick={() => remove(c.id)}
                    aria-label="Delete"
                    className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {archived.length > 0 && (
            <>
              <SectionHeading title="Archived" />
              <ul className="space-y-2 opacity-70">
                {archived.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 p-4"
                  >
                    <Archive className="size-4 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{c.title}</p>
                    </div>
                    <button
                      onClick={() => archive(c.id, c.archived)}
                      className="rounded-full border border-border/60 px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                    >
                      Restore
                    </button>
                    <button
                      onClick={() => remove(c.id)}
                      aria-label="Delete"
                      className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </AccountShell>
  );
}
