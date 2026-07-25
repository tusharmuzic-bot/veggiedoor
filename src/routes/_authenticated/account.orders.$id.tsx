import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, ArrowLeft, Download, Radar, LifeBuoy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/lib/store";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { formatINR, getProduct } from "@/lib/veggie-data";
import { downloadReceipt } from "@/lib/receipt";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/account/orders/$id")({
  component: OrderDetail,
  head: () => ({ meta: [{ title: "Order details · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

function OrderDetail() {
  const { id } = useParams({ from: "/_authenticated/account/orders/$id" });
  const { user } = useAuth();
  const addToCart = useCart((s) => s.addToCart);
  const [order, setOrder] = useState<Record<string, unknown> | null>(null);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [events, setEvents] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !id) return;
    (async () => {
      const { data: o } = await supabase.from("orders").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
      const { data: it } = await supabase.from("order_items").select("*").eq("order_id", id);
      const { data: ev } = await supabase.from("order_status_events").select("*").eq("order_id", id).order("created_at", { ascending: true });
      setOrder(o as Record<string, unknown> | null);
      setItems((it ?? []) as Array<Record<string, unknown>>);
      setEvents((ev ?? []) as Array<Record<string, unknown>>);
      setLoading(false);
    })();
  }, [id, user]);

  if (loading) return <AccountShell title="Order"><div className="grid place-items-center py-20"><Loader2 className="size-6 animate-spin text-primary" /></div></AccountShell>;
  if (!order) return <AccountShell title="Order not found"><GlassPanel>We couldn't find that order. <Link to="/account/orders" className="text-primary underline">Back to orders</Link></GlassPanel></AccountShell>;

  const total = Number(order.total ?? 0);
  const subtotal = Number(order.subtotal ?? 0);
  const fee = Number(order.delivery_fee ?? 0);
  const discount = Number(order.discount ?? 0);

  function reorder() {
    let added = 0;
    for (const it of items) {
      const pid = it.product_id as string;
      const p = pid ? getProduct(pid) : null;
      if (p) { addToCart(p, Number(it.quantity ?? 1)); added++; }
    }
    toast.success(`Added ${added} items to cart`);
  }

  async function receipt() {
    try {
      await downloadReceipt({
        orderNumber: String(order?.order_number ?? id),
        invoiceNumber: (order?.invoice_number as string) ?? undefined,
        items: items.map((it) => ({
          name: (getProduct(it.product_id as string)?.name) ?? (it.name as string) ?? "Item",
          qty: Number(it.quantity ?? 1),
          price: Number(it.unit_price ?? 0),
        })),
        subtotal, deliveryFee: fee, discount, total,
      });
    } catch { toast.error("Could not generate receipt"); }
  }

  return (
    <AccountShell title={`Order ${order.order_number}`} description={`Placed ${new Date(order.created_at as string).toLocaleString("en-IN")}`}>
      <div className="mb-4">
        <Link to="/account/orders" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> All orders
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <GlassPanel>
            <SectionHeading title="Items" action={
              <button onClick={reorder} className="rounded-full bg-primary/10 text-primary px-3 py-1.5 text-xs font-semibold hover:bg-primary/15">Reorder all</button>
            } />
            <ul className="divide-y divide-border/60">
              {items.map((it) => {
                const p = getProduct(it.product_id as string);
                return (
                  <li key={it.id as string} className="flex items-center gap-3 py-3">
                    {p?.image && <img src={p.image} alt="" className="size-14 rounded-xl object-cover" />}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground truncate">{p?.name ?? it.name ?? "Item"}</p>
                      <p className="text-xs text-muted-foreground">Qty {String(it.quantity)} · {formatINR(Number(it.unit_price ?? 0))}</p>
                    </div>
                    <p className="text-sm font-semibold">{formatINR(Number(it.line_total ?? 0))}</p>
                  </li>
                );
              })}
            </ul>
          </GlassPanel>

          <GlassPanel>
            <SectionHeading title="Status timeline" />
            <ol className="relative space-y-3 border-l border-border/60 pl-4">
              {events.map((e) => (
                <li key={e.id as string} className="relative">
                  <span className="absolute -left-[19px] top-1.5 grid size-3 place-items-center rounded-full bg-primary" />
                  <p className="text-sm font-semibold text-foreground capitalize">{String(e.status).replace(/_/g, " ")}</p>
                  <p className="text-xs text-muted-foreground">{new Date(e.created_at as string).toLocaleString("en-IN")}</p>
                  {e.note ? <p className="text-xs text-muted-foreground/80 italic">{String(e.note)}</p> : null}
                </li>
              ))}
              {events.length === 0 && <li className="text-sm text-muted-foreground">No status events yet.</li>}
            </ol>
          </GlassPanel>
        </div>

        <aside className="space-y-4">
          <GlassPanel>
            <SectionHeading title="Summary" />
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd>{formatINR(fee)}</dd></div>
              {discount > 0 && <div className="flex justify-between text-primary"><dt>Discount</dt><dd>−{formatINR(discount)}</dd></div>}
              <div className="mt-2 border-t border-border/60 pt-2 flex justify-between font-semibold"><dt>Total</dt><dd>{formatINR(total)}</dd></div>
            </dl>
            <div className="mt-4 grid gap-2">
              <button onClick={receipt} className="inline-flex items-center justify-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"><Download className="size-3.5" /> Download receipt</button>
              <Link to={`/track/${id}`} className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"><Radar className="size-3.5" /> Live tracking</Link>
              <Link to="/account/support" className="inline-flex items-center justify-center gap-2 rounded-full bg-muted px-4 py-2 text-xs font-semibold hover:bg-muted/70"><LifeBuoy className="size-3.5" /> Get help with this order</Link>
            </div>
          </GlassPanel>
        </aside>
      </div>
    </AccountShell>
  );
}