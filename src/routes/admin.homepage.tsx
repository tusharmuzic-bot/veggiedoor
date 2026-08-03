import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { GripVertical, Loader2, Save, Eye, EyeOff } from "lucide-react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { logAdminAction } from "@/lib/admin-audit";
import { markSaved } from "@/lib/propagation-metrics";
import { broadcastCmsChange } from "@/lib/realtime-cache";

export const Route = createFileRoute("/admin/homepage")({
  component: HomepageAdmin,
  head: () => ({
    meta: [
      { title: "Homepage sections · Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Section = {
  id: string;
  key: string;
  title: string | null;
  subtitle: string | null;
  display_order: number;
  is_active: boolean;
};

function HomepageAdmin() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-homepage-sections"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("homepage_sections" as never)
        .select("id,key,title,subtitle,display_order,is_active")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data as unknown as Section[]) ?? [];
    },
  });

  const [items, setItems] = useState<Section[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (data) {
      setItems(data);
      setDirty(false);
    }
  }, [data]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((s) => s.id === active.id);
    const newIndex = items.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    setItems((cur) => arrayMove(cur, oldIndex, newIndex));
    setDirty(true);
  };

  const toggleActive = (id: string) => {
    setItems((cur) => cur.map((s) => (s.id === id ? { ...s, is_active: !s.is_active } : s)));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const before = data ?? [];
      const updates = items.map((s, i) => ({ id: s.id, display_order: i, is_active: s.is_active }));
      // Send one update per row (Supabase can't upsert without full row).
      for (const u of updates) {
        const orig = before.find((b) => b.id === u.id);
        if (orig && orig.display_order === u.display_order && orig.is_active === u.is_active)
          continue;
        const { error } = await supabase
          .from("homepage_sections" as never)
          .update({ display_order: u.display_order, is_active: u.is_active } as never)
          .eq("id", u.id);
        if (error) throw error;
      }
      broadcastCmsChange({ table: "homepage_sections", op: "update" });
      qc.invalidateQueries({ queryKey: ["site-bundle"] });
      qc.invalidateQueries({ queryKey: ["admin-homepage-sections"] });
      await logAdminAction("homepage.reorder", "homepage_sections", null, {
        before: before.map((b) => ({
          id: b.id,
          key: b.key,
          display_order: b.display_order,
          is_active: b.is_active,
        })),
        after: updates,
      });
      void markSaved("homepage_sections", "*");
      toast.success("Homepage order saved");
      setDirty(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl">Homepage sections</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Drag to reorder. The storefront renders strictly in this order.
          </p>
        </div>
        <button
          onClick={save}
          disabled={!dirty || saving}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {dirty ? "Save order" : "Saved"}
        </button>
      </div>

      {isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {items.map((s, idx) => (
                <Row key={s.id} section={s} index={idx} onToggle={() => toggleActive(s.id)} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </section>
  );
}

function Row({
  section,
  index,
  onToggle,
}: {
  section: Section;
  index: number;
  onToggle: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4"
    >
      <button
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder"
        className="grid size-9 cursor-grab place-items-center rounded-full text-muted-foreground hover:bg-muted active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <div className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-bold">
        {index + 1}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{section.title || section.key}</p>
        <p className="truncate text-xs text-muted-foreground">
          <code className="rounded bg-muted px-1">{section.key}</code>
          {section.subtitle ? ` · ${section.subtitle}` : ""}
        </p>
      </div>
      <button
        onClick={onToggle}
        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
          section.is_active
            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {section.is_active ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
        {section.is_active ? "Active" : "Hidden"}
      </button>
    </li>
  );
}
