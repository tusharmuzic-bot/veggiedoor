// Realtime admin notification bus:
//   - Subscribes to `admin_notifications` INSERTs and `orders` INSERTs
//   - Shows a toast card for each new order and plays the notify SFX
//   - Invalidates queries so admin dashboard/orders lists refresh live
//   - Sound is toggleable per-admin via localStorage
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { playSfx } from "@/lib/sfx";
import { formatINR } from "@/lib/veggie-data";

const SOUND_KEY = "veggiedoor:admin-sound-enabled";

export function isAdminSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(SOUND_KEY) !== "0";
}

export function setAdminSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SOUND_KEY, enabled ? "1" : "0");
}

type NewOrderPayload = {
  id: string;
  order_number: string;
  total: number | string;
  status: string;
  payment_status: string;
  address_snapshot: {
    name?: string;
    recipient_name?: string;
    phone?: string;
    city?: string;
  } | null;
};

export function AdminNotificationProvider() {
  const qc = useQueryClient();
  // Guard against React 18 StrictMode double-mount duplicating notifications.
  const seen = useRef<Set<string>>(new Set());

  useEffect(() => {
    const channel = supabase
      .channel("admin-order-events")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, (msg) => {
        const row = msg.new as NewOrderPayload;
        if (!row?.id || seen.current.has(row.id)) return;
        seen.current.add(row.id);

        const customer =
          row.address_snapshot?.name || row.address_snapshot?.recipient_name || "Customer";
        const total = formatINR(Number(row.total) || 0);

        toast.custom(
          (t) => (
            <div className="flex items-start gap-3 rounded-2xl border border-primary/30 bg-card p-4 shadow-lg">
              <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                <Bell className="size-4" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">
                  New order
                </p>
                <p className="mt-0.5 font-semibold text-foreground truncate">
                  {row.order_number} · {total}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {customer}
                  {row.address_snapshot?.city ? ` · ${row.address_snapshot.city}` : ""} ·{" "}
                  {row.payment_status}
                </p>
              </div>
              <div className="flex flex-col gap-1">
                <a
                  href={`/admin/orders/${row.id}`}
                  className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground hover:brightness-95"
                  onClick={() => toast.dismiss(t)}
                >
                  Open
                </a>
                <button
                  onClick={() => toast.dismiss(t)}
                  className="rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ),
          { duration: 8000 },
        );

        if (isAdminSoundEnabled()) playSfx("notify");

        qc.invalidateQueries({ queryKey: ["admin-orders"] });
        qc.invalidateQueries({ queryKey: ["admin-dashboard-stats"] });
        qc.invalidateQueries({ queryKey: ["admin-notifications"] });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, () => {
        qc.invalidateQueries({ queryKey: ["admin-orders"] });
        qc.invalidateQueries({ queryKey: ["admin-dashboard-stats"] });
        qc.invalidateQueries({ queryKey: ["admin-order-detail"] });
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "order_status_events" },
        () => {
          qc.invalidateQueries({ queryKey: ["admin-order-detail"] });
          qc.invalidateQueries({ queryKey: ["order-timeline"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);

  return null;
}
