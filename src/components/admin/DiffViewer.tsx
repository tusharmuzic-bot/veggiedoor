import { ArrowRight, Loader2, RotateCcw, X, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logAdminAction } from "@/lib/admin-audit";
import { useAdminRoles } from "@/hooks/use-admin-roles";
import { canPerform } from "@/lib/admin-permissions";

/**
 * Renders a field-by-field diff between two JSON snapshots and (for
 * supported entity/action pairs) offers a one-click rollback.
 */
export type DiffMeta = {
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
};

export type DiffRow = {
  id: string;
  action: string;
  entity: string | null;
  entity_id: string | null;
  metadata: (Record<string, unknown> & DiffMeta) | null;
  actor_email?: string | null;
  created_at: string;
};

const ROLLBACKABLE = new Set([
  "product.update",
  "product.publish",
  "product.unpublish",
  "product.delete",
  "category.update",
  "category.delete",
  "site_settings.update",
  "page_seo.update",
  "page_seo.publish",
  "homepage_sections.update",
  "homepage.reorder",
  "hero.publish",
  "site_content.update",
]);

export function canRollback(row: DiffRow): boolean {
  if (!ROLLBACKABLE.has(row.action)) return false;
  // Bulk actions (like homepage.reorder) restore an array snapshot from
  // metadata.before instead of a single row, so entity_id is optional.
  if (!row.entity_id && !BULK_ACTIONS.has(row.action)) return false;
  return !!row.metadata?.before;
}

const BULK_ACTIONS = new Set(["homepage.reorder"]);

function fmt(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function diffFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): { field: string; from: unknown; to: unknown }[] {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const rows: { field: string; from: unknown; to: unknown }[] = [];
  for (const k of keys) {
    if (["id", "created_at", "updated_at"].includes(k)) continue;
    const a = before?.[k];
    const b = after?.[k];
    if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null))
      rows.push({ field: k, from: a, to: b });
  }
  return rows.sort((a, b) => a.field.localeCompare(b.field));
}

export function DiffViewer({
  row,
  open,
  onClose,
  onRolledBack,
}: {
  row: DiffRow | null;
  open: boolean;
  onClose: () => void;
  onRolledBack: () => void;
}) {
  const [rolling, setRolling] = useState(false);
  const { roles } = useAdminRoles();
  const allowRollback = canPerform(roles, "audit.rollback");
  if (!open || !row) return null;
  const before = (row.metadata?.before ?? {}) as Record<string, unknown>;
  const after = (row.metadata?.after ?? {}) as Record<string, unknown>;
  const changes = diffFields(before, after);
  const rollbackable = canRollback(row) && allowRollback;

  const rollback = async () => {
    if (!rollbackable || !row.entity_id) return;
    // Bulk reorder rollback: restore each row's display_order + is_active.
    if (row.action === "homepage.reorder") {
      setRolling(true);
      try {
        const snap = (row.metadata?.before ?? []) as {
          id: string;
          display_order: number;
          is_active: boolean;
        }[];
        for (const s of snap) {
          const { error } = await supabase
            .from("homepage_sections" as never)
            .update({ display_order: s.display_order, is_active: s.is_active } as never)
            .eq("id", s.id);
          if (error) throw error;
        }
        await logAdminAction("homepage.reorder.rollback", "homepage_sections", null, {
          source_log_id: row.id,
        });
        toast.success("Homepage order restored");
        onRolledBack();
        onClose();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Rollback failed");
      } finally {
        setRolling(false);
      }
      return;
    }
    setRolling(true);
    try {
      const table = row.entity as string | null;
      if (!table) throw new Error("Unknown entity");
      // site_settings uses `key` as its lookup, everything else uses `id`.
      const keyCol = (table === "site_settings" || table === "site_content") ? "key" : "id";
      // Cast to any to bridge cross-table Supabase generics.
      const client = supabase as unknown as {
        from: (t: string) => {
          insert: (p: Record<string, unknown>) => Promise<{ error: unknown }>;
          update: (p: Record<string, unknown>) => {
            eq: (c: string, v: string) => Promise<{ error: unknown }>;
          };
        };
      };

      if (row.action.endsWith(".delete")) {
        const payload = { ...before } as Record<string, unknown>;
        const { error } = await client.from(table).insert(payload);
        if (error) throw error as Error;
      } else {
        const payload: Record<string, unknown> = { ...before };
        delete payload.id;
        delete payload.created_at;
        delete payload.updated_at;
        const { error } = await client.from(table).update(payload).eq(keyCol, row.entity_id!);
        if (error) throw error as Error;
      }

      await logAdminAction(`${row.entity}.rollback`, row.entity, row.entity_id, {
        source_log_id: row.id,
        source_action: row.action,
        restored_from: before,
      });
      toast.success("Rolled back");
      onRolledBack();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Rollback failed");
    } finally {
      setRolling(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex w-full max-w-3xl max-h-[92vh] flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          <div className="min-w-0">
            <h3 className="font-serif text-2xl">Change diff</h3>
            <p className="truncate text-xs text-muted-foreground">
              {row.action} · {row.entity} {row.entity_id ? `· ${row.entity_id}` : ""} ·{" "}
              {new Date(row.created_at).toLocaleString()}
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          {changes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No field-level changes captured for this event.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {changes.map((c) => (
                <li
                  key={c.field}
                  className="grid grid-cols-[10rem,1fr] gap-2 rounded-xl bg-muted/40 p-2"
                >
                  <span className="font-mono text-xs text-muted-foreground">{c.field}</span>
                  <span className="min-w-0 text-xs">
                    <span className="mr-1 rounded bg-destructive/10 px-1 text-destructive line-through">
                      {fmt(c.from)}
                    </span>
                    <ArrowRight className="mx-1 inline size-3 text-muted-foreground" />
                    <span className="ml-1 rounded bg-primary/10 px-1 text-primary">
                      {fmt(c.to)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-border/60 bg-muted/30 px-6 py-3">
          <p className="text-xs text-muted-foreground">
            {rollbackable ? (
              "Rollback will restore the “before” snapshot exactly and log a new audit entry."
            ) : canRollback(row) && !allowRollback ? (
              <span className="inline-flex items-center gap-1 text-amber-700">
                <ShieldAlert className="size-3" /> Only admins can roll back changes.
              </span>
            ) : (
              "This event doesn't include a rollback-safe snapshot."
            )}
          </p>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              Close
            </button>
            {rollbackable && (
              <button
                onClick={rollback}
                disabled={rolling}
                className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-5 py-2 text-sm font-semibold text-destructive-foreground disabled:opacity-60"
              >
                {rolling ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <RotateCcw className="size-4" />
                )}{" "}
                Roll back
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
