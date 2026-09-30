// Admin → Operations → Delivery zones. Edits the `delivery_zones` rows that
// drive the storefront delivery location picker and the live mobile ETA.
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, MapPin, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminSupabase } from "@/integrations/supabase/admin-client";
import { logAdminAction } from "@/lib/admin-audit";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DeliveryZoneMap } from "@/components/admin/DeliveryZoneMap";
import type { DeliveryZone } from "@/lib/delivery-zones";

export const Route = createFileRoute("/admin/delivery-zones")({
  component: AdminDeliveryZones,
  head: () => ({
    meta: [
      { title: "Delivery Zones · VeggieDoor Admin" },
      { name: "description", content: "Manage serviceable areas, delivery windows and per-zone delivery fees." },
      { property: "og:title", content: "Delivery Zones · VeggieDoor Admin" },
      { property: "og:description", content: "Manage serviceable areas, delivery windows and per-zone delivery fees." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Draft = Omit<DeliveryZone, "id"> & { id?: string };

const inputClass =
  "min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

const emptyDraft: Draft = {
  name: "",
  slug: "",
  pincode: "",
  eta_window: "60–90 min",
  delivery_mode: "instant",
  is_serviceable: true,
  delivery_fee_override: null,
  sort_order: 99,
  latitude: null,
  longitude: null,
  radius_km: 3,
};

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function AdminDeliveryZones() {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DeliveryZone | null>(null);

  const zones = useQuery({
    queryKey: ["admin-delivery-zones"],
    queryFn: async () => {
      const { data, error } = await adminSupabase
        .from("delivery_zones")
        .select("id,name,slug,pincode,eta_window,delivery_mode,is_serviceable,delivery_fee_override,sort_order,latitude,longitude,radius_km")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as DeliveryZone[];
    },
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin-delivery-zones"] });
    qc.invalidateQueries({ queryKey: ["delivery-zones"] });
  };

  const save = useMutation({
    mutationFn: async (row: Draft) => {
      const payload = {
        name: row.name.trim(),
        slug: slugify(row.slug || row.name),
        pincode: row.pincode.trim(),
        eta_window: row.eta_window.trim(),
        delivery_mode: row.delivery_mode,
        is_serviceable: row.is_serviceable,
        delivery_fee_override: row.delivery_fee_override,
        sort_order: row.sort_order,
        latitude: row.latitude,
        longitude: row.longitude,
        radius_km: row.radius_km,
      };
      if (!payload.name || !payload.pincode || !payload.eta_window) {
        throw new Error("Area name, PIN code and delivery window are required.");
      }
      if (!/^\d{6}$/.test(payload.pincode)) {
        throw new Error("Enter a valid 6-digit PIN code.");
      }
      if ((payload.latitude == null) !== (payload.longitude == null)) {
        throw new Error("Set both map coordinates, or leave both empty for PIN-only coverage.");
      }
      if (payload.latitude != null && (payload.latitude < -90 || payload.latitude > 90)) {
        throw new Error("Latitude must be between -90 and 90.");
      }
      if (payload.longitude != null && (payload.longitude < -180 || payload.longitude > 180)) {
        throw new Error("Longitude must be between -180 and 180.");
      }
      if (payload.radius_km != null && (payload.radius_km < 0.5 || payload.radius_km > 50)) {
        throw new Error("Delivery radius must be between 0.5 and 50 km.");
      }
      if (row.id) {
        const { error } = await adminSupabase.from("delivery_zones").update(payload).eq("id", row.id);
        if (error) throw error;
      } else {
        const { error } = await adminSupabase.from("delivery_zones").insert(payload);
        if (error) throw error;
      }
      return payload;
    },
    onSuccess: (payload, row) => {
      invalidate();
      setDraft(null);
      void logAdminAction(
        row.id ? "delivery_zone.update" : "delivery_zone.create",
        "delivery_zones",
        row.id ?? null,
        { after: payload },
      );
      toast.success("Delivery zone saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await adminSupabase.from("delivery_zones").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, id) => {
      invalidate();
      setPendingDelete(null);
      void logAdminAction("delivery_zone.delete", "delivery_zones", id, {});
      toast.success("Delivery zone removed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const editing = draft;

  return (
    <div className="grid gap-4">
      <header className="grid gap-2 sm:flex sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
            <MapPin className="size-5 shrink-0 text-primary" aria-hidden /> Delivery zones
          </h1>
          <p className="text-sm text-muted-foreground">
            Areas, delivery windows and per-zone fees. Changes appear live on the storefront location picker.
          </p>
        </div>
        <Button type="button" onClick={() => setDraft({ ...emptyDraft })} className="w-full sm:w-auto">
          <Plus className="mr-2 size-4" aria-hidden /> Add zone
        </Button>
      </header>

      {editing ? (
        <form
          className="grid gap-3 rounded-xl border bg-card p-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(editing);
          }}
        >
          <h2 className="text-sm font-semibold">{editing.id ? "Edit zone" : "New zone"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium">
              Area name
              <input
                className={inputClass}
                value={editing.name}
                onChange={(e) => setDraft({ ...editing, name: e.target.value })}
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              PIN code
              <input
                className={inputClass}
                value={editing.pincode}
                inputMode="numeric"
                onChange={(e) => setDraft({ ...editing, pincode: e.target.value })}
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Delivery window shown to shoppers
              <input
                className={inputClass}
                value={editing.eta_window}
                placeholder="60–90 min"
                onChange={(e) => setDraft({ ...editing, eta_window: e.target.value })}
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Delivery type
              <select
                className={inputClass}
                value={editing.delivery_mode}
                onChange={(e) =>
                  setDraft({ ...editing, delivery_mode: e.target.value as DeliveryZone["delivery_mode"] })
                }
              >
                <option value="instant">Instant</option>
                <option value="scheduled">Scheduled</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Delivery fee override (leave empty to use default pricing)
              <input
                className={inputClass}
                value={editing.delivery_fee_override ?? ""}
                inputMode="decimal"
                onChange={(e) =>
                  setDraft({
                    ...editing,
                    delivery_fee_override: e.target.value === "" ? null : Number(e.target.value) || 0,
                  })
                }
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Display order
              <input
                className={inputClass}
                value={editing.sort_order}
                inputMode="numeric"
                onChange={(e) => setDraft({ ...editing, sort_order: Number(e.target.value) || 0 })}
              />
            </label>
          </div>
          <fieldset className="grid gap-3 rounded-lg border border-border/70 p-3 sm:grid-cols-3">
            <legend className="px-1 text-xs font-semibold">Map coverage</legend>
            <div className="sm:col-span-3">
              <DeliveryZoneMap
                latitude={editing.latitude}
                longitude={editing.longitude}
                radiusKm={editing.radius_km ?? 3}
                onChange={({ lat, lng }) => setDraft({ ...editing, latitude: lat, longitude: lng })}
              />
            </div>
            <label className="grid gap-1 text-xs font-medium">
              Centre latitude
              <input className={inputClass} type="number" min="-90" max="90" step="any" value={editing.latitude ?? ""} onChange={(e) => setDraft({ ...editing, latitude: e.target.value === "" ? null : Number(e.target.value) })} placeholder="32.7266" />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Centre longitude
              <input className={inputClass} type="number" min="-180" max="180" step="any" value={editing.longitude ?? ""} onChange={(e) => setDraft({ ...editing, longitude: e.target.value === "" ? null : Number(e.target.value) })} placeholder="74.8570" />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Radius: {editing.radius_km ?? 3} km
              <input type="range" min="0.5" max="50" step="0.5" value={editing.radius_km ?? 3} onChange={(e) => setDraft({ ...editing, radius_km: Number(e.target.value) })} className="min-h-11 w-full accent-primary" />
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-3">Leave the centre empty to keep using PIN-code matching for this area.</p>
          </fieldset>
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="size-4"
              checked={editing.is_serviceable}
              onChange={(e) => setDraft({ ...editing, is_serviceable: e.target.checked })}
            />
            Currently delivering to this area
          </label>
          <div className="grid gap-2 sm:flex">
            <Button type="submit" disabled={save.isPending} className="w-full sm:w-auto">
              {save.isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
              ) : (
                <Save className="mr-2 size-4" aria-hidden />
              )}
              Save zone
            </Button>
            <Button type="button" variant="outline" onClick={() => setDraft(null)} className="w-full sm:w-auto">
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {zones.isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading delivery zones…</p>
      ) : (
        <div className="grid gap-2">
          {(zones.data ?? []).map((zone) => (
            <div key={zone.id} className="grid gap-2 rounded-xl border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {zone.name}{" "}
                  <span className="text-xs font-normal text-muted-foreground">PIN {zone.pincode}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {zone.eta_window} · {zone.delivery_mode === "instant" ? "Instant" : "Scheduled"}
                  {zone.delivery_fee_override != null ? ` · Fee ₹${zone.delivery_fee_override}` : ""}
                   {zone.latitude != null && zone.longitude != null ? ` · ${zone.radius_km ?? 3} km radius` : " · PIN coverage"}
                  {zone.is_serviceable ? "" : " · Paused"}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button type="button" variant="outline" size="sm" onClick={() => setDraft({ ...zone })}>
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPendingDelete(zone)}
                  disabled={remove.isPending}
                >
                  <Trash2 className="mr-1 size-4" aria-hidden /> Remove
                </Button>
              </div>
            </div>
          ))}
          {(zones.data ?? []).length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No delivery zones configured yet.</p>
          ) : null}
        </div>
      )}
      <ConfirmDialog
        open={pendingDelete != null}
        title="Remove delivery zone?"
        message={pendingDelete ? `${pendingDelete.name} will immediately stop appearing as a delivery zone.` : ""}
        confirmLabel="Remove zone"
        tone="danger"
        loading={remove.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) remove.mutate(pendingDelete.id);
        }}
      />
    </div>
  );
}
