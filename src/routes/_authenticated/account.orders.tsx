import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Package, ArrowRight, Search, FileDown, XCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorState } from "@/components/veggie/AsyncState";
import { AccountShell, GlassPanel } from "@/components/veggie/AccountShell";
import { formatINR, getProduct } from "@/lib/veggie-data";
import { downloadDbInvoice, type DbOrder, type DbOrderItem } from "@/lib/receipt-db";
import { canCancelOrder, paymentLabel } from "@/lib/razorpay-settlement";
import { OrderQuickView } from "@/components/veggie/OrderQuickView";

export const Route = createFileRoute("/_authenticated/account/orders")({
  validateSearch: (search: Record<string, unknown>): {
    page: number;
    q: string;
    tab: string;
    orderId?: string;
  } => ({
    page: Number(search.page) || 1,
    q: (search.q as string) || "",
    tab: (search.tab as string) || "active",
    orderId: (search.orderId as string) || undefined,
  }),
  component: OrdersPage,
  head: () => ({
    meta: [{ title: "Your orders · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

const PAGE_SIZE = 10;

type OrderRow = {
  id: string;
  order_number: string;
  invoice_number: string | null;
  status: string;
  payment_status: string | null;
  total: number;
  created_at: string;
};

const TABS: { key: string; label: string; match: (s: string) => boolean }[] = [
  {
    key: "active",
    label: "Active Orders",
    match: (s) => ["pending", "confirmed", "preparing", "packed", "out_for_delivery"].includes(s),
  },
  {
    key: "history",
    label: "Order History",
    match: (s) => ["delivered", "cancelled", "refunded"].includes(s),
  },
  { key: "all", label: "All", match: () => true },
];

function OrdersPage() {
  const { user } = useAuth();
  const searchParams = Route.useSearch() as any;
  const { page: searchPage, q: searchQ, tab: searchTab, orderId: searchOrderId } = searchParams;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isQuickViewOpen = !!searchOrderId;
  const selectedOrderId = searchOrderId || null;

  const setIsQuickViewOpen = (open: boolean) => {
    if (!open) {
      navigate({ search: { ...searchParams, orderId: undefined } as any });
    }
  };

  const setSelectedOrderId = (id: string | null) => {
    navigate({ search: { ...searchParams, orderId: id || undefined } as any });
  };

  const prefetchOrder = async (orderId: string) => {
    // Shared prefetch logic could be in a util, but here is fine for now
    await qc.prefetchQuery({
      queryKey: ["order-detail", orderId],
      staleTime: 1000 * 60 * 5,
    });
  };

  const page = searchPage || 1;
  const query = searchQ || "";
  const tab = searchTab || "active";

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    setLoading(true);
    (async () => {
      try {
        const t = TABS.find((x) => x.key === tab)!;
        let dbQuery = supabase
          .from("orders")
          .select("id, order_number, invoice_number, status, payment_status, total, created_at", { count: "exact" })
          .eq("user_id", user.id);

        if (tab !== "all") {
          // Note: RLS handles user isolation, we just filter by status group
          const statuses = tab === "active" 
            ? ["pending", "confirmed", "preparing", "packed", "out_for_delivery"]
            : ["delivered", "cancelled", "refunded"];
          dbQuery = dbQuery.in("status", statuses);
        }

        if (query.trim()) {
          const q = `%${query.trim().toLowerCase()}%`;
          dbQuery = dbQuery.or(`order_number.ilike.${q},invoice_number.ilike.${q}`);
        }

        const { data, error, count } = await dbQuery
          .order("created_at", { ascending: false })
          .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

        if (error) throw error;
        setRows((data ?? []) as OrderRow[]);
        setTotalCount(count || 0);
      } catch (e) {
        setLoadError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, reloadKey, page, query, tab]);

  async function downloadInvoice(id: string) {
    setBusyId(id);
    try {
      const { data: o } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
      const { data: it } = await supabase.from("order_items").select("*").eq("order_id", id);
      if (!o) throw new Error("Order not found");
      await downloadDbInvoice(
        o as unknown as DbOrder,
        (it ?? []) as unknown as DbOrderItem[],
        (slug) => getProduct(slug)?.name ?? slug,
      );
    } catch (e) {
      toast.error("Could not generate invoice", { description: (e as Error).message });
    } finally {
      setBusyId(null);
    }
  }

  async function cancelOrder(id: string) {
    if (!user) return;
    if (!confirm("Cancel this order? This cannot be undone.")) return;
    setBusyId(id);
    const { error } = await supabase
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", id)
      .eq("user_id", user.id);
    setBusyId(null);
    if (error) return toast.error("Could not cancel", { description: error.message });
    toast.success("Order cancelled");
    setRows((r) => r.map((o) => (o.id === id ? { ...o, status: "cancelled" } : o)));
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <AccountShell
      title="Your orders"
      description="Every order you've placed, with tracking, invoices and reorder."
    >
      <OrderQuickView 
        orderId={selectedOrderId} 
        isOpen={isQuickViewOpen} 
        onClose={() => setIsQuickViewOpen(false)} 
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => navigate({ search: { ...searchParams, tab: t.key, page: 1 } as any })}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === t.key
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
        <div className="ml-auto relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => navigate({ search: { ...searchParams, q: e.target.value, page: 1 } as any })}
            placeholder="Search order/invoice #"
            className="w-56 rounded-full border border-border/60 bg-card pl-8 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading your orders">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 w-full animate-pulse rounded-2xl bg-muted/20" />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setReloadKey((n) => n + 1);
          }}
        />
      ) : rows.length === 0 ? (
        <div 
          className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm p-5 md:p-6 shadow-sm text-center"
          role="status"
          aria-live="polite"
        >
          <Package className="mx-auto size-10 text-muted-foreground/60" aria-hidden="true" />
          <p className="mt-3 font-serif text-lg">No orders here yet</p>
          <p className="text-sm text-muted-foreground">Fresh picks are one click away.</p>
          <Link
            to="/shop"
            search={{ q: "", category: "", mode: "instant" } as any}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Browse shop <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((o) => (
            <li key={o.id}>
              <div className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm p-4 sm:p-5 hover:border-primary/40 transition-colors">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                      {new Date(o.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                    <button
                      onClick={() => setSelectedOrderId(o.id)}
                      onMouseEnter={() => prefetchOrder(o.id)}
                      onFocus={() => prefetchOrder(o.id)}
                      className="mt-0.5 block font-serif text-lg text-foreground transition-all underline-offset-4 hover:underline hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98]"
                    >
                      {o.order_number}
                    </button>
                    <p className="text-xs text-muted-foreground">
                      {o.invoice_number ?? "Invoice pending"}
                    </p>
                  </div>
                  <StatusBadge status={o.status} />
                  <PaymentBadge order={o} />
                  <p className="text-base font-semibold text-foreground">
                    {formatINR(Number(o.total || 0))}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to="/track/$id"
                      params={{ id: o.id }}
                      search={searchParams}
                      className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                    >
                      Track
                    </Link>
                    <button
                      onClick={() => downloadInvoice(o.id)}
                      disabled={busyId === o.id}
                      className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-60"
                    >
                      {busyId === o.id ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <FileDown className="size-3" />
                      )}{" "}
                      Invoice
                    </button>
                    {canCancelOrder(o) && (
                      <button
                        onClick={() => cancelOrder(o.id)}
                        disabled={busyId === o.id}
                        className="inline-flex items-center gap-1 rounded-full bg-destructive/10 text-destructive px-3 py-1.5 text-xs font-semibold hover:bg-destructive/15 disabled:opacity-60"
                      >
                        <XCircle className="size-3" /> Cancel
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setSelectedOrderId(o.id);
                        setIsQuickViewOpen(true);
                      }}
                      onMouseEnter={() => prefetchOrder(o.id)}
                      onFocus={() => prefetchOrder(o.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1.5 text-xs font-semibold hover:bg-primary/15"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between px-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate({ search: { ...searchParams, page: Math.max(1, page - 1) } as any })}
              disabled={page === 1}
              className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-all hover:bg-muted disabled:opacity-50"
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" /> Prev
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum = i + 1;
                if (totalPages > 5 && page > 3) {
                  pageNum = page - 3 + i;
                  if (pageNum + (5 - i) > totalPages) pageNum = totalPages - 4 + i;
                }
                if (pageNum < 1) return null;
                if (pageNum > totalPages) return null;

                return (
                  <button
                    key={pageNum}
                    onClick={() => navigate({ search: { ...searchParams, page: pageNum } as any })}
                    className={`grid size-9 place-items-center rounded-full text-[11px] font-bold transition-all ${
                      page === pageNum
                        ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                    aria-label={`Page ${pageNum}`}
                    aria-current={page === pageNum ? "page" : undefined}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => navigate({ search: { ...searchParams, page: Math.min(totalPages, page + 1) } as any })}
              disabled={page === totalPages}
              className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-all hover:bg-muted disabled:opacity-50"
              aria-label="Next page"
            >
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </AccountShell>
  );
}

function PaymentBadge({ order }: { order: OrderRow }) {
  const paid = order.payment_status === "paid";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${paid ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
    >
      {paymentLabel(order)}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const label = status.replace(/_/g, " ");
  const cls =
    status === "delivered"
      ? "bg-primary/10 text-primary"
      : status === "cancelled" || status === "refunded"
        ? "bg-destructive/10 text-destructive"
        : "bg-amber-500/10 text-amber-600 dark:text-amber-400";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${cls}`}
    >
      {label}
    </span>
  );
}
