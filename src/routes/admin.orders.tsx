import { createFileRoute, Link, Outlet, useMatch, useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { 

  Loader2, 
  ClipboardList, 
  Search, 
  ExternalLink, 
  ChevronLeft, 
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  Download,
  Calendar,
  CheckCircle2,
  MoreVertical,
  X,
  Trash2,
  Tag,
  Bell
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";
import { paymentLabel } from "@/lib/razorpay-settlement";
import { getSeenOrderIds } from "@/components/admin/AdminNotificationProvider";
import { useUserPreferences } from "@/hooks/use-preferences";
import { cn } from "@/lib/utils";
import { OrderQuickView } from "@/components/veggie/OrderQuickView";

export const Route = createFileRoute("/admin/orders")({
  validateSearch: (search: Record<string, unknown>): { 
    q: string; 
    page: number; 
    sortBy: string; 
    sortOrder: "asc" | "desc"; 
    from: string; 
    to: string; 
    payment_status: string; 
    orderId?: string; 
  } => ({
    q: (search.q as string) || "",
    page: Number(search.page) || 1,
    sortBy: (search.sortBy as string) || "created_at",
    sortOrder: (search.sortOrder as "asc" | "desc") || "desc",
    from: (search.from as string) || "",
    to: (search.to as string) || "",
    payment_status: (search.payment_status as string) || "all",
    orderId: (search.orderId as string) || undefined,
  }),
  component: AdminOrdersRoute,
  errorComponent: () => (
    <div className="flex min-h-[400px] flex-col items-center justify-center space-y-4 rounded-[2rem] border border-dashed border-border bg-card p-12 text-center">
      <h3 className="text-lg font-bold">Something went wrong</h3>
      <p className="text-sm text-muted-foreground">We couldn't load the orders list. Please try again.</p>
      <button 
        onClick={() => window.location.reload()}
        className="rounded-full bg-primary px-6 py-2 text-sm font-bold text-white shadow-lg shadow-primary/20"
      >
        Retry
      </button>
    </div>
  )
});

type Order = {
  id: string;
  order_number: string;
  status: string;
  total: number;
  delivery_type: string;
  payment_status: string;
  created_at: string;
  scheduled_at?: string | null;
  estimated_delivery_at?: string | null;
  user_id?: string | null;
  address_snapshot: Record<string, string> & {
    name?: string;
    recipient_name?: string;
    phone?: string;
    city?: string;
  };
};

const STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "packed",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refunded",
] as const;

const PAGE_SIZE = 15;

/** An order is "new" until this browser has been notified about it, and while
 *  it is still awaiting action within the last 48h. */
function isNewOrder(o: { id: string; status: string; created_at: string }): boolean {
  if (!["pending", "confirmed"].includes(o.status)) return false;
  const age = Date.now() - new Date(o.created_at).getTime();
  if (age > 48 * 60 * 60 * 1000) return false;
  return !getSeenOrderIds().includes(o.id);
}

const DICTIONARY = {
  en: {
    orders: "Orders",
    search_placeholder: "Order #, name, phone, ID…",
    all: "All",
    no_orders: "No orders match these filters.",
    table_order: "Order",
    table_recipient: "Recipient",
    table_delivery: "Delivery",
    table_total: "Total",
    table_payment: "Payment",
    table_status: "Status",
    table_action: "Action",
    details: "Details",
    open: "Open",
    prev: "Previous",
    next: "Next",
    page_info: "Page {current} of {total}",
    status_updated: "Status updated",
    bulk_updated: "{count} orders updated",
    export: "Export CSV",
    filter_by_date: "Filter by Date",
    payment_status: "Payment Status",
    paid: "Paid",
    unpaid: "Unpaid",
    from_date: "From",
    to_date: "To",
    clear: "Clear Filters",
    bulk_actions: "Bulk Actions",
    apply: "Apply",
    select_rows: "Selected {count} rows",
    send_notifications: "Send Notification",
    tag_orders: "Tag Orders",
    delete_confirm: "Are you sure?",
    pending: "Pending",
    confirmed: "Confirmed",
    preparing: "Preparing",
    packed: "Packed",
    out_for_delivery: "Out for Delivery",
    delivered: "Delivered",
    cancelled: "Cancelled",
    refunded: "Refunded",
    error_export: "Failed to export orders",
  },
  hi: {
    orders: "आदेश",
    search_placeholder: "आदेश #, नाम, फोन, आईडी खोजें…",
    all: "सभी",
    no_orders: "इन फ़िल्टरों से कोई आदेश नहीं मिला।",
    table_order: "आदेश",
    table_recipient: "प्राप्तकर्ता",
    table_delivery: "वितरण",
    table_total: "कुल",
    table_payment: "भुगतान",
    table_status: "स्थिति",
    table_action: "कार्रवाई",
    details: "विवरण",
    open: "खोलें",
    prev: "पिछला",
    next: "अगला",
    page_info: "पृष्ठ {current} का {total}",
    status_updated: "स्थिति अपडेट की गई",
    bulk_updated: "{count} आदेश अपडेट किए गए",
    export: "CSV निर्यात",
    filter_by_date: "तारीख से फ़िल्टर",
    payment_status: "भुगतान की स्थिति",
    paid: "भुगतान किया",
    unpaid: "अवैतनिक",
    from_date: "से",
    to_date: "तक",
    clear: "फ़िल्टर साफ़ करें",
    bulk_actions: "थोक कार्रवाई",
    apply: "लागू करें",
    select_rows: "{count} पंक्तियाँ चयनित",
    send_notifications: "सूचना भेजें",
    tag_orders: "टैग आदेश",
    delete_confirm: "क्या आप निश्चित हैं?",
    pending: "लंबित",
    confirmed: "पुष्टि की गई",
    preparing: "तैयारी",
    packed: "पैक किया गया",
    out_for_delivery: "वितरण के लिए बाहर",
    delivered: "वितरित",
    cancelled: "रद्द",
    refunded: "धनवापसी",
    error_export: "आदेश निर्यात करने में विफल",
  },
};


function AdminOrdersRoute() {
  const detail = useMatch({ from: "/admin/orders/$id", shouldThrow: false });
  return detail ? <Outlet /> : <AdminOrders />;
}

function AdminOrders() {
  const searchParams = useSearch({ from: "/admin/orders" });
  const { q: search, page, sortBy: sortField, sortOrder: sortDirection, from, to, payment_status: pStatus, orderId: searchOrderId } = searchParams;
  const { prefs } = useUserPreferences();
  const lang = (prefs.language === "hi" ? "hi" : "en") as keyof typeof DICTIONARY;
  const t = DICTIONARY[lang];
  
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState({ from: from || "", to: to || "" });
  const [pMethod, setPMethod] = useState<string>("all");
  const [deliveryType, setDeliveryType] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);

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
    await qc.prefetchQuery({
      queryKey: ["admin-order-detail", orderId],
      staleTime: 1000 * 60 * 5,
    });
  };

  const updateSearch = (updates: Partial<typeof searchParams>) => {
    navigate({
      search: {
        ...searchParams,
        ...updates,
      } as any,
    });
  };


  
  // Advanced search states
  const [customerSearch, setCustomerSearch] = useState("");
  const [orderIdSearch, setOrderIdSearch] = useState("");

  const q = useQuery({
    queryKey: ["admin-orders", filter, page, sortField, sortDirection, search, dateRange, pStatus, customerSearch, orderIdSearch, pMethod, deliveryType],
    queryFn: async () => {
      let query = supabase
        .from("orders")
        .select("*", { count: "exact" });

      if (filter !== "all") query = query.eq("status", filter);
      if (pStatus !== "all") query = query.eq("payment_status", pStatus);
      if (dateRange.from) query = query.gte("created_at", dateRange.from);
      if (dateRange.to) query = query.lte("created_at", dateRange.to);
      if (pMethod !== "all") query = query.ilike("payment_method", `%${pMethod}%`);
      if (deliveryType !== "all") query = query.eq("delivery_type", deliveryType);
      if (orderIdSearch.trim()) query = query.ilike("order_number", `%${orderIdSearch.trim()}%`);

      if (search.trim()) {
        const term = `%${search.trim().toLowerCase()}%`;
        query = query.or(`order_number.ilike.${term},id.ilike.${term},payment_status.ilike.${term}`);
      }

      if (customerSearch.trim()) {
        const term = `%${customerSearch.trim().toLowerCase()}%`;
        // Since customer info is in address_snapshot JSONB
        query = query.or(`address_snapshot->>recipient_name.ilike.${term},address_snapshot->>name.ilike.${term},address_snapshot->>phone.ilike.${term}`);
      }

      query = query
        .order(sortField, { ascending: sortDirection === "asc" })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      const { data, error, count } = await query;
      if (error) throw error;
      return { data: data as Order[], totalCount: count || 0 };
    },
  });

  // Live sync — new orders and status changes land without a page refresh.
  useEffect(() => {
    const channel = supabase
      .channel("admin-orders-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        qc.invalidateQueries({ queryKey: ["admin-orders"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);

  const exportCSV = async () => {
    try {
      let query = supabase.from("orders").select("*");
      if (filter !== "all") query = query.eq("status", filter);
      if (pStatus !== "all") query = query.eq("payment_status", pStatus);
      if (dateRange.from) query = query.gte("created_at", dateRange.from);
      if (dateRange.to) query = query.lte("created_at", dateRange.to);
      if (pMethod !== "all") query = query.ilike("payment_method", `%${pMethod}%`);
      if (deliveryType !== "all") query = query.eq("delivery_type", deliveryType);
      
      query = query.order(sortField, { ascending: sortDirection === "asc" });

      const { data, error } = await query;
      if (error) throw error;
      
      const headers = ["Order Number", "Total", "Status", "Payment Status", "Payment Method", "Delivery Type", "Created At", "Customer Name", "Customer Phone"];
      const rows = (data as Order[]).map(o => {
        const addr = o.address_snapshot || {};
        const name = addr.name || addr.recipient_name || "";
        const phone = addr.phone || "";
        return [
          o.order_number, 
          o.total, 
          o.status, 
          o.payment_status, 
          (o as any).payment_method || "",
          o.delivery_type,
          o.created_at,
          `"${name.replace(/"/g, '""')}"`,
          phone
        ].join(",");
      });
      const csv = [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `orders_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Orders exported successfully");
    } catch (e) {
      console.error("Export error:", e);
      toast.error(t.error_export || "Failed to export orders", {
        description: (e as Error).message,
        action: {
          label: "Retry",
          onClick: () => exportCSV(),
        },
      });
    }
  };

  const setStatusBulk = useMutation({
    mutationFn: async (status: string) => {
      const { error } = await supabase.from("orders").update({ status }).in("id", Array.from(selectedIds));
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(t.bulk_updated.replace("{count}", String(selectedIds.size)));
      setSelectedIds(new Set());
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(t.status_updated);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === q.data?.data.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(q.data?.data.map(o => o.id)));
    }
  };


  const totalPages = Math.ceil((q.data?.totalCount || 0) / PAGE_SIZE);

  const toggleSort = (field: string) => {
    if (sortField === field) {
      updateSearch({ sortOrder: sortDirection === "asc" ? "desc" : "asc", page: 1 });
    } else {
      updateSearch({ sortBy: field, sortOrder: "desc", page: 1 });
    }
  };


  const getSortIcon = (field: string) => {
    if (sortField !== field) return <ArrowUpDown className="ml-1 size-3 opacity-30" />;
    return sortDirection === "asc" ? <ArrowUp className="ml-1 size-3 text-primary" /> : <ArrowDown className="ml-1 size-3 text-primary" />;
  };

  const translateStatus = (status: string) => {
    const key = status.toLowerCase() as keyof typeof t;
    return (t as any)[key] || status.replace(/_/g, " ");
  };

  return (
    <section className="space-y-6">
      <OrderQuickView 
        orderId={selectedOrderId} 
        isOpen={isQuickViewOpen} 
        onClose={() => setIsQuickViewOpen(false)} 
        isAdmin 
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-serif text-3xl font-semibold text-foreground">
          {t.orders} <span className="text-muted-foreground">({q.data?.totalCount || 0})</span>
        </h2>
        <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`shrink-0 inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-bold transition-all hover:bg-muted ${showFilters ? "border-primary text-primary" : "text-muted-foreground"}`}
          >
            <Filter className="size-3.5" />
            {showFilters ? t.clear : DICTIONARY[lang].filter_by_date}
          </button>
          <button
            onClick={() => {
              // Trigger the global search modal
              const el = document.querySelector('[data-search-trigger="true"]') as HTMLButtonElement;
              el?.click();
            }}
            className="shrink-0 inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-bold text-muted-foreground transition-all hover:bg-muted"
          >
            <Search className="size-3.5" />
            Search All Records
          </button>
          <button
            onClick={exportCSV}
            className="shrink-0 inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-bold text-muted-foreground transition-all hover:bg-muted"
          >
            <Download className="size-3.5" />
            {t.export}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-1">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => {
              updateSearch({ q: e.target.value, page: 1 });
            }}
            placeholder={t.search_placeholder}
            className="w-full rounded-2xl border border-border/60 bg-card py-3 pl-11 pr-4 text-sm font-medium focus:border-primary/40 focus:outline-none focus:ring-4 focus:ring-primary/5"
          />
        </div>

        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-border/60 bg-card p-1 [scrollbar-width:none] lg:flex-wrap [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => { setFilter("all"); updateSearch({ page: 1 }); }}
            className={`shrink-0 whitespace-nowrap flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${filter === "all" ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:bg-muted"}`}
          >
            {t.all}
            <span className={cn("size-2 rounded-full", filter === "all" ? "bg-primary-foreground" : "bg-primary/20")} />
          </button>
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => { setFilter(s); updateSearch({ page: 1 }); }}
              className={`shrink-0 whitespace-nowrap flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${filter === s ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:bg-muted"}`}
            >
              {translateStatus(s)}
              <span className={cn("size-2 rounded-full", 
                s === 'pending' ? 'bg-amber-400' : 
                s === 'confirmed' ? 'bg-blue-400' :
                s === 'delivered' ? 'bg-emerald-400' :
                'bg-muted-foreground/30'
              )} />
            </button>
          ))}
        </div>

      </div>

      {showFilters && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 gap-4 rounded-3xl border border-border/60 bg-card/50 p-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-8"
        >
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Order ID</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="VD-..."
                value={orderIdSearch}
                onChange={(e) => { setOrderIdSearch(e.target.value); updateSearch({ page: 1 }); }}
                className="w-full rounded-xl border border-border/40 bg-background py-2 pl-9 pr-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Customer</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Name or Phone"
                value={customerSearch}
                onChange={(e) => { setCustomerSearch(e.target.value); updateSearch({ page: 1 }); }}
                className="w-full rounded-xl border border-border/40 bg-background py-2 pl-9 pr-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t.from_date}</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="date"
                value={dateRange.from}
                onChange={(e) => { setDateRange(prev => ({ ...prev, from: e.target.value })); updateSearch({ page: 1, from: e.target.value }); }}
                className="w-full rounded-xl border border-border/40 bg-background py-2 pl-9 pr-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t.to_date}</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="date"
                value={dateRange.to}
                onChange={(e) => { setDateRange(prev => ({ ...prev, to: e.target.value })); updateSearch({ page: 1, to: e.target.value }); }}
                className="w-full rounded-xl border border-border/40 bg-background py-2 pl-9 pr-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t.payment_status}</label>
            <select
              value={pStatus}
              onChange={(e) => { updateSearch({ payment_status: e.target.value, page: 1 }); }}
              className="w-full rounded-xl border border-border/40 bg-background py-2 px-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">{t.all}</option>
              <option value="paid">{t.paid}</option>
              <option value="unpaid">{t.unpaid}</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Payment Method</label>
            <select
              value={pMethod}
              onChange={(e) => { setPMethod(e.target.value); updateSearch({ page: 1 }); }}
              className="w-full rounded-xl border border-border/40 bg-background py-2 px-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">All</option>
              <option value="razorpay">Online</option>
              <option value="cod">COD</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Delivery Type</label>
            <select
              value={deliveryType}
              onChange={(e) => { setDeliveryType(e.target.value); updateSearch({ page: 1 }); }}
              className="w-full rounded-xl border border-border/40 bg-background py-2 px-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">All</option>
              <option value="instant">Instant</option>
              <option value="scheduled">Scheduled</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => { setDateRange({ from: "", to: "" }); setPMethod("all"); setDeliveryType("all"); setOrderIdSearch(""); setCustomerSearch(""); setShowFilters(false); navigate({ search: { page: 1, q: "", sortBy: "created_at", sortOrder: "desc", from: "", to: "", payment_status: "all" } as any }); }}
              className="w-full rounded-xl border border-border/40 bg-background py-2 text-xs font-bold text-muted-foreground hover:bg-muted"
            >
              {t.clear}
            </button>
          </div>
        </motion.div>
      )}

      {selectedIds.size > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-4 rounded-3xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="grid size-8 place-items-center rounded-xl bg-primary text-primary-foreground">
              <CheckCircle2 className="size-4" />
            </div>
            <p className="text-sm font-bold text-primary">
              {t.select_rows.replace("{count}", String(selectedIds.size))}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-background p-1 border border-primary/20">
              {STATUSES.slice(0, 4).map(s => (
                <button
                  key={s}
                  onClick={() => setStatusBulk.mutate(s)}
                  className="rounded-lg px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {translateStatus(s)}
                </button>
              ))}
              <div className="relative group">
                <button className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted">
                  <MoreVertical className="size-3.5" />
                </button>
                <div className="absolute right-0 bottom-full mb-2 hidden min-w-40 flex-col rounded-xl border border-border/60 bg-card p-1 shadow-xl group-hover:flex">
                  {STATUSES.slice(4).map(s => (
                    <button
                      key={s}
                      onClick={() => setStatusBulk.mutate(s)}
                      className="rounded-lg px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      {translateStatus(s)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-background px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/5">
              <Bell className="size-3.5" />
              {t.send_notifications}
            </button>
            <button className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-background px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/5">
              <Tag className="size-3.5" />
              {t.tag_orders}
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="rounded-xl p-2 text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          </div>
        </motion.div>
      )}

      {q.isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading orders">
          <div className="flex flex-wrap gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-10 w-32 animate-pulse rounded-xl bg-muted/40" />
            ))}
          </div>
          <div className="overflow-hidden rounded-[2rem] border border-border/40 bg-card shadow-sm">
            <div className="h-[400px] w-full animate-pulse bg-muted/20" />
          </div>
        </div>
      ) : q.data?.data.length === 0 ? (
        <div 
          className="rounded-[2rem] border border-dashed border-border bg-card p-24 text-center"
          role="status"
          aria-live="polite"
        >
          <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-3xl bg-primary/5">
            <ClipboardList className="size-8 text-primary/30" aria-hidden="true" />
          </div>
          <h3 className="text-lg font-bold text-foreground">{t.no_orders}</h3>
          <p className="mt-2 text-sm text-muted-foreground">Try adjusting your search or filters to find what you're looking for.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Phone / tablet: card list (tables squeeze badly under 1024px) */}
          <div className="space-y-3 lg:hidden">
            {q.data?.data.map((o) => (
              <article
                key={o.id}
                onClick={() => {
                  setSelectedOrderId(o.id);
                  setIsQuickViewOpen(true);
                }}
                className="rounded-3xl border border-border/60 bg-card p-4 shadow-sm active:scale-[0.995]"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <p className="truncate font-bold text-foreground">{o.order_number}</p>
                      {isNewOrder(o) && (
                        <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary-foreground">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {new Date(o.created_at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  <p className="shrink-0 text-base font-bold tabular-nums text-foreground">
                    {formatINR(Number(o.total))}
                  </p>
                </div>

                <div className="mt-3 min-w-0 text-sm">
                  <p className="truncate font-semibold text-foreground">
                    {o.address_snapshot?.name || o.address_snapshot?.recipient_name || "—"}
                  </p>
                  <p className="truncate text-[12px] text-muted-foreground">
                    {o.address_snapshot?.phone}
                    {o.address_snapshot?.city ? ` · ${o.address_snapshot.city}` : ""}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-muted px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {o.delivery_type}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${o.payment_status === "paid" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                  >
                    {paymentLabel(o)}
                  </span>
                  {(o.scheduled_at || o.estimated_delivery_at) && (
                    <span className="rounded-lg bg-muted px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {new Date(
                        (o.scheduled_at ?? o.estimated_delivery_at) as string,
                      ).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <select
                    value={o.status}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setStatus.mutate({ id: o.id, status: e.target.value })}
                    className="min-h-11 w-full min-w-0 rounded-xl border border-border/60 bg-background px-3 text-[11px] font-bold uppercase tracking-wider focus:outline-none focus:ring-4 focus:ring-primary/5"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {translateStatus(s)}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedOrderId(o.id);
                      setIsQuickViewOpen(true);
                    }}
                    className="min-h-11 shrink-0 rounded-xl bg-primary px-4 text-[11px] font-bold uppercase tracking-wider text-primary-foreground"
                  >
                    {(t as any).details}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm lg:block">
            <div className="overflow-x-auto">

              <table className="w-full text-sm">
                <thead className="border-b border-border/40 bg-muted/20 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                  <tr>
                    <th className="px-6 py-4 text-left">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === q.data?.data.length && q.data?.data.length > 0}
                        onChange={toggleAll}
                        className="size-4 rounded border-border/60 bg-background text-primary focus:ring-primary/20"
                      />
                    </th>
                    <th className="cursor-pointer px-6 py-4 text-left transition-colors hover:text-foreground" onClick={() => toggleSort("order_number")}>
                      <div className="flex items-center gap-2">{t.table_order} {getSortIcon("order_number")}</div>
                    </th>
                    <th className="px-6 py-4 text-left">{t.table_recipient}</th>
                    <th className="px-6 py-4 text-left">{t.table_delivery}</th>
                    <th className="px-6 py-4 text-left">Slot</th>
                    <th className="cursor-pointer px-6 py-4 text-left transition-colors hover:text-foreground" onClick={() => toggleSort("total")}>
                      <div className="flex items-center gap-2">{t.table_total} {getSortIcon("total")}</div>
                    </th>
                    <th className="px-6 py-4 text-left">{t.table_payment}</th>
                    <th className="px-6 py-4 text-left">{t.table_status}</th>
                    <th className="px-6 py-4 text-right">{t.table_action}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {q.data?.data.map((o) => (
                    <tr
                      key={o.id}
                      onClick={(e) => {
                        // Avoid double navigation if the user clicks the row vs the button
                        if ((e.target as HTMLElement).closest('button, a, select, input')) return;
                        
                        setSelectedOrderId(o.id);
                        setIsQuickViewOpen(true);
                      }}
                      onMouseEnter={() => prefetchOrder(o.id)}
                      onFocus={() => prefetchOrder(o.id)}
                      className={`group cursor-pointer transition-colors hover:bg-muted/10 ${selectedIds.has(o.id) ? "bg-primary/5" : ""}`}
                    >
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(o.id)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleSelection(o.id)}
                          className="size-4 rounded border-border/60 bg-background text-primary focus:ring-primary/20"
                        />
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderId(o.id);
                          }}
                          onMouseEnter={() => prefetchOrder(o.id)}
                          onFocus={() => prefetchOrder(o.id)}
                          className="font-bold text-foreground transition-all underline-offset-4 hover:underline hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98]"
                        >
                          {o.order_number}
                        </button>
                        {isNewOrder(o) && (
                          <span className="ml-2 inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary-foreground">
                            New
                          </span>
                        )}
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          {new Date(o.created_at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short"
                          })}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-bold text-foreground">
                          {o.address_snapshot?.name || o.address_snapshot?.recipient_name || "—"}
                        </p>
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {o.address_snapshot?.phone}
                          {o.address_snapshot?.city ? ` · ${o.address_snapshot.city}` : ""}
                        </p>
                      </td>
                      <td className="px-6 py-4 font-bold text-muted-foreground">{o.delivery_type}</td>
                      <td className="px-6 py-4 text-[11px] font-medium text-muted-foreground">
                        {o.scheduled_at || o.estimated_delivery_at
                          ? new Date(
                              (o.scheduled_at ?? o.estimated_delivery_at) as string,
                            ).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : "—"}
                      </td>
                      <td className="px-6 py-4 font-bold tabular-nums text-foreground">
                        {formatINR(Number(o.total))}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${o.payment_status === "paid" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                        >
                          {paymentLabel(o)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <select
                          value={o.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setStatus.mutate({ id: o.id, status: e.target.value })}
                          className="rounded-xl border border-border/60 bg-background px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all hover:border-primary/40 focus:outline-none focus:ring-4 focus:ring-primary/5"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {translateStatus(s)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderId(o.id);
                            setIsQuickViewOpen(true);
                          }}
                          onMouseEnter={() => prefetchOrder(o.id)}
                          onFocus={() => prefetchOrder(o.id)}
                          className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-primary px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-primary-foreground transition-all hover:scale-105 active:scale-95 shadow-sm shadow-primary/20"
                        >
                          {(t as any).details}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between px-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                {t.page_info.replace("{current}", String(page)).replace("{total}", String(totalPages))}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => updateSearch({ page: Math.max(1, page - 1) })}
                  disabled={page === 1}
                  className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-all hover:bg-muted disabled:opacity-50"
                >
                  <ChevronLeft className="size-4" /> {t.prev}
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
                        onClick={() => updateSearch({ page: pageNum })}
                        className={`grid size-9 place-items-center rounded-full text-xs font-bold transition-all ${page === pageNum ? "bg-primary text-primary-foreground shadow-lg" : "hover:bg-muted text-muted-foreground"}`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => updateSearch({ page: Math.min(totalPages, page + 1) })}
                  disabled={page === totalPages}
                  className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-all hover:bg-muted disabled:opacity-50"
                >
                  {t.next} <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}


