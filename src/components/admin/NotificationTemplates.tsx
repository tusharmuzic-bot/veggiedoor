import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Pencil, Trash2, X, Save } from "lucide-react";
import { toast } from "sonner";
import { 
  getNotificationTemplates, 
  saveNotificationTemplate, 
  deleteNotificationTemplate 
} from "@/lib/notification-templates.functions";

type Template = {
  id?: string;
  category: string;
  status: string | null;
  title_template: string;
  body_template: string;
  cta_label: string | null;
  cta_link_template: string | null;
};

const CATEGORIES = [
  "order_update",
  "delivery_update",
  "flash_sale",
  "discount",
  "coupon",
  "new_product",
  "limited_stock",
  "back_in_stock",
  "recipe",
  "blog",
  "announcement",
  "custom"
];

const ORDER_STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" }
];

export function NotificationTemplates() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Partial<Template> | null>(null);

  const { data: templates, isLoading } = useQuery({
    queryKey: ["notification-templates"],
    queryFn: () => getNotificationTemplates()
  });

  const saveMutation = useMutation({
    mutationFn: (data: Template) => saveNotificationTemplate({ data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notification-templates"] });
      setEditing(null);
      toast.success("Template saved successfully");
    },
    onError: (e: any) => toast.error(e.message)
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteNotificationTemplate({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notification-templates"] });
      toast.success("Template deleted");
    }
  });

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading templates...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Notification Templates</h3>
        <button
          onClick={() => setEditing({ category: "order_update", title_template: "", body_template: "" })}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="size-4" /> Add template
        </button>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Title Template</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {templates?.map((t: any) => (
              <tr key={t.id}>
                <td className="px-4 py-3 font-medium capitalize">{t.category.replace('_', ' ')}</td>
                <td className="px-4 py-3">
                  {t.status ? (
                    <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                      {t.status}
                    </span>
                  ) : "—"}
                </td>
                <td className="px-4 py-3 truncate max-w-[200px]">{t.title_template}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      onClick={() => setEditing(t)}
                      className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("Delete template?")) deleteMutation.mutate(t.id);
                      }}
                      className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {templates?.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                  No custom templates yet. System defaults will be used.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setEditing(null)}>
          <div className="w-full max-w-xl rounded-2xl border border-border/60 bg-card shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <p className="font-semibold">{editing.id ? "Edit Template" : "New Template"}</p>
              <button onClick={() => setEditing(null)} className="grid size-7 place-items-center rounded-full hover:bg-muted">
                <X className="size-4" />
              </button>
            </div>
            <form 
              onSubmit={e => {
                e.preventDefault();
                saveMutation.mutate(editing as Template);
              }}
              className="p-5 space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Category
                  <select
                    value={editing.category}
                    onChange={e => setEditing({ ...editing, category: e.target.value })}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  >
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Order Status (Optional)
                  <select
                    value={editing.status || ""}
                    onChange={e => setEditing({ ...editing, status: e.target.value || null })}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  >
                    <option value="">Any Status</option>
                    {ORDER_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </label>
              </div>

              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Title Template
                <input
                  required
                  value={editing.title_template}
                  onChange={e => setEditing({ ...editing, title_template: e.target.value })}
                  placeholder="e.g. Order #{{order_number}} confirmed!"
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>

              <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Body Template
                <textarea
                  required
                  value={editing.body_template}
                  onChange={e => setEditing({ ...editing, body_template: e.target.value })}
                  placeholder="Use {{name}}, {{order_number}}, {{order_id}} as placeholders."
                  rows={4}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                />
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA Label
                  <input
                    value={editing.cta_label || ""}
                    onChange={e => setEditing({ ...editing, cta_label: e.target.value || null })}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  CTA Link Template
                  <input
                    value={editing.cta_link_template || ""}
                    onChange={e => setEditing({ ...editing, cta_link_template: e.target.value || null })}
                    placeholder="/account/orders/{{order_id}}"
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal normal-case tracking-normal text-foreground"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="rounded-full px-4 py-2 text-sm hover:bg-muted">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 flex items-center gap-2"
                >
                  <Save className="size-4" /> Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
