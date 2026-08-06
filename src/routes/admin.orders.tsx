import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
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
import { useUserPreferences } from "@/hooks/use-preferences";

export const Route = createFileRoute("/admin/orders")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: (search.q as string) || "",
    page: Number(search.page) || 1,
    sortBy: (search.sortBy as string) || "created_at",
    sortOrder: (search.sortOrder as "asc" | "desc") || "desc",
    from: (search.from as string) || "",
    to: (search.to as string) || "",
    payment_status: (search.payment_status as string) || "all",
  }),
  component: AdminOrders,
});

type Order = {
  id: string;
  order_number: string;
  status: string;
  total: number;
  delivery_type: string;
  payment_status: string;
  created_at: string;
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


function AdminOrders() {
  const { q: initialSearch, page: searchPage, sortBy, sortOrder, from, to, payment_status } = useSearch({ from: "/admin/orders" });
  const { prefs } = useUserPreferences();
  const lang = (prefs.language === "hi" ? "hi" : "en") as keyof typeof DICTIONARY;
  const t = DICTIONARY[lang];
  
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState(initialSearch || "");
  const [page, setPage] = useState(searchPage || 1);
  const [sortField, setSortField] = useState(sortBy);
  const [sortDirection, setSortDirection] = useState(sortOrder);
  const [dateRange, setDateRange] = useState({ from: from || "", to: to || "" });
  const [pStatus, setPStatus] = useState(payment_status || "all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);

  const q = useQuery({
    queryKey: ["admin-orders", filter, page, sortField, sortDirection, search, dateRange, pStatus],
    queryFn: async () => {
      let query = supabase
        .from("orders")
        .select("*", { count: "exact" });

      if (filter !== "all") query = query.eq("status", filter);
      if (pStatus !== "all") query = query.eq("payment_status", pStatus);
      if (dateRange.from) query = query.gte("created_at", dateRange.from);
      if (dateRange.to) query = query.lte("created_at", dateRange.to);

      if (search.trim()) {
        const term = `%${search.trim().toLowerCase()}%`;
        query = query.or(`order_number.ilike.${term},id.ilike.${term}`);
      }

      query = query
        .order(sortField, { ascending: sortDirection === "asc" })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      const { data, error, count } = await query;
      if (error) throw error;
      return { data: data as Order[], totalCount: count || 0 };
    },
  });

  const exportCSV = async () => {
    try {
      let query = supabase.from("orders").select("*");
      if (filter !== "all") query = query.eq("status", filter);
      if (pStatus !== "all") query = query.eq("payment_status", pStatus);
      if (dateRange.from) query = query.gte("created_at", dateRange.from);
      if (dateRange.to) query = query.lte("created_at", dateRange.to);
      query = query.order(sortField, { ascending: sortDirection === "asc" });

      const { data, error } = await query;
      if (error) throw error;
      
      const headers = ["Order Number", "Total", "Status", "Payment", "Created At"];
      const rows = (data as Order[]).map(o => [o.order_number, o.total, o.status, o.payment_status, o.created_at].join(","));
      const csv = [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `orders_${new Date().toISOString()}.csv`;
      a.click();
    } catch {
      toast.error(t.error_export);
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
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
    setPage(1); // Reset to first page on sort change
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
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h2 className="font-serif text-2xl font-semibold">{t.orders} ({q.data?.totalCount || 0})</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t.search_placeholder}
              className="w-72 rounded-full border border-border bg-background py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>
        
        <div className="flex gap-1 overflow-x-auto rounded-full border border-border/60 bg-card p-1 scrollbar-hide">
          <button
            onClick={() => { setFilter("all"); setPage(1); }}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition-all ${filter === "all" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            {t.all}
          </button>
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => { setFilter(s); setPage(1); }}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition-all ${filter === s ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {translateStatus(s)}
            </button>
          ))}
        </div>
      </div>

      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-24">
          <Loader2 className="size-8 animate-spin text-primary/60" />
        </div>
      ) : q.data?.data.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-16 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary/5">
            <ClipboardList className="size-6 text-primary/40" />
          </div>
          <p className="text-muted-foreground">{t.no_orders}</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
            <table className="min-w-full text-sm">
              <thead className="border-b border-border/40 bg-muted/20 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="cursor-pointer px-6 py-4 text-left transition-colors hover:text-foreground" onClick={() => toggleSort("order_number")}>
                    <div className="flex items-center">{t.table_order} {getSortIcon("order_number")}</div>
                  </th>
                  <th className="px-6 py-4 text-left">{t.table_recipient}</th>
                  <th className="px-6 py-4 text-left">{t.table_delivery}</th>
                  <th className="cursor-pointer px-6 py-4 text-left transition-colors hover:text-foreground" onClick={() => toggleSort("total")}>
                    <div className="flex items-center">{t.table_total} {getSortIcon("total")}</div>
                  </th>
                  <th className="px-6 py-4 text-left">{t.table_payment}</th>
                  <th className="px-6 py-4 text-left">{t.table_status}</th>
                  <th className="px-6 py-4 text-right">{t.table_action}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {q.data?.data.map((o) => (
                  <tr key={o.id} className="group transition-colors hover:bg-muted/10">
                    <td className="px-6 py-4">
                      <p className="font-bold text-foreground">{o.order_number}</p>
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {new Date(o.created_at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN")}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-foreground">
                        {o.address_snapshot?.name || o.address_snapshot?.recipient_name || "—"}
                      </p>
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {o.address_snapshot?.phone}
                        {o.address_snapshot?.city ? ` · ${o.address_snapshot.city}` : ""}
                      </p>
                    </td>
                    <td className="px-6 py-4 font-medium text-muted-foreground">{o.delivery_type}</td>
                    <td className="px-6 py-4 font-bold tabular-nums text-foreground">
                      {formatINR(Number(o.total))}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${o.payment_status === "paid" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                      >
                        {paymentLabel(o)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={o.status}
                        onChange={(e) => setStatus.mutate({ id: o.id, status: e.target.value })}
                        className="rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-bold transition-all hover:border-primary/40 focus:outline-none focus:ring-2 focus:ring-primary/20"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {translateStatus(s)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to="/admin/orders/$id"
                        params={{ id: o.id }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background px-4 py-2 text-xs font-bold text-muted-foreground transition-all hover:border-primary/40 hover:text-primary active:scale-95"
                      >
                        {t.open} <ExternalLink className="size-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-2 pt-4">
              <p className="text-xs font-medium text-muted-foreground">
                {t.page_info.replace("{current}", String(page)).replace("{total}", String(totalPages))}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p: number) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-bold transition-all hover:bg-muted disabled:opacity-50"
                >
                  <ChevronLeft className="size-3.5" /> {t.prev}
                </button>
                <button
                  onClick={() => setPage((p: number) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-card px-4 py-2 text-xs font-bold transition-all hover:bg-muted disabled:opacity-50"
                >
                  {t.next} <ChevronRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

