import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useOrders, type Order, type OrderStatus } from "@/lib/store";
import { supabase as sb } from "@/integrations/supabase/client";

/**
 * Cross-device live order sync.
 *
 * Orders live client-side (localStorage), so we can't just subscribe to a DB
 * row. Instead every device that has an order id joins a Supabase Realtime
 * broadcast channel `order:<id>` and gossips:
 *   - `hello`    — "I just joined, does anyone have the current state?"
 *   - `snapshot` — full Order payload (reply to hello)
 *   - `patch`    — partial update (status change, reschedule, cancel, eta)
 *
 * This keeps the LiveTrackingMap position, ETA, and stage perfectly synced
 * across tabs, phone + laptop, etc. as long as both devices know the id
 * (which the customer gets from checkout / order history).
 */

type PatchPayload = {
  status?: OrderStatus;
  delivery?: Partial<Order["delivery"]>;
  statusHistory?: Partial<Record<OrderStatus, number>>;
};

export type RiderProgressPayload = {
  id: string;
  /** 0..1 progress from farm hub to destination */
  t: number;
  etaMinutes?: number;
  at: number;
};

const riderListeners = new Map<string, Set<(p: RiderProgressPayload) => void>>();

export function broadcastRiderProgress(id: string, t: number, etaMinutes?: number) {
  const ch = channels.get(id);
  if (!ch) return;
  void ch.send({
    type: "broadcast",
    event: "rider",
    payload: { id, t, etaMinutes, at: Date.now() } satisfies RiderProgressPayload,
  });
}

export function subscribeRiderProgress(id: string, cb: (p: RiderProgressPayload) => void) {
  let set = riderListeners.get(id);
  if (!set) {
    set = new Set();
    riderListeners.set(id, set);
  }
  set.add(cb);
  return () => {
    set!.delete(cb);
    if (set!.size === 0) riderListeners.delete(id);
  };
}

const channels = new Map<string, ReturnType<typeof supabase.channel>>();
const refCount = new Map<string, number>();

function channelName(id: string) {
  return `order:${id}`;
}

function getOrCreate(id: string) {
  let ch = channels.get(id);
  if (!ch) {
    ch = supabase.channel(channelName(id), {
      config: { broadcast: { self: false, ack: false } },
    });
    channels.set(id, ch);
  }
  return ch;
}

/** Broadcast a partial update to every other device watching this order. */
export function broadcastOrderPatch(id: string, patch: PatchPayload) {
  const ch = channels.get(id);
  if (!ch) return;
  void ch.send({ type: "broadcast", event: "patch", payload: { id, ...patch } });
}

/** Broadcast a full order snapshot (used to onboard a newly-joined device). */
function broadcastSnapshot(id: string, order: Order) {
  const ch = channels.get(id);
  if (!ch) return;
  void ch.send({ type: "broadcast", event: "snapshot", payload: order });
}

function applyPatch(id: string, patch: PatchPayload) {
  useOrders.setState((st) => ({
    orders: st.orders.map((o) => {
      if (o.id !== id) return o;
      return {
        ...o,
        status: patch.status ?? o.status,
        delivery: patch.delivery ? { ...o.delivery, ...patch.delivery } : o.delivery,
        statusHistory: patch.statusHistory
          ? { ...(o.statusHistory ?? {}), ...patch.statusHistory }
          : o.statusHistory,
      };
    }),
  }));
}

function upsertSnapshot(order: Order) {
  useOrders.setState((st) => {
    const idx = st.orders.findIndex((o) => o.id === order.id);
    if (idx === -1) return { orders: [order, ...st.orders] };
    // Prefer the freshest status/delivery info from the snapshot.
    const next = [...st.orders];
    next[idx] = { ...next[idx], ...order };
    return { orders: next };
  });
}

/**
 * Subscribe the current device to live updates for one order id.
 * Safe to call from multiple components — channels are refcounted.
 */
export function useOrderRealtime(id: string | undefined) {
  useEffect(() => {
    if (!id) return;
    const ch = getOrCreate(id);
    const count = (refCount.get(id) ?? 0) + 1;
    refCount.set(id, count);

    const handlePatch = (msg: { payload: PatchPayload & { id: string } }) => {
      if (!msg.payload || msg.payload.id !== id) return;
      applyPatch(id, msg.payload);
    };
    const handleHello = () => {
      const local = useOrders.getState().orders.find((o) => o.id === id);
      if (local) broadcastSnapshot(id, local);
    };
    const handleSnapshot = (msg: { payload: Order }) => {
      if (!msg.payload || msg.payload.id !== id) return;
      upsertSnapshot(msg.payload);
    };

    ch.on("broadcast", { event: "patch" }, handlePatch);
    ch.on("broadcast", { event: "hello" }, handleHello);
    ch.on("broadcast", { event: "snapshot" }, handleSnapshot);
    const handleRider = (msg: { payload: RiderProgressPayload }) => {
      if (!msg.payload || msg.payload.id !== id) return;
      riderListeners.get(id)?.forEach((cb) => cb(msg.payload));
    };
    ch.on("broadcast", { event: "rider" }, handleRider);

    // Polling fallback: if the channel never reaches SUBSCRIBED, or as a
    // safety net, poll the DB copy every 20s for orders whose id is a UUID
    // (client-only "VG-####" ids have no DB row to poll).
    let poll: ReturnType<typeof setInterval> | null = null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (isUuid) {
      poll = setInterval(async () => {
        try {
          const { data } = await sb
            .from("orders")
            .select("status,updated_at")
            .eq("id", id)
            .maybeSingle();
          if (data?.status) {
            const cur = useOrders.getState().orders.find((o) => o.id === id);
            if (cur && cur.status !== data.status) {
              applyPatch(id, { status: data.status as OrderStatus });
            }
          }
        } catch {
          /* offline, ignore */
        }
      }, 20_000);
    }

    if (count === 1) {
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void ch.send({ type: "broadcast", event: "hello", payload: { id } });
        }
      });
    } else {
      // Already subscribed on this device — just say hi so peers resnapshot.
      void ch.send({ type: "broadcast", event: "hello", payload: { id } });
    }

    return () => {
      const left = (refCount.get(id) ?? 1) - 1;
      if (poll) clearInterval(poll);
      if (left <= 0) {
        refCount.delete(id);
        const existing = channels.get(id);
        if (existing) {
          void supabase.removeChannel(existing);
          channels.delete(id);
        }
      } else {
        refCount.set(id, left);
      }
    };
  }, [id]);
}
