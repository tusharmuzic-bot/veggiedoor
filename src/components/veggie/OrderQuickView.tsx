import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Loader2,
  AlertCircle,
  Package,
  FileDown,
  Printer,
  Radar,
  LifeBuoy,
  XCircle,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  ExternalLink,
  MapPin,
  Phone,
  User,
  History,
  Clock,
  Calendar,
  Copy,
  Check,
  Eye,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatINR, getProduct } from "@/lib/veggie-data";
import { CustomerQuickView } from "../admin/CustomerQuickView";
import { downloadDbInvoice, type DbOrder, type DbOrderItem } from "@/lib/receipt-db";
import { PaymentTimeline } from "@/components/veggie/PaymentTimeline";
import { PaymentDetailsCard } from "@/components/veggie/PaymentDetailsCard";
import { canCancelOrder, paymentLabel } from "@/lib/razorpay-settlement";
import { auditOrderAccess } from "@/lib/order-audit.functions";
import { getAdminOrderCustomer, getOrderInternalNotes } from "@/lib/admin-order.functions";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { GlassPanel, SectionHeading } from "./AccountShell";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

interface OrderQuickViewProps {
  orderId: string | null;
  isOpen: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}

export function OrderQuickView({ orderId, isOpen, onClose, isAdmin = false }: OrderQuickViewProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const addItem = useCart((s) => s.add);
  const audit = useServerFn(auditOrderAccess);
  const fetchCustomer = useServerFn(getAdminOrderCustomer);
  const fetchInternalNotes = useServerFn(getOrderInternalNotes);

  const isMalformedId = !!orderId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [isAdmin ? "admin-order-detail" : "order-detail", orderId],
    enabled: !!orderId && !isMalformedId && isOpen,
    queryFn: async () => {
      if (!orderId) return null;

      // 1. Fetch Order
      let orderQuery = supabase.from("orders").select("*").eq("id", orderId);
      if (!isAdmin && user) {
        orderQuery = orderQuery.eq("user_id", user.id);
      }
      
      const { data: order, error: orderErr } = await orderQuery.maybeSingle();
      if (orderErr) throw new Error(orderErr.message);
      if (!order) throw new Error("Order not found or access denied.");

      // 2. Fetch Items & Events
      const [{ data: it }, { data: ev }] = await Promise.all([
        supabase.from("order_items").select("*").eq("order_id", orderId),
        supabase.from("order_status_events").select("*").eq("order_id", orderId).order("created_at", { ascending: true })
      ]);

      // 3. Resolve images
      const rawItems = it ?? [];
      const productIds = Array.from(new Set(rawItems.map((r: any) => r.product_id).filter(Boolean))) as string[];
      let imageMap: Record<string, string | null> = {};
      let catMap: Record<string, string | null> = {};
      
      if (productIds.length) {
        const { data: prods } = await supabase.from("products").select("id, image_url, category").in("id", productIds);
        imageMap = Object.fromEntries((prods ?? []).map((p: any) => [p.id, p.image_url]));
        catMap = Object.fromEntries((prods ?? []).map((p: any) => [p.id, p.category]));
      }

      const mappedItems = rawItems.map((item: any) => ({
        ...item,
        product_image: item.image_url ?? (item.product_id ? (imageMap[item.product_id] ?? null) : null),
        category: item.product_id ? (catMap[item.product_id] ?? null) : null
      }));

      // 4. Admin specific data
      let customer = null;
      let internalNotes: any[] = [];
      if (isAdmin) {
        customer = await fetchCustomer({ data: { orderId } });
        internalNotes = await fetchInternalNotes({ data: { orderId } });
      }

      // Audit log
      void audit({ data: { orderId, context: isAdmin ? "admin_detail" : "customer_detail" } });

      return {
        order: order as any,
        items: mappedItems,
        events: ev ?? [],
        customer,
        internalNotes
      };
    }
  });

  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showCustomerQuickView, setShowCustomerQuickView] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const copyShareLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("orderId", orderId || "");
    navigator.clipboard.writeText(url.toString());
    setCopied(true);
    toast.success("Link copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePreview = async () => {
    if (!data?.order) return;
    try {
      setShowPreview(true);
      const { generateDbInvoice } = await import("@/lib/receipt-db");
      const base64 = await generateDbInvoice(
        data.order as DbOrder,
        data.items as DbOrderItem[],
        (slug) => getProduct(slug)?.name ?? slug,
        "base64"
      );
      if (base64) {
        setPreviewUrl(`data:application/pdf;base64,${base64}`);
      }
    } catch (e) {
      toast.error("Could not generate preview");
      setShowPreview(false);
    }
  };

  const downloadInvoice = async (mode: "save" | "print" = "save") => {
    if (!data?.order) return;
    try {
      await downloadDbInvoice(
        data.order as DbOrder,
        data.items as DbOrderItem[],
        (slug) => getProduct(slug)?.name ?? slug,
        mode
      );
    } catch (e) {
      toast.error("Could not generate invoice", { description: (e as Error).message });
    }
  };

  const reorder = () => {
    if (!data?.items) return;
    let added = 0;
    for (const it of data.items) {
      const slug = it.product_slug ?? "";
      const p = slug ? getProduct(slug) : null;
      if (p) {
        addItem(slug, undefined, Number(it.quantity ?? 1));
        added++;
      }
    }
    if (added > 0) toast.success(`Added ${added} items to cart`);
  };

  const order = data?.order;
  const items = data?.items ?? [];
  const events = data?.events ?? [];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent 
        className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2rem] border-border/40 p-0 sm:p-6 scrollbar-thin"
        aria-describedby="order-quick-view-description"
      >
        <div id="order-quick-view-description" className="sr-only">
          Detailed view of order {order?.order_number || 'information'}. Includes items, status timeline, and payment summary.
        </div>
        <DialogHeader className="p-6 pb-2 sm:p-0 sm:pb-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                {isAdmin ? "Admin View" : "Order Details"}
              </p>
              <DialogTitle className="font-serif text-2xl sm:text-3xl">
                {isLoading ? "Loading order..." : order ? `Order #${order.order_number}` : "Order not found"}
              </DialogTitle>
              {order && (
                <DialogDescription className="text-xs">
                  Placed {new Date(order.created_at).toLocaleString("en-IN")}
                </DialogDescription>
              )}
            </div>

            {order && (
              <div className="flex items-center gap-2">
                <button
                  onClick={copyShareLink}
                  title="Copy share link"
                  className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted transition-colors"
                >
                  {copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
                  {copied ? "Copied!" : "Copy Link"}
                </button>
              </div>
            )}
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="grid gap-6 px-6 pb-8 sm:px-0 sm:pb-0 lg:grid-cols-[1fr_300px]">
            <div className="space-y-6">
              <GlassPanel className="p-4 sm:p-5">
                <Skeleton className="h-6 w-24 mb-4" />
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Skeleton className="size-12 rounded-xl" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                      <Skeleton className="h-4 w-16" />
                    </div>
                  ))}
                </div>
              </GlassPanel>
              <GlassPanel className="p-4 sm:p-5">
                <Skeleton className="h-6 w-32 mb-4" />
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex gap-4">
                      <Skeleton className="size-2.5 rounded-full mt-1.5" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                    </div>
                  ))}
                </div>
              </GlassPanel>
              {/* Added Payment Skeleton here */}
              <GlassPanel className="p-4 sm:p-5">
                <Skeleton className="h-6 w-32 mb-4" />
                <div className="space-y-4">
                  <Skeleton className="h-24 w-full rounded-xl" />
                  <div className="space-y-2 pt-2">
                    <Skeleton className="h-3 w-20 mb-3" />
                    {[...Array(2)].map((_, i) => (
                      <div key={i} className="flex gap-4">
                        <Skeleton className="size-2.5 rounded-full mt-1.5" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-24" />
                          <Skeleton className="h-3 w-32" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </GlassPanel>
            </div>
            <aside className="space-y-4">
              <GlassPanel className="p-4 sm:p-5">
                <Skeleton className="h-6 w-20 mb-4" />
                <div className="space-y-3">
                  <div className="flex justify-between"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-12" /></div>
                  <div className="flex justify-between"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-12" /></div>
                  <Skeleton className="h-px w-full my-2" />
                  <div className="flex justify-between"><Skeleton className="h-5 w-16" /><Skeleton className="h-5 w-16" /></div>
                </div>
                <div className="mt-6 space-y-2">
                  <Skeleton className="h-9 w-full rounded-full" />
                  <Skeleton className="h-9 w-full rounded-full" />
                </div>
              </GlassPanel>
            </aside>
          </div>
        ) : (error || (isOpen && !isLoading && !order)) ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-6">
            <XCircle className="size-12 text-destructive mb-4" />
            <h3 className="text-lg font-bold">{error ? "Failed to load order" : "Order not found"}</h3>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto mb-6">
              {error ? (error as Error).message : "This order might be invalid or you don't have permission to view it."}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => refetch()}
                className="rounded-full bg-primary px-6 py-2 text-sm font-bold text-white shadow-lg shadow-primary/20"
              >
                Retry
              </button>
              <button
                onClick={onClose}
                className="rounded-full border border-border/60 bg-card px-6 py-2 text-sm font-bold hover:bg-muted"
              >
                Go back to list
              </button>
            </div>
          </div>
        ) : order ? (
          <div className="grid gap-6 px-6 pb-8 sm:px-0 sm:pb-0 lg:grid-cols-[1fr_300px]">
            <div className="space-y-6">
              {isAdmin && (
                <CustomerQuickView
                  customerId={data?.order?.user_id}
                  isOpen={showCustomerQuickView}
                  onClose={() => setShowCustomerQuickView(false)}
                />
              )}
              {/* Items */}
              <GlassPanel className="p-4 sm:p-5">
                <SectionHeading
                  title="Items"
                  action={!isAdmin && (
                    <button
                      onClick={reorder}
                      className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1.5 text-xs font-semibold hover:bg-primary/15"
                    >
                      <RefreshCw className="size-3" /> Reorder all
                    </button>
                  )}
                />
                <ul className="divide-y divide-border/60">
                  {items.map((it: any) => {
                    const weight = it.weight_grams != null ? ` · ${it.weight_grams}g` : "";
                    return (
                      <li key={it.id} className="flex items-center gap-3 py-3">
                        {it.product_image && (
                          <img src={it.product_image} alt="" className="size-12 rounded-xl object-cover" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground truncate text-sm">{it.product_name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            Qty {it.quantity}
                            {weight} · {formatINR(Number(it.unit_price ?? 0))}
                          </p>
                        </div>
                        <p className="text-sm font-semibold">{formatINR(Number(it.line_total ?? 0))}</p>
                      </li>
                    );
                  })}
                </ul>
              </GlassPanel>

              {/* Status Timeline */}
              <GlassPanel className="p-4 sm:p-5">
                <SectionHeading title="Status Timeline" />
                <ol className="relative space-y-4 border-l border-border/60 pl-4 mt-2 ml-2">
                  {events
                    .filter((e: any) => e.status !== "access_log")
                    .map((e: any) => (
                    <li key={e.id} className="relative">
                      <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-background" />
                      <p className="text-sm font-semibold capitalize text-foreground">
                        {e.status.replace(/_/g, " ")}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(e.created_at).toLocaleString("en-IN")}
                      </p>
                      {e.note && <p className="text-xs text-muted-foreground/80 italic mt-0.5">{e.note}</p>}
                    </li>
                  ))}
                </ol>
              </GlassPanel>

              {/* Payment Info */}
              <GlassPanel className="p-4 sm:p-5">
                <SectionHeading title="Payment Details" />
                <div className="space-y-6">
                  <PaymentDetailsCard
                    orderId={orderId!}
                    paymentMethod={order.payment_method}
                    paymentStatus={order.payment_status}
                    transactionId={order.transaction_id}
                    total={order.total}
                    showDashboardLink={isAdmin}
                  />
                  <div className="pt-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">
                      Payment Timeline
                    </p>
                    <PaymentTimeline orderId={orderId!} />
                  </div>
                </div>
              </GlassPanel>

              {/* Admin Specific: Internal Notes */}
              {isAdmin && data.internalNotes?.length > 0 && (
                <GlassPanel className="p-4 sm:p-5 border-amber-200/50 bg-amber-50/10">
                  <SectionHeading title="Admin Notes" />
                  <ul className="space-y-2">
                    {data.internalNotes.map((n: any) => (
                      <li key={n.id} className="text-xs border-b border-border/40 pb-2 last:border-0 last:pb-0">
                        <p className="font-bold uppercase text-[9px] text-muted-foreground mb-0.5">{n.kind}</p>
                        <p className="text-foreground">{n.note}</p>
                        <p className="text-[9px] text-muted-foreground mt-1">
                          {new Date(n.created_at).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                </GlassPanel>
              )}
            </div>

            <aside className="space-y-4">
              {/* Summary */}
              <GlassPanel className="p-4 sm:p-5">
                <SectionHeading title="Summary" />
                <div className="mb-4">
                  <span className={cn(
                    "inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider",
                    order.payment_status === "paid" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  )}>
                    {paymentLabel(order)}
                  </span>
                </div>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Subtotal</dt>
                    <dd>{formatINR(order.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Delivery</dt>
                    <dd>{formatINR(order.delivery_fee)}</dd>
                  </div>
                  {Number(order.platform_fee ?? 0) > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Platform fee</dt>
                      <dd>{formatINR(Number(order.platform_fee ?? 0))}</dd>
                    </div>
                  )}
                  {Number(order.taxes ?? 0) > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Taxes</dt>
                      <dd>{formatINR(Number(order.taxes ?? 0))}</dd>
                    </div>
                  )}
                  {Number(order.discount ?? 0) > 0 && (
                    <div className="flex justify-between text-primary">
                      <dt>Discount</dt>
                      <dd>-{formatINR(Number(order.discount ?? 0))}</dd>
                    </div>
                  )}
                  {order.coupon_code && (
                    <div className="flex justify-between text-muted-foreground">
                      <dt>Coupon ({order.coupon_code})</dt>
                      <dd>Applied</dd>
                    </div>
                  )}
                  <div className="mt-2 border-t border-border/60 pt-2 flex justify-between font-bold text-base">
                    <dt>Total</dt>
                    <dd>{formatINR(order.total)}</dd>
                  </div>
                </dl>

                <div className="mt-6 grid gap-2">
                  {!isAdmin && (
                    <Link
                      to="/track/$id"
                      params={{ id: orderId! }}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
                    >
                      <Radar className="size-3.5" /> Track Order
                    </Link>
                  )}
                  <button
                    onClick={handlePreview}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
                  >
                    <Eye className="size-3.5" /> Preview Invoice
                  </button>
                  <button
                    onClick={() => downloadInvoice("save")}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
                  >
                    <FileDown className="size-3.5" /> Download Order PDF
                  </button>
                  <Link
                    to={isAdmin ? "/admin/orders/$id" : "/account/orders/$id"}
                    params={{ id: orderId! }}
                    search={isAdmin ? { q: "" } as any : { page: 1, q: "", tab: "all" } as any}
                    target="_blank"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-border/60 bg-muted px-4 py-2 text-xs font-semibold hover:bg-muted/70"
                  >
                    <ExternalLink className="size-3.5" /> Full Page Details
                  </Link>
                </div>
              </GlassPanel>

              {/* Customer Info (Admin only) */}
              {isAdmin && data.customer && (
                <GlassPanel className="p-4 sm:p-5">
                  <SectionHeading title="Customer" />
                  <div className="space-y-3 text-xs">
                    <button 
                      onClick={() => setShowCustomerQuickView(true)}
                      className="flex items-center gap-2 hover:text-primary transition-colors text-left"
                    >
                      <User className="size-3.5 text-muted-foreground" /> 
                      {data.customer.name || order.address_snapshot?.recipient_name}
                    </button>
                    <p className="flex items-center gap-2"><Phone className="size-3.5 text-muted-foreground" /> {data.customer.phone || order.address_snapshot?.phone}</p>
                    <div className="pt-2 border-t border-border/40">
                      <p className="font-bold uppercase text-[9px] text-muted-foreground mb-1">Delivery Address</p>
                      <p className="text-muted-foreground leading-relaxed">
                        {order.address_snapshot?.line1}, {order.address_snapshot?.city} {order.address_snapshot?.pincode}
                      </p>
                    </div>
                  </div>
                </GlassPanel>
              )}
            </aside>
          </div>
        ) : null}
        {showPreview && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-8">
            <div className="relative flex flex-col w-full max-w-5xl h-full bg-card rounded-[2rem] overflow-hidden border border-border/40 shadow-2xl">
              <div className="flex items-center justify-between p-4 border-b border-border/40">
                <h3 className="font-serif text-xl px-2">Invoice Preview</h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => downloadInvoice("print")}
                    className="p-2 rounded-full hover:bg-muted transition-colors text-primary"
                    title="Print"
                  >
                    <Printer className="size-5" />
                  </button>
                  <button
                    onClick={() => setShowPreview(false)}
                    className="p-2 rounded-full hover:bg-muted transition-colors"
                  >
                    <XCircle className="size-5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 bg-muted/30 overflow-hidden relative">
                {previewUrl ? (
                  <iframe 
                    src={previewUrl} 
                    className="w-full h-full border-none"
                    title="Invoice PDF Preview"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <Loader2 className="size-8 animate-spin text-primary mb-2" />
                    <p className="text-sm text-muted-foreground font-medium">Generating preview...</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
