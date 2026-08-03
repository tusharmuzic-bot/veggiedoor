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
  opts?: {
    intervalMs?: number;
    maxIntervalMs?: number;
    backoffFactor?: number;
    maxDurationMs?: number;
    gatewayEvery?: number;
    stopWhenSettled?: boolean;
  },
) {
  const baseIntervalMs = opts?.intervalMs ?? 2500;
  const maxIntervalMs = opts?.maxIntervalMs ?? 30000;
  const backoffFactor = opts?.backoffFactor ?? 1.6;
  const maxDurationMs = opts?.maxDurationMs ?? 10 * 60 * 1000;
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
  const settledRef = useRef(false);
  const delayRef = useRef(baseIntervalMs);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [stopped, setStopped] = useState(false);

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
        let row = data as {
          status: string;
          payment_status: string;
          transaction_id: string | null;
        } | null;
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
        if (row && SETTLED.has(row.payment_status)) settledRef.current = true;
      } catch (e) {
        setState((s) => ({
          ...s,
          polling: false,
          checkedAt: Date.now(),
          error: (e as Error).message,
        }));
      } finally {
        tick.current += 1;
        busy.current = false;
      }
    },
    [orderId, gatewayEvery, recheck],
  );

  // Self-scheduling loop: each poll waits longer than the last (exponential
  // backoff, capped), pauses while the tab is hidden, and stops entirely once
  // the payment reaches a final state or the overall budget runs out.
  useEffect(() => {
    if (!orderId || !enabled) return;
    settledRef.current = false;
    delayRef.current = baseIntervalMs;
    setStopped(false);
    const startedAt = Date.now();
    let cancelled = false;

    const clear = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
    };

    const schedule = () => {
      clear();
      if (cancelled) return;
      if (stopWhenSettled && settledRef.current) {
        setStopped(true);
        return;
      }
      if (Date.now() - startedAt > maxDurationMs) {
        setStopped(true);
        return;
      }
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        // Paused — the visibility listener resumes the loop.
        return;
      }
      timerRef.current = setTimeout(async () => {
        await check();
        delayRef.current = Math.min(Math.round(delayRef.current * backoffFactor), maxIntervalMs);
        schedule();
      }, delayRef.current);
    };

    void check().then(() => schedule());

    const resume = () => {
      if (cancelled || settledRef.current) return;
      delayRef.current = baseIntervalMs; // fresh attention → poll promptly again
      void check(true).then(() => schedule());
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") resume();
      else clear();
    };
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      clear();
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [
    orderId,
    enabled,
    baseIntervalMs,
    maxIntervalMs,
    backoffFactor,
    maxDurationMs,
    check,
    stopWhenSettled,
  ]);

  useEffect(() => {
    if (!orderId || !enabled) return;
    const channel = supabase
      .channel(`order-payment-${orderId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` },
        (payload) => {
          const row = payload.new as {
            status?: string;
            payment_status?: string;
            transaction_id?: string | null;
          };
          if (row.payment_status && SETTLED.has(row.payment_status)) settledRef.current = true;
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

  const settled = !!state.paymentStatus && SETTLED.has(state.paymentStatus);
  return {
    ...state,
    settled,
    stopped: stopped || settled,
    nextCheckInMs: settled || stopped ? null : delayRef.current,
    refresh: () => {
      delayRef.current = baseIntervalMs;
      return check(true);
    },
  };
}
