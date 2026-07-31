import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { recheckOrderPayment } from "@/lib/order-confirm.functions";

export type LivePayment = {
  status: string | null;
  paymentStatus: string | null;
  transactionId: string | null;
  checkedAt: number | null;
  polling: boolean;
  error: string | null;
};

const SETTLED = new Set(["paid", "failed", "refunded"]);

/**
 * Live payment state for one order.
 *
 * Polls the order row every `intervalMs` (cheap, RLS-scoped read) and, every
 * `gatewayEvery` ticks, asks the server to reconcile against Razorpay so a
 * missed webhook still resolves without a page refresh.
 */
export function usePaymentPoll(
  orderId: string | null,
  enabled: boolean,
  opts?: { intervalMs?: number; gatewayEvery?: number; stopWhenSettled?: boolean },
) {
  const intervalMs = opts?.intervalMs ?? 4000;
  const gatewayEvery = opts?.gatewayEvery ?? 3;
  const stopWhenSettled = opts?.stopWhenSettled ?? true;
  const recheck = useServerFn(recheckOrderPayment);
  const [state, setState] = useState<LivePayment>({
    status: null,
    paymentStatus: null,
    transactionId: null,
    checkedAt: null,
    polling: false,
    error: null,
  });
  const tick = useRef(0);
  const busy = useRef(false);

  const check = useCallback(
    async (forceGateway = false) => {
      if (!orderId || busy.current) return;
      busy.current = true;
      setState((s) => ({ ...s, polling: true }));
      try {
        const { data, error } = await supabase
          .from("orders")
          .select("status, payment_status, transaction_id")
          .eq("id", orderId)
          .maybeSingle();
        if (error) throw new Error(error.message);
        let row = data as { status: string; payment_status: string; transaction_id: string | null } | null;
        const unsettled = !row || !SETTLED.has(row.payment_status);
        if (unsettled && (forceGateway || tick.current % gatewayEvery === 0)) {
          try {
            const r = await recheck({ data: { orderId } });
            row = {
              status: r.status ?? row?.status ?? "pending",
              payment_status: r.payment_status ?? row?.payment_status ?? "pending",
              transaction_id: r.transaction_id ?? row?.transaction_id ?? null,
            };
          } catch {
            /* gateway hiccup — the next tick retries */
          }
        }
        setState({
          status: row?.status ?? null,
          paymentStatus: row?.payment_status ?? null,
          transactionId: row?.transaction_id ?? null,
          checkedAt: Date.now(),
          polling: false,
          error: null,
        });
      } catch (e) {
        setState((s) => ({ ...s, polling: false, checkedAt: Date.now(), error: (e as Error).message }));
      } finally {
        tick.current += 1;
        busy.current = false;
      }
    },
    [orderId, gatewayEvery, recheck],
  );

  useEffect(() => {
    if (!orderId || !enabled) return;
    if (stopWhenSettled && state.paymentStatus && SETTLED.has(state.paymentStatus)) return;
    void check();
    const t = setInterval(() => void check(), intervalMs);
    const onFocus = () => void check(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [orderId, enabled, intervalMs, check, stopWhenSettled, state.paymentStatus]);

  useEffect(() => {
    if (!orderId || !enabled) return;
    const channel = supabase
      .channel(`order-payment-${orderId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` },
        (payload) => {
          const row = payload.new as { status?: string; payment_status?: string; transaction_id?: string | null };
          setState((s) => ({
            ...s,
            status: row.status ?? s.status,
            paymentStatus: row.payment_status ?? s.paymentStatus,
            transactionId: row.transaction_id ?? s.transactionId,
            checkedAt: Date.now(),
          }));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [orderId, enabled]);

  return { ...state, refresh: () => check(true), settled: !!state.paymentStatus && SETTLED.has(state.paymentStatus) };
}
