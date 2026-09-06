// Admin order detail — full lifecycle control:
//   status update (logs to order_status_events), driver assignment,
//   admin notes, invoice number, item breakdown, address & map,
//   printable invoice via downloadOrderReceipt().
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Printer,
  MapPin,
  Phone,
  User,
  Package,
  ShieldCheck,
  Camera,
  CheckCircle2,
  FileDown,
  Mail,
  ExternalLink,
  History,
  CreditCard,
  Bell,
  X,
  ChevronRight,
  LayoutDashboard,
  Calendar,
  Clock,
  Lock,
  AlertCircle,
  RotateCw,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/veggie-data";
import { auditOrderAccess } from "@/lib/order-audit.functions";
import { PaymentTimeline } from "@/components/veggie/PaymentTimeline";
import { PaymentDetailsCard } from "@/components/veggie/PaymentDetailsCard";
import { PaymentSummaryHeader } from "@/components/veggie/PaymentSummaryHeader";
import { PaymentRecoveryPanel } from "@/components/veggie/PaymentRecoveryPanel";
import { paymentLabel } from "@/lib/razorpay-settlement";
import { getAdminOrderCustomer, resendOrderInvoice, notifyCustomer, cancelOrder, updateOrderStatus, submitRefundRequest, getOrderInternalNotes, saveOrderAdminNote } from "@/lib/admin-order.functions";
import { markOrderSeen } from "@/components/admin/AdminNotificationProvider";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    posthog?: {
      capture: (event: string, properties?: Record<string, any>) => void;
    };
  }
}


export const Route = createFileRoute("/admin/orders/$id")({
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
    // Preserve list filters so "Back to Orders" works exactly as expected.
    q: (search.q as string) || "",
    page: Number(search.page) || 1,
    sortBy: (search.sortBy as string) || "created_at",
    sortOrder: (search.sortOrder as "asc" | "desc") || "desc",
    from: (search.from as string) || "",
    to: (search.to as string) || "",
    payment_status: (search.payment_status as string) || "all",
    orderId: (search.orderId as string) || undefined,
  }),
  component: AdminOrderDetail,
  head: () => ({
    meta: [{ title: "Order Details · Admin · VeggieDoor" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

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

type OrderRow = {
  id: string;
  order_number: string;
  invoice_number: string | null;
  status: string;
  total: number;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  platform_fee: number | null;
  taxes: number | null;
  coupon_code: string | null;
  delivery_type: string;
  payment_method: string;
  payment_status: string;
  transaction_id: string | null;
  scheduled_at: string | null;
  estimated_delivery_at: string | null;
  driver_id: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  delivery_otp: string | null;
  otp_verified_at: string | null;
  otp_expires_at: string | null;
  otp_attempts: number | null;
  otp_locked_until: string | null;
  proof_photo_url: string | null;
  delivered_by: string | null;
  delivered_at: string | null;
  notes: string | null;
  special_instructions: string | null;
  address_snapshot: Record<string, string | number | undefined> & {
    name?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    pincode?: string;
    latitude?: number;
    longitude?: number;
  };
  created_at: string;
  user_id: string;
};

type ItemRow = {
  id: string;
  product_name: string;
  product_slug?: string | null;
  product_image?: string | null;
  category?: string | null;
  quantity: number;
  weight_grams: number | null;
  unit_price: number;
  line_total: number;
};

type EventRow = {
  id: string;
  status: string;
  note: string | null;
  created_at: string;
};

function AdminOrderDetail() {
  const { id } = Route.useParams();
  const search = Route.useSearch() as any;
  const qc = useQueryClient();
  const fetchCustomer = useServerFn(getAdminOrderCustomer);
  const resendInvoice = useServerFn(resendOrderInvoice);
  const notifyCustomerFn = useServerFn(notifyCustomer);
  const cancelOrderFn = useServerFn(cancelOrder);
  const updateStatusFn = useServerFn(updateOrderStatus);
  const processRefundFn = useServerFn(submitRefundRequest);
  const audit = useServerFn(auditOrderAccess);
  const [retryKey, setRetryKey] = useState(0);

  // Mark seen on load
  useEffect(() => {
    markOrderSeen(id);
  }, [id]);

  const isMalformedId = !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

  const q = useQuery({
    queryKey: ["admin-order-detail", id, retryKey],
    enabled: !isMalformedId,
    queryFn: async () => {
      console.log('Fetching order details for ID:', id);
      // 1. Fetch Order with Items and Events
      const [{ data: order, error: e1 }, itemsRes, { data: events, error: e3 }] =
        await Promise.all([
          supabase.from("orders").select("*").eq("id", id).maybeSingle(),
          supabase
            .from("order_items")
            .select("*")
            .eq("order_id", id)
            .order("created_at", { ascending: true }),
          supabase
            .from("order_status_events")
            .select("id, status, note, created_at")
            .eq("order_id", id)
            .order("created_at", { ascending: true }),
        ]);

      if (e1) {
        console.error("Order fetch error:", e1);
        throw new Error(`Database error: ${e1.message} (Code: ${e1.code})`);
      }
      if (!order) {
        throw new Error("Order not found or permission denied. Check RLS policies or order ID.");
      }

      // 2. Fetch Customer Details
      const customerData = await fetchCustomer({ data: { orderId: id } });

      // 3. Resolve Product Images
      const rawItems: any[] = itemsRes.error ? [] : (itemsRes.data ?? []);
      let imageMap: Record<string, string | null> = {};
      const productIds = Array.from(
        new Set(rawItems.map((it) => it.product_id).filter(Boolean)),
      ) as string[];

      if (productIds.length) {
        const { data: prods } = await supabase
          .from("products")
          .select("id, image_url, category")
          .in("id", productIds);
        imageMap = Object.fromEntries((prods ?? []).flatMap((p: any) => [
          [p.id, p.image_url],
          [`${p.id}_cat`, p.category]
        ]));
      }

      const mappedItems = rawItems.map((it) => ({
        ...it,
        product_image:
          it.image_url ?? (it.product_id ? (imageMap[it.product_id] ?? null) : null),
        category: (it.product_id && (imageMap as any)[`${it.product_id}_cat`]) || null,
      }));

      // Audit log on successful fetch
      void audit({ data: { orderId: id, context: "admin_detail" } });

      return {
        order: order as OrderRow,
        items: mappedItems as ItemRow[],
        events: (e3 ? [] : (events ?? [])) as EventRow[],
        customer: customerData,
      };
    },
  });

  const order = q.data?.order;
  const [notes, setNotes] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [resending, setResending] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [actionReason, setActionReason] = useState("");
  const [refundAmount, setRefundAmount] = useState<string>("");

  // Live sync: any change to this order (status, payment, items, timeline)
  // lands on screen without a refresh.
  useEffect(() => {
    const channel = supabase
      .channel(`admin-order-${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `id=eq.${id}` },
        () => qc.invalidateQueries({ queryKey: ["admin-order-detail", id] }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_items", filter: `order_id=eq.${id}` },
        () => qc.invalidateQueries({ queryKey: ["admin-order-detail", id] }),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "order_status_events",
          filter: `order_id=eq.${id}`,
        },
        () => qc.invalidateQueries({ queryKey: ["admin-order-detail", id] }),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payment_events",
          filter: `order_id=eq.${id}`,
        },
        () => qc.invalidateQueries({ queryKey: ["admin-order-detail", id] }),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payment_captures",
          filter: `order_id=eq.${id}`,
        },
        () => qc.invalidateQueries({ queryKey: ["admin-order-detail", id] }),
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_notifications",
          filter: `order_id=eq.${id}`,
        },
        () => qc.invalidateQueries({ queryKey: ["admin-order-detail", id] }),
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notification_deliveries",
        },
        (msg: any) => {
          // If this delivery is for the current customer, refresh stats
          if (msg.new?.user_id === customer?.userId) {
            qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
          }
        },
      )
      .subscribe();
      return () => {
        void supabase.removeChannel(channel);
      };
    }, [id, qc]);

  const customer = q.data?.customer;

  const fetchInternalNotes = useServerFn(getOrderInternalNotes);
  const saveAdminNoteFn = useServerFn(saveOrderAdminNote);
  const internalNotesQuery = useQuery({
    queryKey: ["admin-order-internal-notes", id],
    enabled: !isMalformedId,
    queryFn: () => fetchInternalNotes({ data: { orderId: id } }),
  });
  const adminNote =
    internalNotesQuery.data?.find((n) => n.kind === "admin_note")?.note ?? "";

  useEffect(() => {
    if (order) {
      setDriverName(order.driver_name ?? "");
      setDriverPhone(order.driver_phone ?? "");
    }
  }, [order?.id, order?.driver_name, order?.driver_phone]);

  useEffect(() => {
    setNotes(adminNote);
  }, [adminNote]);

  const verifyOtp = useMutation({
    mutationFn: async () => {
      if (!order) throw new Error("Order not loaded");
      const cleaned = otpInput.trim();
      const { data, error } = await supabase.rpc("verify_delivery_otp", {
        _order_id: id,
        _otp: cleaned,
      });
      if (error) throw error;
      const res = data as {
        ok: boolean;
        reason: string;
        attempts_remaining?: number;
        locked_until?: string | null;
      };
      if (!res.ok) {
        const map: Record<string, string> = {
          mismatch: `Wrong OTP · ${res.attempts_remaining ?? 0} attempts remaining`,
          locked: `Locked out until ${res.locked_until ? new Date(res.locked_until).toLocaleTimeString() : "later"}`,
          locked_after_max_attempts: "Too many failed attempts — locked for 15 minutes",
          expired: "OTP expired — regenerate by resending the order",
          already_verified: "Already verified",
          no_otp: "No OTP has been issued yet",
        };
        throw new Error(map[res.reason] ?? res.reason);
      }
      // Stamp delivered_by alongside verification (RLS UPDATE by admin ok).
      if (driverName) {
        await supabase.from("orders").update({ delivered_by: driverName }).eq("id", id);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-otp-attempts", id] });
      toast.success("OTP verified");
      setOtpInput("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const attemptsQ = useQuery({
    queryKey: ["admin-otp-attempts", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("otp_verification_attempts")
        .select("id, actor_email, success, reason, attempt_number, created_at")
        .eq("order_id", id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as Array<{
        id: string;
        actor_email: string | null;
        success: boolean;
        reason: string | null;
        attempt_number: number | null;
        created_at: string;
      }>;
    },
  });

  const markDelivered = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("orders").update({ status: "delivered" }).eq("id", id);
      if (error) throw error;
      
      // Release rider when order is delivered
      if (order?.driver_id) {
        await supabase.from("rider_availability").update({ status: 'available' }).eq("user_id", order.driver_id);
      }

      await supabase
        .from("order_status_events")
        .insert({ order_id: id, status: "delivered", note: "Delivered · OTP verified" })
        .then(
          () => {},
          () => {},
        );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success("Marked delivered · customer notified");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function uploadProof(file: File) {
    setUploadingProof(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("delivery-proof")
        .upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: signed } = await supabase.storage
        .from("delivery-proof")
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      const url = signed?.signedUrl ?? null;
      const { error } = await supabase.from("orders").update({ proof_photo_url: url }).eq("id", id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
      toast.success("Proof of delivery uploaded");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploadingProof(false);
    }
  }

  const updateStatus = useMutation({
    mutationFn: async (status: string) => {
      await updateStatusFn({ data: { orderId: id, status } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success("Status updated · customer notified");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveMeta = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("orders")
        .update({
          driver_name: driverName || null,
          driver_phone: driverPhone || null,
        })
        .eq("id", id);
      if (error) throw error;

      // Internal note is stored in the admin-only table, never on the order row.
      await saveAdminNoteFn({ data: { orderId: id, note: notes } });
      
      // If we just assigned a driver, ensure they are online and on_delivery
      if (order?.driver_id) {
        await supabase.from("rider_availability")
          .update({ is_online: true, status: 'on_delivery' })
          .eq("user_id", order.driver_id);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-order-internal-notes", id] });
      toast.success("Order details saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleCancelOrder = useMutation({
    mutationFn: async () => {
      await cancelOrderFn({ data: { orderId: id, reason: actionReason } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
      setCancelModalOpen(false);
      setActionReason("");
      toast.success("Order cancelled");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleRefundOrder = useMutation({
    mutationFn: async () => {
      const amount = refundAmount ? parseFloat(refundAmount) : NaN;
      if (!amount || Number.isNaN(amount) || amount <= 0) {
        throw new Error("Enter a refund amount greater than 0");
      }
      await processRefundFn({
        data: {
          orderId: id,
          amount,
          reason: actionReason,
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
      setRefundModalOpen(false);
      setActionReason("");
      setRefundAmount("");
      toast.success("Refund processed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const Breadcrumbs = () => (
    <nav className="flex items-center gap-2 text-xs font-medium text-muted-foreground/60">
      <Link to="/admin" className="flex items-center gap-1 hover:text-foreground">
        <LayoutDashboard className="size-3" />
        Admin
      </Link>
      <ChevronRight className="size-3" />
      <Link 
        to="/admin/orders" 
        search={search}
        className="hover:text-foreground"
      >
        Orders
      </Link>
      <ChevronRight className="size-3" />
      <span className="text-foreground">{order?.order_number || "Order Details"}</span>
    </nav>
  );

  if (q.isLoading || (q.isPending && !isMalformedId)) {
    return (
      <div className="space-y-6">
        <Breadcrumbs />
        
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <div className="h-4 w-24 animate-pulse rounded bg-muted/60" />
            <div className="h-10 w-64 animate-pulse rounded bg-muted/60" />
          </div>
          <div className="flex gap-3">
            <div className="h-10 w-28 animate-pulse rounded-full bg-muted/60" />
            <div className="h-10 w-28 animate-pulse rounded-full bg-muted/60" />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="h-32 animate-pulse rounded-3xl bg-card border border-border/40" />
              <div className="h-32 animate-pulse rounded-3xl bg-card border border-border/40" />
            </div>

            <div className="rounded-3xl border border-border/40 bg-card overflow-hidden">
              <div className="p-6 border-b border-border/40">
                <div className="h-6 w-32 animate-pulse rounded bg-muted/60" />
              </div>
              <div className="p-6 space-y-6">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="size-16 animate-pulse rounded-2xl bg-muted/60" />
                    <div className="flex-1 space-y-2">
                      <div className="h-5 w-48 animate-pulse rounded bg-muted/60" />
                      <div className="h-4 w-24 animate-pulse rounded bg-muted/60" />
                    </div>
                    <div className="h-6 w-16 animate-pulse rounded bg-muted/60" />
                  </div>
                ))}
              </div>
            </div>

            <div className="h-64 animate-pulse rounded-3xl bg-card border border-border/40" />
          </div>

          <div className="space-y-6">
            <div className="h-80 animate-pulse rounded-3xl bg-card border border-border/40" />
            <div className="h-48 animate-pulse rounded-3xl bg-card border border-border/40" />
            <div className="h-40 animate-pulse rounded-3xl bg-card border border-border/40" />
          </div>
        </div>

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/20 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-4 rounded-3xl bg-card/80 p-8 shadow-2xl border border-border/40 backdrop-blur-md">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="text-sm font-medium animate-pulse text-muted-foreground">Loading order details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!order || isMalformedId) {
    return (
      <div className="space-y-6">
        <Breadcrumbs />
        <div className="flex min-h-[60vh] flex-col items-center justify-center space-y-8 rounded-3xl border border-dashed border-border/60 bg-card/50 p-12 text-center backdrop-blur-sm">
          <div className="relative">
            <div className="absolute inset-0 -z-10 animate-pulse rounded-full bg-primary/10 blur-2xl" />
            <Package className="size-20 text-muted-foreground/20" />
          </div>
          
          <div className="max-w-md space-y-2">
            <h2 className="font-serif text-3xl font-medium tracking-tight text-foreground">
              {isMalformedId ? "Invalid Order ID" : q.isError ? "Access Denied / Error" : "Order not found"}
            </h2>
            <div className="space-y-4">
              <p className="text-muted-foreground">
                {isMalformedId 
                  ? "The order ID provided is not in the correct format. Please check the URL and try again."
                  : q.error 
                    ? `We encountered an issue: ${(q.error as Error).message}`
                    : "The order you're looking for doesn't exist or you don't have the required permissions."}
              </p>

              <div className="mx-auto w-full max-w-sm rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-left">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-destructive/70">Diagnostics</p>
                <code className="block break-all text-xs font-mono text-destructive">
                  ID: {id}<br/>
                  Status: {isMalformedId ? "Malformed" : q.isError ? "Query Error" : "Empty Record"}
                </code>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                window.posthog?.capture("admin_order_retry_clicked", { order_id: id });
                setRetryKey(k => k + 1);
              }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-primary px-8 text-sm font-semibold text-white shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100"
            >
              <RotateCw className="size-4" />
              Retry
            </button>
            
            <Link 
              to="/admin/orders" 
              search={search}
              onClick={() => {
                window.posthog?.capture('admin_order_back_to_list_clicked', { from_order_id: id });
              }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-border/60 bg-card px-8 text-sm font-semibold transition-all hover:bg-muted/50 active:scale-[0.98]"
            >
              <ArrowLeft className="size-4" />
              Back to Orders
            </Link>
          </div>
          
          {(order === null || isMalformedId) && !q.error && (
            <p className="text-xs text-muted-foreground/60">
              Order ID: <span className="font-mono">{id}</span>
            </p>
          )}
        </div>
      </div>
    );
  }


  async function buildInvoice(mode: "save" | "print") {
    if (!order) return;
    try {
      const { generateDbInvoice } = await import("@/lib/receipt-db");
      const { getProduct } = await import("@/lib/veggie-data");
      await generateDbInvoice(
        order as unknown as any,
        q.data!.items as unknown as any,
        (slug) => getProduct(slug)?.name || slug,
        mode,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not generate invoice");
    }
  }

  async function handleResendInvoice() {
    setResending(true);
    try {
      const res = await resendInvoice({ data: { orderId: id } });
      qc.invalidateQueries({ queryKey: ["admin-order-detail", id] });
      toast.success(`Invoice ${res.invoiceNumber} re-sent to the customer`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setResending(false);
    }
  }

  const [notifying, setNotifying] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState("");


  async function handleNotifyCustomer() {
    const msg = prompt("Enter message for customer:", notificationMsg);
    if (!msg) return;
    setNotifying(true);
    try {
      await notifyCustomerFn({ data: { orderId: id, message: msg } });
      toast.success("Notification sent to customer");
      setNotificationMsg("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setNotifying(false);
    }
  }

  const addr = order.address_snapshot;
  const mapsUrl =
    addr?.latitude && addr?.longitude
      ? `https://www.google.com/maps?q=${addr.latitude},${addr.longitude}`
      : `https://www.google.com/maps/search/${encodeURIComponent([addr?.line1, addr?.city, addr?.pincode].filter(Boolean).join(", "))}`;

  return (
    <section className="space-y-6">
      <Breadcrumbs />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/orders"
            search={search}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border/60 bg-card px-4 text-sm font-semibold text-muted-foreground transition-all hover:bg-muted/50 hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Back to Orders
          </Link>
          <div className="h-4 w-px bg-border/60" />
          <h1 className="font-serif text-xl font-medium tracking-tight">Order Details</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => buildInvoice("save")}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted/40"
          >
            <FileDown className="size-3.5" /> Download PDF
          </button>
          <button
            onClick={() => buildInvoice("print")}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted/40"
          >
            <Printer className="size-3.5" /> Print
          </button>
          <button
            onClick={handleResendInvoice}
            disabled={resending}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted/40 disabled:opacity-60"
          >
            {resending ? <Loader2 className="size-3.5 animate-spin" /> : <Mail className="size-3.5" />}
            Resend Invoice
          </button>
          <button
            onClick={handleNotifyCustomer}
            disabled={notifying}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted/40 disabled:opacity-60"
          >
            {notifying ? <Loader2 className="size-3.5 animate-spin" /> : <Bell className="size-3.5" />}
            Notify Customer
          </button>
          {order.status !== "cancelled" && (
            <button
              onClick={() => setCancelModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-destructive/20 bg-destructive/5 px-4 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-60"
            >
              <X className="size-3.5" />
              Cancel Order
            </button>
          )}
        </div>
      </div>

      <header className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm overflow-hidden relative">
        <div className="absolute top-0 right-0 p-6">
          <div className="flex flex-col items-end gap-1">
            <span className={cn(
              "rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider",
              order.payment_status === 'paid' ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
            )}>
              {order.payment_status === 'paid' ? 'Paid' : 'Payment Pending'}
            </span>
            {order.payment_status === 'failed' && (
              <span className="rounded-full bg-destructive/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-destructive">
                Payment Failed
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Reference {order.order_number}</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl font-medium tracking-tight">
              Order #{order.invoice_number?.split('/').pop() || order.order_number}
            </h1>
            {order.invoice_number && (
              <button 
                onClick={() => toast.info("Invoice generation coming soon for this order format.")}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                <Printer className="size-3" /> View PDF Invoice
              </button>
            )}
            {order.status !== 'cancelled' && order.status !== 'refunded' && (
              <button 
                onClick={() => setCancelModalOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive hover:underline"
              >
                <X className="size-3" /> Cancel Order
              </button>
            )}
            {order.payment_status === 'paid' && order.status !== 'refunded' && (
              <button 
                onClick={() => {
                  setRefundAmount(order.total.toString());
                  setRefundModalOpen(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 hover:underline"
              >
                <History className="size-3" /> Issue Refund
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="size-3.5" />
              {new Date(order.created_at).toLocaleDateString()} at {new Date(order.created_at).toLocaleTimeString()}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5" />
              {order.scheduled_at 
                ? `Scheduled: ${new Date(order.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` 
                : "Instant Delivery"}
            </span>
            <span className="font-mono text-[10px] opacity-60">ID: {order.id}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-border/40 pt-6">
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Order Status
            </label>
            <select
              value={order.status}
              onChange={(e) => updateStatus.mutate(e.target.value)}
              className={cn(
                "rounded-xl border border-border/60 bg-background px-4 py-2 text-xs font-bold capitalize transition-all focus:ring-4 focus:ring-primary/5",
                order.status === 'delivered' ? 'text-emerald-600 border-emerald-200' : 
                order.status === 'cancelled' ? 'text-destructive border-destructive/20' : 
                'text-foreground'
              )}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>

          <div className="h-4 w-px bg-border/40" />

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Payment Status</span>
            <span
              className={cn(
                "rounded-xl px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider",
                order.payment_status === "paid" ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-muted text-muted-foreground border border-border/60"
              )}
            >
              {paymentLabel({ status: order.status, payment_status: order.payment_status })}
            </span>
          </div>

          <div className="h-4 w-px bg-border/40" />

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Delivery</span>
            <span className="rounded-xl bg-muted/50 border border-border/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {order.delivery_type}
            </span>
          </div>

          <div className="h-4 w-px bg-border/40" />

          <div
            className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-muted/30 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground cursor-not-allowed"
          >
            Track Live <Lock className="size-3" />
          </div>
        </div>
      </header>


      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <Package className="size-4 text-primary" /> Items ({q.data?.items.length ?? 0})
            </h2>
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr>
                   <th className="pb-2">Item</th>
                   <th className="pb-2 text-right">Category</th>
                   <th className="pb-2 text-right">Qty</th>
                   <th className="pb-2 text-right">Weight</th>
                   <th className="pb-2 text-right">Price</th>
                   <th className="pb-2 text-right">Line</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {q.data!.items.map((it: any) => (
                  <tr key={it.id}>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        {it.product_image && (
                          <img 
                            src={it.product_image} 
                            alt={it.product_name} 
                            className="size-10 rounded-lg object-cover" 
                          />
                        )}
                        <span>{it.product_name}</span>
                      </div>
                    </td>
                     <td className="py-3 text-right tabular-nums text-muted-foreground">
                       {it.category || "—"}
                     </td>
                     <td className="py-3 text-right tabular-nums">{it.quantity}</td>
                     <td className="py-3 text-right tabular-nums text-muted-foreground">
                       {it.weight_grams ?? "—"} g
                     </td>
                     <td className="py-3 text-right tabular-nums text-muted-foreground">
                       {formatINR(Number(it.unit_price))}
                     </td>
                     <td className="py-3 text-right tabular-nums font-semibold">
                       {formatINR(Number(it.line_total))}
                     </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="mt-4 space-y-1 border-t border-border/60 pt-4 text-sm">
              <Row label="Subtotal" value={formatINR(Number(order.subtotal))} />
              <Row
                label="Delivery"
                value={
                  Number(order.delivery_fee) === 0 ? "Free" : formatINR(Number(order.delivery_fee))
                }
              />
              {order.platform_fee != null && (
                <Row label="Platform fee" value={formatINR(Number(order.platform_fee))} />
              )}
              {order.taxes != null && (
                <Row label="Taxes (GST)" value={formatINR(Number(order.taxes))} />
              )}
              {Number(order.discount) > 0 && (
                <Row
                  label={`Coupon ${order.coupon_code ?? ""}`}
                  value={`− ${formatINR(Number(order.discount))}`}
                />
              )}
              <div className="mt-2 border-t border-border/60 pt-2 space-y-1">
                <Row label="Amount Paid" value={order.payment_status === 'paid' ? formatINR(Number(order.total)) : formatINR(0)} />
                <Row 
                  label="Amount Pending" 
                  value={order.payment_status === 'paid' ? formatINR(0) : formatINR(Number(order.total))} 
                  className={order.payment_status !== 'paid' ? "text-destructive" : ""}
                />
                <Row label="Total Savings" value={formatINR(Number(order.discount || 0))} className="text-emerald-600" />
              </div>
              <Row label="Grand Total" value={formatINR(Number(order.total))} bold />

            </dl>
          </section>

          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <Phone className="size-4 text-primary" /> Customer & Delivery
            </h2>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase text-muted-foreground">Customer Details</h3>
                <div className="space-y-1 text-sm">
                  <p className="flex items-center gap-2"><User className="size-3.5" /> {addr?.recipient_name || "—"}</p>
                  <p className="flex items-center gap-2 text-muted-foreground"><Phone className="size-3.5" /> {addr?.phone || "—"}</p>
                </div>
                
                <h3 className="mt-4 text-xs font-bold uppercase text-muted-foreground">Addresses</h3>
                <div className="space-y-3 text-sm">
                  <div>
                    <p className="font-semibold text-xs text-primary/80">Delivery Address</p>
                    <p>{addr?.line1}{addr?.line2 ? `, ${addr?.line2}` : ""}</p>
                    <p>{addr?.city}, {addr?.pincode}</p>
                    <a 
                      href={mapsUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      <MapPin className="size-3" /> View on Google Maps
                    </a>
                  </div>
                  {order.special_instructions && (
                    <div className="rounded-xl bg-muted/50 p-3">
                      <p className="font-semibold text-xs text-muted-foreground uppercase">Instructions</p>
                      <p className="italic">{order.special_instructions}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase text-muted-foreground">Payment Details</h3>
                <PaymentDetailsCard
                  orderId={order.id}
                  paymentMethod={order.payment_method}
                  paymentStatus={order.payment_status}
                  transactionId={order.transaction_id}
                  total={Number(order.total ?? 0)}
                  admin
                  showDashboardLink
                />
                {order.coupon_code && (
                  <div className="rounded-2xl border border-primary/20 bg-emerald-50/30 p-4">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-emerald-700">Applied Coupon</p>
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-sm font-bold text-emerald-800">{order.coupon_code}</p>
                      <p className="text-sm font-bold text-emerald-700">−{formatINR(Number(order.discount || 0))}</p>
                    </div>
                  </div>
                )}
                {!order.coupon_code && (
                  <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Coupon Information</p>
                    <p className="mt-1 text-sm text-muted-foreground">No coupon applied</p>
                  </div>
                )}


                <h3 className="text-xs font-bold uppercase text-muted-foreground">Delivery Admin</h3>
                <div className="space-y-3">
                  <input
                    placeholder="Driver Name"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                  <button
                    onClick={() => saveMeta.mutate()}
                    disabled={saveMeta.isPending}
                    className="w-full rounded-full bg-foreground text-background py-2 text-xs font-bold hover:opacity-90 disabled:opacity-50"
                  >
                    {saveMeta.isPending ? "Saving..." : "Update Details"}
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <h2 className="mb-3 font-semibold">Status timeline</h2>
            {q.data!.events.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No events yet. Changing status will start the timeline.
              </p>
            ) : (
              <ol className="space-y-3">
                {q.data!.events.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 text-sm">
                    <span className="mt-1 size-2 rounded-full bg-primary" />
                    <div className="flex-1">
                      <p className="font-semibold capitalize">{e.status.replace(/_/g, " ")}</p>
                      {e.note && <p className="text-xs text-muted-foreground">{e.note}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-muted-foreground">
                        {new Date(e.created_at).toLocaleDateString()}
                      </p>
                      <p className="text-[10px] text-muted-foreground/60">
                        {new Date(e.created_at).toLocaleTimeString()}
                      </p>
                    </div>

                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <h2 className="mb-4 font-semibold flex items-center gap-2">
              <History className="size-4 text-primary" /> Payment timeline
            </h2>
            <PaymentSummaryHeader orderId={order.id} total={Number(order.total ?? 0)} />
            <PaymentTimeline orderId={order.id} />
          </section>

          <PaymentRecoveryPanel
            orderId={order.id}
            paymentStatus={order.payment_status}
            paymentMethod={order.payment_method ?? ""}
            total={Number(order.total ?? 0)}
          />
        </div>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="flex items-center gap-2 font-semibold">
                <User className="size-4 text-primary" /> Customer Profile
              </h2>
              {customer?.userId && (
                <Link
                  to="/admin/customers/$id"
                  params={{ id: customer.userId }}
                  className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/10 transition-all"
                >
                  View Profile
                </Link>
              )}
            </div>
            {!customer ? (
              <p className="text-sm text-muted-foreground">No customer information available.</p>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-lg font-serif font-medium">
                    {customer.name || addr?.recipient_name || addr?.name || "—"}
                  </p>
                  <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
                    ID: {customer.userId?.slice(0, 8) || "—"}
                  </p>
                </div>

                <div className="grid gap-3 pt-2">
                  <div className="space-y-0.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Contact</p>
                    <p className="text-sm font-medium">{customer.email || "—"}</p>
                    <p className="text-sm text-muted-foreground">{customer.phone || addr?.phone || "—"}</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-0.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Member Since</p>
                      <p className="text-sm font-medium">
                        {customer.memberSince ? new Date(customer.memberSince).toLocaleDateString() : "—"}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Status</p>
                      <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-600">Active</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl bg-muted/30 p-4">
                  <div className="flex-1 space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Total Orders</p>
                    <p className="text-lg font-serif font-medium">{customer.orderCount || 0}</p>
                  </div>
                  <div className="h-8 w-px bg-border/40" />
                  <div className="flex-1 space-y-1 text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Lifetime Spent</p>
                    <p className="text-lg font-serif font-medium text-primary">
                      {formatINR(Number(customer.lifetimeValue || 0))}
                    </p>
                  </div>
                </div>

                {(customer.history?.length || 0) > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-border/60 pt-3 text-xs">
                    {customer.history.map((h: any) => (
                      <li key={h.id} className="flex items-center justify-between gap-2">
                        <Link
                          to="/admin/orders/$id"
                          params={{ id: h.id }}
                          search={{ q: "" } as never}
                          className={`font-semibold hover:underline ${h.id === order.id ? "text-primary" : ""}`}
                        >
                          {h.order_number}
                        </Link>
                        <span className="text-muted-foreground">
                          {new Date(h.created_at).toLocaleDateString()} ·{" "}
                          {formatINR(Number(h.total ?? 0))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                </div>
              )}

          </section>

          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <MapPin className="size-4 text-primary" /> Delivery address
            </h2>
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {addr?.line1}
                {addr?.line2 ? `, ${addr.line2}` : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                {addr?.city} {addr?.pincode}
              </p>
              <p className="text-xs text-muted-foreground">
                {addr?.state || "Jammu & Kashmir"}
              </p>
            </div>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-xs font-bold text-primary hover:bg-primary/20 transition-colors"
            >
              <MapPin className="size-3.5" /> Open in Google Maps
            </a>
          </section>

          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <Phone className="size-4 text-primary" /> Driver
            </h2>
            <div className="space-y-2">
              <input
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="Driver name"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <input
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="Driver phone"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </section>

          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <ShieldCheck className="size-4 text-primary" /> Delivery verification
            </h2>
            {order.status === "out_for_delivery" || order.status === "delivered" ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-muted/50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    OTP shared with customer
                  </p>
                  <p className="mt-1 font-mono text-2xl tracking-[0.4em] text-foreground">
                    {order.delivery_otp ?? "——————"}
                  </p>
                </div>
                {order.otp_verified_at ? (
                  <div className="flex items-center gap-2 rounded-xl bg-primary/10 p-3 text-sm text-primary">
                    <CheckCircle2 className="size-4" />
                    <div className="flex flex-col">
                      <span className="font-bold">Verified</span>
                      <span className="text-[10px] opacity-80">
                        {new Date(order.otp_verified_at).toLocaleDateString()} {new Date(order.otp_verified_at).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ) : (

                  <>
                    {order.otp_expires_at && (
                      <p className="text-[11px] text-muted-foreground">
                        {new Date(order.otp_expires_at) < new Date() ? (
                          <span className="text-destructive font-semibold">OTP expired</span>
                        ) : (
                          <>Expires at {new Date(order.otp_expires_at).toLocaleTimeString()}</>
                        )}
                        {" · "}Attempts: {order.otp_attempts ?? 0}/5
                        {order.otp_locked_until &&
                          new Date(order.otp_locked_until) > new Date() && (
                            <span className="ml-1 text-destructive font-semibold">
                              · Locked until {new Date(order.otp_locked_until).toLocaleTimeString()}
                            </span>
                          )}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <input
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Enter customer OTP"
                        className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm tracking-widest"
                      />
                      <button
                        onClick={() => verifyOtp.mutate()}
                        disabled={verifyOtp.isPending || otpInput.length !== 6}
                        className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                      >
                        {verifyOtp.isPending ? "Verifying…" : "Verify"}
                      </button>
                    </div>
                  </>
                )}

                {(attemptsQ.data?.length ?? 0) > 0 && (
                  <details className="rounded-xl border border-border/60 bg-background p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-foreground">
                      Verification attempts ({attemptsQ.data!.length})
                    </summary>
                    <ul className="mt-2 space-y-1.5">
                      {attemptsQ.data!.map((a) => (
                        <li
                          key={a.id}
                          className="flex items-center justify-between gap-2 border-t border-border/40 pt-1.5 first:border-0 first:pt-0"
                        >
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${a.success ? "text-primary" : "text-destructive"}`}
                          >
                            {a.success ? "✓" : "✗"} {a.reason}
                          </span>
                          <span className="text-muted-foreground">
                            #{a.attempt_number} · {a.actor_email ?? "—"} ·{" "}
                            {new Date(a.created_at).toLocaleTimeString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                <div className="space-y-2">
                  <label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Proof of delivery photo
                  </label>
                  {order.proof_photo_url ? (
                    <a
                      href={order.proof_photo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="block overflow-hidden rounded-xl border border-border"
                    >
                      <img
                        src={order.proof_photo_url}
                        alt="Proof of delivery"
                        className="h-40 w-full object-cover"
                      />
                    </a>
                  ) : (
                    <p className="text-xs text-muted-foreground">No proof uploaded yet.</p>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-dashed border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted/40">
                    <Camera className="size-3.5" />
                    {uploadingProof
                      ? "Uploading…"
                      : order.proof_photo_url
                        ? "Replace photo"
                        : "Capture / upload"}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadProof(f);
                      }}
                    />
                  </label>
                </div>

                {order.status !== "delivered" && order.otp_verified_at && (
                  <button
                    onClick={() => markDelivered.mutate()}
                    disabled={markDelivered.isPending}
                    className="w-full rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                  >
                    {markDelivered.isPending ? "Saving…" : "Mark delivered"}
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                OTP is generated automatically when the order moves to{" "}
                <span className="font-semibold text-foreground">Out for delivery</span>.
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-border/60 bg-card p-6">
            <h2 className="mb-3 font-semibold">Internal notes</h2>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="Only visible to admins…"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <button
              onClick={() => saveMeta.mutate()}
              disabled={saveMeta.isPending}
              className="mt-3 w-full rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
            >
              {saveMeta.isPending ? "Saving…" : "Save driver & notes"}
            </button>
          </section>
        </aside>
      </div>

      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="rounded-3xl border-border/40 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl font-medium">Cancel Order</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              This will mark the order as cancelled and notify the customer.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Cancellation Reason</label>
              <textarea
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="e.g. Out of stock, customer requested..."
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:ring-4 focus:ring-primary/5 min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <button
              onClick={() => setCancelModalOpen(false)}
              className="rounded-full border border-border px-6 py-2 text-xs font-semibold hover:bg-muted/50"
            >
              Close
            </button>
            <button
              onClick={() => handleCancelOrder.mutate()}
              disabled={handleCancelOrder.isPending}
              className="rounded-full bg-destructive px-6 py-2 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-60"
            >
              {handleCancelOrder.isPending ? "Cancelling..." : "Confirm Cancellation"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={refundModalOpen} onOpenChange={setRefundModalOpen}>
        <DialogContent className="rounded-3xl border-border/40 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl font-medium">Issue Refund</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Process a full or partial refund for this order.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Refund Amount (₹)</label>
              <input
                type="number"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm focus:ring-4 focus:ring-primary/5"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Refund Reason</label>
              <textarea
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="e.g. Damaged items, delayed delivery..."
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:ring-4 focus:ring-primary/5 min-h-[80px]"
              />
            </div>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <button
              onClick={() => setRefundModalOpen(false)}
              className="rounded-full border border-border px-6 py-2 text-xs font-semibold hover:bg-muted/50"
            >
              Close
            </button>
            <button
              onClick={() => handleRefundOrder.mutate()}
              disabled={handleRefundOrder.isPending}
              className="rounded-full bg-amber-600 px-6 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {handleRefundOrder.isPending ? "Processing..." : "Issue Refund"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Row({ label, value, bold, className }: { label: string; value: React.ReactNode; bold?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between",
        bold ? "border-t border-border pt-2 font-semibold text-base" : "text-muted-foreground",
        className
      )}
    >
      <dt>{label}</dt>
      <dd className="tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

