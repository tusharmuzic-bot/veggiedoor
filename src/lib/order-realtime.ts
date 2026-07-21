import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useOrders, type Order, type OrderStatus } from "@/lib/store";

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
};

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