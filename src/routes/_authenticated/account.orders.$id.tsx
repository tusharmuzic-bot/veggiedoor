import { createFileRoute, Link, useParams, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState, useTransition } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  ArrowLeft,
  Radar,
  LifeBuoy,
  RefreshCw,
  FileDown,
  XCircle,
  ShieldCheck,
  Printer,
  AlertCircle,
  RotateCw,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/lib/store";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { formatINR, getProduct } from "@/lib/veggie-data";
import { downloadDbInvoice, type DbOrder, type DbOrderItem } from "@/lib/receipt-db";
import { PaymentTimeline } from "@/components/veggie/PaymentTimeline";
import { PaymentDetailsCard } from "@/components/veggie/PaymentDetailsCard";
import { canCancelOrder, paymentLabel } from "@/lib/razorpay-settlement";
import { recheckOrderPayment } from "@/lib/order-confirm.functions";
import { auditOrderAccess } from "@/lib/order-audit.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/account/orders/$id")({
  component: OrderDetail,
  head: () => ({
    meta: [{ title: "Order Details · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

function OrderDetail() {
  const { id } = useParams({ from: "/_authenticated/account/orders/$id" });
  const { user } = useAuth();
  const navigate = useNavigate();
  const addItem = useCart((s) => s.add);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [order, setOrder] = useState<Record<string, unknown> | null>(null);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [events, setEvents] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [auditKey, setAuditKey] = useState(0);
  const [errorInfo, setErrorInfo] = useState<string | null>(null);
  const recheck = useServerFn(recheckOrderPayment);
  const audit = useServerFn(auditOrderAccess);
  const [syncKey, setSyncKey] = useState(0);

  useEffect(() => {
    if (!user || !id) return;
    (async () => {
      setLoading(true);
      setErrorInfo(null);
      
      try {
        const { data: o, error: orderErr } = await supabase
          .from("orders")
          .select("*")
          .eq("id", id)
          .eq("user_id", user.id)
          .maybeSingle();
        
        if (orderErr) {
          setErrorInfo(`Database error: ${orderErr.message} (Code: ${orderErr.code})`);
        } else if (!o) {
          setErrorInfo("Order not found or permission denied for this ID.");
        }

        const { data: it } = await supabase
          .from("order_items")
          .select("*")
          .eq("order_id", id);
        const { data: ev } = await supabase
          .from("order_status_events")
          .select("*")
          .eq("order_id", id)
          .order("created_at", { ascending: true });

        // Product images are resolved separately
        const rawItems: any[] = it ?? [];
        const productIds = Array.from(
          new Set(rawItems.map((r) => r.product_id).filter(Boolean)),
        ) as string[];
        let imageMap: Record<string, string | null> = {};
        if (productIds.length) {
          const { data: prods } = await supabase
            .from("products")
            .select("id, image_url")
            .in("id", productIds);
          imageMap = Object.fromEntries((prods ?? []).map((p: any) => [p.id, p.image_url]));
        }
        const mappedItems = rawItems.map((item: any) => ({
          ...item,
          product_image:
            item.image_url ?? (item.product_id ? (imageMap[item.product_id] ?? null) : null),
        }));

        setOrder(o as Record<string, unknown> | null);
        setItems(mappedItems as Array<Record<string, unknown>>);
        setEvents((ev ?? []) as Array<Record<string, unknown>>);
        
        // Audit log
        if (o) {
          void audit({ data: { orderId: id, context: "customer_detail" } });
        }
      } catch (err: any) {
        setErrorInfo(`Unexpected error: ${err.message}`);
      } finally {
        if (id) {
          void audit({ data: { orderId: id, context: "customer_detail" } });
        }
        setLoading(false);
      }
    })();
  }, [id, user, syncKey]);

  // Live sync: an admin status/slot/payment change lands here without a reload.
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`customer-order-${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `id=eq.${id}` },
        () => setSyncKey((k) => k + 1),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_status_events", filter: `order_id=eq.${id}` },
        () => setSyncKey((k) => k + 1),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payment_events", filter: `order_id=eq.${id}` },
        () => {
          setSyncKey((k) => k + 1);
          setAuditKey((k) => k + 1);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id]);

  if (loading)
    return (
      <AccountShell title="Order">
        <div className="grid place-items-center py-20">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </AccountShell>
    );
  if (!order)
    return (
      <AccountShell title="Order not found">
        <GlassPanel>
          <div className="flex flex-col items-center justify-center space-y-6 py-8 text-center">
            <div className="rounded-full bg-destructive/10 p-4">
              <AlertCircle className="size-10 text-destructive" />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-xl font-bold">Order Not Found</h2>
              <p className="max-w-md text-muted-foreground">
                We couldn't retrieve the details for this order. This might be due to an incorrect ID, 
                insufficient permissions, or a temporary connection issue.
              </p>
            </div>

            {errorInfo && (
              <div className="w-full max-w-lg rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-left">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-destructive/70">Diagnostics</p>
                <code className="block break-all text-xs font-mono text-destructive">
                  {errorInfo}
                </code>
                <p className="mt-2 text-[10px] text-muted-foreground">
                  Order ID: {id}
                </p>
              </div>
            )}

            {!errorInfo && (
              <div className="rounded-lg bg-muted p-3 font-mono text-xs">
                Order ID: {id}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setSyncKey(s => s + 1)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105 active:scale-95"
              >
                <RotateCw className="size-4" /> Retry
              </button>
              
              <Link
                to="/account/orders"
                search={{ page: 1, q: "", tab: "all" } as any}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-6 py-2.5 text-sm font-semibold hover:bg-muted"
              >
                <ArrowLeft className="size-4" /> Back to orders
              </Link>
            </div>

            <div className="pt-4 text-xs text-muted-foreground">
              Still having trouble? <Link to="/contact" className="underline hover:text-foreground">Contact support</Link>
            </div>
          </div>
        </GlassPanel>
      </AccountShell>
    );

  const total = Number(order.total ?? 0);
  const subtotal = Number(order.subtotal ?? 0);
  const fee = Number(order.delivery_fee ?? 0);
  const discount = Number(order.discount ?? 0);
  const taxes = Number(order.taxes ?? 0);
  const platformFee = Number(order.platform_fee ?? 0);

  function reorder() {
    let added = 0;
    for (const it of items) {
      const slug = (it.product_slug as string | undefined) ?? "";
      const p = slug ? getProduct(slug) : null;
      if (p) {
        addItem(slug, undefined, Number(it.quantity ?? 1));
        added++;
      }
    }
    if (added === 0) {
      toast.error("Those products aren't available right now");
    } else {
      toast.success(`Added ${added} item${added === 1 ? "" : "s"} to cart`);
    }
  }

  async function downloadInvoice(mode: "save" | "print" = "save") {
    if (!order) return;
    try {
      await downloadDbInvoice(
        order as unknown as DbOrder,
        items as unknown as DbOrderItem[],
        (slug) => getProduct(slug)?.name ?? slug,
        mode,
      );
    } catch (e) {
      toast.error("Could not generate invoice", { description: (e as Error).message });
    }
  }

  async function cancelOrder() {
    if (!order || !user) return;
    if (!confirm("Cancel this order? This cannot be undone.")) return;
    setCancelling(true);
    const { error } = await supabase
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", order.id as string)
      .eq("user_id", user.id);
    setCancelling(false);
    if (error) return toast.error("Could not cancel", { description: error.message });
    toast.success("Order cancelled");
    setOrder({ ...order, status: "cancelled" });
  }

  const status = String(order.status);
  const paymentStatus = (order.payment_status as string | null) ?? null;
  const canCancel = canCancelOrder({ status, payment_status: paymentStatus });

  async function recheckPayment() {
    if (!order) return;
    setRechecking(true);
    try {
      const res = await recheck({ data: { orderId: order.id as string } });
      setAuditKey((k) => k + 1);
      if (res.changed) {
        setOrder({
          ...order,
          status: res.status,
          payment_status: res.payment_status,
          transaction_id: res.transaction_id,
        });
        toast.success("Payment status updated", { description: res.reason });
      } else if (res.ok) {
        toast.success(res.reason);
      } else {
        toast.error(res.reason);
      }
    } catch (e) {
      toast.error("Could not re-check payment", { description: (e as Error).message });
    } finally {
      setRechecking(false);
    }
  }

  return (
    <AccountShell
      title={`Order ${order.order_number}`}
      description={`Placed ${new Date(order.created_at as string).toLocaleString("en-IN")}`}
    >
      <div className="mb-4">
        <Link
          to="/account/orders"
          search={{ page: 1, q: "", tab: "all" } as any}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> All orders
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <GlassPanel>
            <SectionHeading
              title="Items"
              action={
                <button
                  onClick={reorder}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1.5 text-xs font-semibold hover:bg-primary/15"
                >
                  <RefreshCw className="size-3" /> Reorder all
                </button>
              }
            />
            <ul className="divide-y divide-border/60">
              {items.map((it) => {
                const slug = (it.product_slug as string | undefined) ?? "";
                const p = slug ? getProduct(slug) : null;
                const name =
                  p?.name ??
                  (it.product_name as string | undefined) ??
                  (it.name as string | undefined) ??
                  "Item";
                const image = p?.image ?? (it.image_url as string | undefined) ?? null;
                const weight = it.weight_grams != null ? ` · ${Number(it.weight_grams)}g` : "";
                return (
                  <li key={it.id as string} className="flex items-center gap-3 py-3">
                    {image && (
                      <Link to="/product/$slug" params={{ slug: slug || '' }} target="_blank">
                        <img src={image} alt="" className="size-14 rounded-xl object-cover hover:opacity-80 transition-opacity" />
                      </Link>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground truncate">{name}</p>
                      <p className="text-xs text-muted-foreground">
                        Qty {String(it.quantity)}
                        {weight} · {formatINR(Number(it.unit_price ?? 0))}
                      </p>
                    </div>
                    <p className="text-sm font-semibold">{formatINR(Number(it.line_total ?? 0))}</p>
                  </li>
                );
              })}
            </ul>
          </GlassPanel>

          <GlassPanel>
            <SectionHeading title="Status timeline" />
            <p className="mb-3 text-xs text-muted-foreground">
              {order.scheduled_at
                ? `Delivery slot: ${new Date(order.scheduled_at as string).toLocaleString("en-IN")}`
                : "Delivery: as soon as possible"}
              {order.estimated_delivery_at
                ? ` · ETA ${new Date(order.estimated_delivery_at as string).toLocaleString("en-IN")}`
                : ""}
            </p>
            <ol className="relative space-y-3 border-l border-border/60 pl-4">
              {events.map((e) => (
                <li key={e.id as string} className="relative">
                  <span className="absolute -left-[19px] top-1.5 grid size-3 place-items-center rounded-full bg-primary" />
                  <p className="text-sm font-semibold text-foreground capitalize">
                    {String(e.status).replace(/_/g, " ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(e.created_at as string).toLocaleString("en-IN")}
                  </p>
                  {e.note ? (
                    <p className="text-xs text-muted-foreground/80 italic">{String(e.note)}</p>
                  ) : null}
                </li>
              ))}
              {events.length === 0 && (
                <li className="text-sm text-muted-foreground">No status events yet.</li>
              )}
            </ol>
          </GlassPanel>

          <GlassPanel>
            <SectionHeading
              title="Payment history"
              action={
                <button
                  onClick={recheckPayment}
                  disabled={rechecking}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/15 disabled:opacity-60"
                >
                  {rechecking ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <ShieldCheck className="size-3" />
                  )}{" "}
                  Re-check payment
                </button>
              }
            />
            <PaymentTimeline orderId={order.id as string} refreshKey={auditKey} />
          </GlassPanel>

          <GlassPanel>
            <SectionHeading title="Payment details" />
            <PaymentDetailsCard
              orderId={order.id as string}
              paymentMethod={(order.payment_method as string | null) ?? null}
              paymentStatus={paymentStatus}
              transactionId={(order.transaction_id as string | null) ?? null}
              total={total}
              refreshKey={auditKey}
            />
          </GlassPanel>
        </div>

        <aside className="space-y-4">
          <GlassPanel>
            <SectionHeading title="Summary" />
            <p className="mb-3 inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
              {paymentLabel({ status, payment_status: paymentStatus })}
            </p>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{formatINR(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Delivery</dt>
                <dd>{formatINR(fee)}</dd>
              </div>
              {platformFee > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Platform fee</dt>
                  <dd>{formatINR(platformFee)}</dd>
                </div>
              )}
              {taxes > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Taxes</dt>
                  <dd>{formatINR(taxes)}</dd>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-primary">
                  <dt>Discount</dt>
                  <dd>−{formatINR(discount)}</dd>
                </div>
              )}
              <div className="mt-2 border-t border-border/60 pt-2 flex justify-between font-semibold">
                <dt>Total</dt>
                <dd>{formatINR(total)}</dd>
              </div>
              {order.refund_status && String(order.refund_status) !== 'none' ? (
                <div className="mt-2 border-t border-border/60 pt-2 space-y-1">
                  <div className="flex justify-between text-amber-600 font-medium">
                    <dt>Refunded ({String(order.refund_status)})</dt>
                    <dd>−{formatINR(Number(order.refund_amount || 0))}</dd>
                  </div>
                  <div className="flex justify-between font-bold text-lg mt-1">
                    <dt>Net Total</dt>
                    <dd>{formatINR(total - Number(order.refund_amount || 0))}</dd>
                  </div>
                </div>
              ) : null}
            </dl>
            {!!order.cancellation_reason && (
              <div className="mt-4 rounded-xl bg-destructive/5 border border-destructive/10 p-3 text-xs">
                <p className="font-bold text-destructive uppercase tracking-wider mb-1">Cancellation Reason</p>
                <p className="text-muted-foreground italic">{String(order.cancellation_reason)}</p>
              </div>
            )}
            <div className="mt-4 grid gap-2">
              <Link
                to="/track/$id"
                params={{ id }}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
              >
                <Radar className="size-3.5" /> Live tracking
              </Link>
              <button
                onClick={() => void downloadInvoice("save")}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
              >
                <FileDown className="size-3.5" /> Download invoice
              </button>
              <button
                onClick={() => void downloadInvoice("print")}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
              >
                <Printer className="size-3.5" /> Print invoice
              </button>
              {canCancel && (
                <button
                  onClick={cancelOrder}
                  disabled={cancelling}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-destructive/10 text-destructive px-4 py-2 text-xs font-semibold hover:bg-destructive/15 disabled:opacity-60"
                >
                  {cancelling ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <XCircle className="size-3.5" />
                  )}{" "}
                  Cancel order
                </button>
              )}
              <Link
                to="/account/support"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-muted px-4 py-2 text-xs font-semibold hover:bg-muted/70"
              >
                <LifeBuoy className="size-3.5" /> Get help with this order
              </Link>
            </div>
          </GlassPanel>
        </aside>
      </div>
    </AccountShell>
  );
}
