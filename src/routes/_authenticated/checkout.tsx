import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  Zap,
  CalendarClock,
  Home,
  Briefcase,
  PlusCircle,
  AlertTriangle,
  CreditCard,
  ShieldCheck,
  Truck,
  Sparkles,
  Package,
  Loader2,
  Download,
  ReceiptText,
  Tag,
} from "lucide-react";
import { playSfx } from "@/lib/sfx";
import { vibrate } from "@/lib/haptics";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { AddressAutocomplete, type AddressPick } from "@/components/veggie/AddressAutocomplete";
import { AddressMapPicker } from "@/components/veggie/AddressMapPicker";
import { isPincodeCovered, findArea } from "@/lib/delivery-areas";
import { useCart, useOrders, newOrderId, type Order, type DeliveryMode } from "@/lib/store";
import { usePaymentPoll } from "@/hooks/use-payment-poll";
import { useHydrated } from "@/hooks/use-hydrated";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useCartPricing } from "@/lib/use-pricing";
import { computeOrderTotals } from "@/lib/checkout.functions";
import type { ServerTotals } from "@/lib/checkout.functions";
import { confirmOrderPayment, createRazorpayOrder } from "@/lib/order-confirm.functions";
import { openRazorpayCheckout } from "@/lib/razorpay-client";
import { getActiveGateway } from "@/lib/payment-gateway.functions";
import { classifyPaymentError, type PaymentErrorInfo } from "@/lib/payment-error";
import { logPricingMismatch } from "@/lib/pricing-telemetry.functions";
import {
  getProduct,
  priceFor,
  formatWeight,
  formatINR,
} from "@/lib/veggie-data";
import { SLOTS, nextDays, isSlotAvailable, seatsAvailable, slotCutoff } from "@/lib/scheduling";
import { CheckoutStatusAnimation } from "@/components/receipt-printer/CheckoutStatusAnimation";
import { Button } from "@/components/ui/button";
import { deliveryZonesQuery } from "@/lib/delivery-zones";
import { findCoveringZone } from "@/lib/coverage";

export const Route = createFileRoute("/_authenticated/checkout")({
  component: CheckoutPage,
  head: () => ({
    meta: [
      { title: "Checkout · VeggieDoor" },
      {
        name: "description",
        content:
          "Complete your VeggieDoor order with instant or scheduled delivery, and secure Razorpay payment.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type Step = 0 | 1 | 2 | 3 | 4;
const STEP_LABELS = ["Address", "Delivery", "Payment", "Review", "Confirmation"];

type Address = {
  name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
};

type SavedAddress = {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  pincode: string;
  is_default: boolean;
  latitude?: number | null;
  longitude?: number | null;
};

function toCheckoutAddress(a: SavedAddress): Address {
  return toCheckoutAddressImpl(a);
}

type SavedPaymentMethod = {
  id: string;
  kind: string;
  brand: string | null;
  last4: string | null;
  upi_vpa: string | null;
  wallet_provider: string | null;
  holder_name: string | null;
  is_default: boolean;
};

/** Human label for a saved instrument, used in the picker, review step and the order record. */
function describeMethod(m: SavedPaymentMethod): string {
  if (m.kind === "upi") return `UPI · ${m.upi_vpa ?? "saved VPA"}`;
  if (m.kind === "wallet") return `Wallet · ${m.wallet_provider ?? "saved wallet"}`;
  const brand = m.brand ?? "Card";
  return `${brand}${m.last4 ? ` ···· ${m.last4}` : ""}`;
}

function toCheckoutAddressImpl(a: SavedAddress): Address {
  return {
    name: a.recipient_name,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2 || a.landmark || "",
    city: a.city,
    pincode: a.pincode,
    latitude: a.latitude ?? undefined,
    longitude: a.longitude ?? undefined,
  };
}

// ---- Place-order progress -------------------------------------------------
type FlowStage = "idle" | "verifying" | "saving" | "gateway" | "confirming" | "done" | "failed";
type FlowState = { stage: FlowStage; error: string | null; orderId: string | null };

const FLOW_STEPS: Array<{ key: Exclude<FlowStage, "idle" | "done" | "failed">; label: string }> = [
  { key: "verifying", label: "Verifying your basket & prices" },
  { key: "saving", label: "Saving your order" },
  { key: "gateway", label: "Opening Razorpay checkout" },
  { key: "confirming", label: "Confirming payment" },
];

function FlowProgress({
  flow,
  method,
  live,
  errorInfo,
}: {
  flow: FlowState;
  method: "razorpay" | "cod";
  live?: {
    paymentStatus: string | null;
    checkedAt: number | null;
    polling: boolean;
    refresh: () => void;
  };
  errorInfo?: PaymentErrorInfo | null;
}) {
  if (flow.stage === "idle") return null;
  const steps = method === "cod" ? FLOW_STEPS.filter((s) => s.key !== "gateway") : FLOW_STEPS;
  const activeIndex = steps.findIndex((s) => s.key === flow.stage);
  return (
    <div aria-live="polite" className="sr-only">
      {/* 
          The user explicitly asked to remove the visual "Order status" card (FlowProgress) 
          as it felt "weird" and "not clean". We keep it as a screen-reader-only utility 
          to announce progress while keeping the UI clean as requested.
      */}
      <ol>
        {steps.map((s, i) => {
          const done = flow.stage === "done" || (activeIndex >= 0 && i < activeIndex);
          const active = s.key === flow.stage;
          return (
            <li key={s.key}>
              {s.label}: {done ? "done" : active ? "in progress" : "pending"}
            </li>
          );
        })}
      </ol>
      {flow.error && <p>Error: {flow.error}</p>}
    </div>
  );
}

function CheckoutPage() {
  const items = useCart((s) => s.items);
  const clearCart = useCart((s) => s.clear);
  const place = useOrders((s) => s.place);
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState<Step>(0);
  const [address, setAddress] = useState<Address>({
    name: "",
    phone: "",
    line1: "",
    line2: "",
    city: "Jammu",
    pincode: "",
  });
  const [selectedAddressId, setSelectedAddressId] = useState<string | "new" | null>(null);
  const [mode, setMode] = useState<DeliveryMode>("instant");
  const [dateISO, setDateISO] = useState<string>(nextDays(1)[0].iso);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [payment, setPayment] = useState<"razorpay" | "cod">("razorpay");
  const [couponInput, setCouponInput] = useState("");
  const [savedMethodId, setSavedMethodId] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  // On-screen progress for the place-order flow so it is always visible
  // whether the order was saved and whether Razorpay was actually opened.
  const [flow, setFlow] = useState<FlowState>({ stage: "idle", error: null, orderId: null });
  // Precise, classified failure reason (invalid amount / missing key / order
  // mismatch / …) so the customer sees why Razorpay declined.
  const [errorInfo, setErrorInfo] = useState<PaymentErrorInfo | null>(null);
  // Idempotency: one in-flight submit at a time, and a retry after a failure
  // reuses the order row already saved for the same basket instead of
  // creating another one.
  const submitLock = useRef(false);
  const draftOrder = useRef<{ id: string; signature: string } | null>(null);
  const failFlow = (error: unknown) => {
    const info = classifyPaymentError(error);
    setErrorInfo(info);
    setFlow((f) => ({ ...f, stage: "failed", error: info.detail }));
    setPlacing(false);
    submitLock.current = false;
  };
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [dbPlacedOrder, setDbPlacedOrder] = useState<{ order: any; items: any[] } | null>(null);
  // When the server-authoritative recompute disagrees with the on-screen
  // basket (price change or coupon rejected), we surface it inline so the
  // customer can see the corrected breakdown BEFORE the order is placed.
  const [adjustment, setAdjustment] = useState<{
    kind: "price_changed" | "coupon_rejected";
    previousTotal: number;
    previousCoupon: string | null;
    server: ServerTotals;
  } | null>(null);
  const [ackedAdjustmentTotal, setAckedAdjustmentTotal] = useState<number | null>(null);
  const { data: deliveryZones = [] } = useQuery(deliveryZonesQuery);
  const addressCoverage = useMemo(
    () => findCoveringZone(deliveryZones, address.latitude, address.longitude, address.pincode),
    [deliveryZones, address.latitude, address.longitude, address.pincode],
  );

  // Live payment polling: once an order row exists we keep asking the server
  // (and Razorpay) for the settled state so success/failure shows up without
  // a page refresh — even if the popup was closed or the webhook was late.
  const livePollEnabled =
    !!flow.orderId &&
    (flow.stage === "gateway" || flow.stage === "confirming" || flow.stage === "failed");
  const live = usePaymentPoll(flow.orderId, livePollEnabled);
  const livePaid = live.paymentStatus === "paid";
  useEffect(() => {
    if (!livePaid || !flow.orderId || flow.stage === "done") return;
    clearCart();
    clearCoupon();
    submitLock.current = false;
    draftOrder.current = null;
    setPlacing(false);
    setErrorInfo(null);
    setFlow((f) => ({ ...f, stage: "done", error: null }));
    // Fetch order details for the animation before navigating or showing success
    void (async () => {
      if (!flow.orderId) return;
      const { data: o } = await supabase.from("orders").select("*").eq("id", flow.orderId).maybeSingle();
      const { data: it } = await supabase.from("order_items").select("*").eq("order_id", flow.orderId);
      if (o) {
        setDbPlacedOrder({ order: o, items: it ?? [] });
      }
    })();
    // void navigate({ to: "/order-status/$id", params: { id: flow.orderId } });
  }, [livePaid, flow.orderId, flow.stage]);

  const SAVED_ADDR_CACHE_KEY = "veggiedoor:addresses-cache";

  function readCachedSaved(): SavedAddress[] {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(SAVED_ADDR_CACHE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? (parsed as Array<Record<string, unknown>>).map((a) => ({
            id: String(a.id ?? ""),
            label: String(a.label ?? "Home"),
            recipient_name: String(a.recipient_name ?? ""),
            phone: String(a.phone ?? ""),
            line1: String(a.line1 ?? ""),
            line2: (a.line2 as string | null) ?? null,
            landmark: (a.landmark as string | null) ?? null,
            city: String(a.city ?? ""),
            pincode: String(a.pincode ?? ""),
            is_default: Boolean(a.is_default),
          }))
        : [];
    } catch {
      return [];
    }
  }

  const { data: savedAddresses = [] } = useQuery({
    queryKey: ["checkout-addresses", user?.id],
    enabled: !!user,
    // Offline-safe: seed with any addresses cached by the address book so
    // returning users can complete checkout on a spotty connection.
    placeholderData: () => readCachedSaved(),
    queryFn: async (): Promise<SavedAddress[]> => {
      const { data, error } = await supabase
        .from("addresses")
        .select(
          "id,label,recipient_name,phone,line1,line2,landmark,city,pincode,is_default,latitude,longitude",
        )
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SavedAddress[];
    },
  });

  // Auto-apply the default (or first) saved address once loaded.
  const { data: savedMethods = [] } = useQuery({
    queryKey: ["checkout-payment-methods", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<SavedPaymentMethod[]> => {
      const { data, error } = await supabase
        .from("payment_methods")
        .select("id,kind,brand,last4,upi_vpa,wallet_provider,holder_name,is_default")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SavedPaymentMethod[];
    },
  });

  // Preselect the customer's default saved instrument (COD stays opt-in).
  useEffect(() => {
    if (savedMethodId !== null || payment === "cod") return;
    if (savedMethods.length === 0) return;
    const pick = savedMethods.find((m) => m.is_default) ?? savedMethods[0];
    setSavedMethodId(pick.id);
  }, [savedMethods, savedMethodId, payment]);

  const selectedMethod = savedMethods.find((m) => m.id === savedMethodId) ?? null;
  const paymentLabel =
    payment === "cod"
      ? "Cash on delivery"
      : selectedMethod
        ? describeMethod(selectedMethod)
        : "Razorpay (UPI / Cards / Netbanking)";

  useEffect(() => {
    if (selectedAddressId !== null) return;
    if (savedAddresses.length === 0) return;
    const pick = savedAddresses.find((a) => a.is_default) ?? savedAddresses[0];
    setSelectedAddressId(pick.id);
    setAddress(toCheckoutAddress(pick));
  }, [savedAddresses, selectedAddressId]);

  function handlePickAddress(id: string) {
    if (id === "new") {
      setSelectedAddressId("new");
      setAddress({ name: "", phone: "", line1: "", line2: "", city: "Jammu", pincode: "" });
      return;
    }
    const found = savedAddresses.find((a) => a.id === id);
    if (!found) return;
    setSelectedAddressId(id);
    setAddress(toCheckoutAddress(found));
  }

  const subtotal = useMemo(
    () =>
      items.reduce((s, i) => {
        const p = getProduct(i.slug);
        return p ? s + priceFor(p, i.weightGrams) * i.qty : s;
      }, 0),
    [items],
  );
  const {
    settings: pricingSettings,
    totals,
    discount: appliedDiscount,
    couponCode,
    couponError,
    couponPending,
    applyCoupon,
    removeCoupon: clearCoupon,
  } = useCartPricing(subtotal, { express: mode === "instant" });
  const { delivery, platformFee, taxes, discount, total } = totals;

  const days = useMemo(() => nextDays(5), []);
  const selectedSlot = SLOTS.find((s) => s.id === slotId) ?? null;

  if (hydrated && dbPlacedOrder) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center p-6 pt-24 pb-12">
          <div className="w-full max-w-lg">
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-bold uppercase tracking-wider mb-4">
                <ReceiptText className="size-3.5" /> Order Confirmed
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl">Order Placed!</h1>
              <p className="mt-3 text-muted-foreground">
                Your order #{dbPlacedOrder.order.order_number} has been received.
              </p>
            </div>
            
            <CheckoutStatusAnimation 
              order={dbPlacedOrder.order} 
              items={dbPlacedOrder.items} 
            />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Use a more compact padding for mobile
  const mainPadding = "pt-24 pb-16 md:py-24 px-4 sm:px-6";

  if (hydrated && items.length === 0 && !placedOrder) {

    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-2xl px-4 py-24 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Checkout</p>
          <h1 className="mt-2 font-serif text-4xl">Your basket is empty</h1>
          <p className="mt-3 text-muted-foreground">Add some fresh picks before you check out.</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
          >
            Start shopping <ArrowRight className="size-4" />
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const canNext = (): boolean => {
    if (step === 0) {
      return !!(
        address.name.trim() &&
        /^\d{10}$/.test(address.phone) &&
        address.line1.trim() &&
        address.city.trim() &&
        /^\d{6}$/.test(address.pincode) &&
        addressCoverage.covered
      );
    }
    if (step === 1) {
      if (mode === "instant") return true;
      return !!(dateISO && selectedSlot && isSlotAvailable(dateISO, selectedSlot));
    }
    if (step === 2) return !!payment;
    return true;
  };

  const advanceCheckout = () => {
    if (step < 3 && canNext()) setStep((current) => Math.min(3, current + 1) as Step);
  };

  const applyCheckoutCoupon = async () => {
    const ok = await applyCoupon(couponInput);
    if (ok) setCouponInput("");
  };

  async function submitOrder() {
    if (submitLock.current) return;
    submitLock.current = true;
    setPlacing(true);
    setErrorInfo(null);
    setFlow({ stage: "verifying", error: null, orderId: draftOrder.current?.id ?? null });

    // Razorpay checkout and order settlement are authenticated server calls.
    // If the session expired (or the preview is signed out) the popup would
    // open and then fail on verification — prompt for sign-in first instead.
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        failFlow("Please sign in to complete your payment.");
        navigate({ to: "/auth", search: { redirect: "/checkout" } as never });
        return;
      }
    } catch {
      failFlow("Could not verify your sign-in — please sign in again.");
      navigate({ to: "/auth", search: { redirect: "/checkout" } as never });
      return;
    }

    // Server-authoritative recompute — prices come from the products
    // table and coupon/fee/tax rules run through the shared pricing
    // module. If this disagrees with the on-screen basket we surface
    // the difference and let the user re-confirm before persisting.
    let authoritative: Awaited<ReturnType<typeof computeOrderTotals>>;
    try {
      authoritative = await computeOrderTotals({
        data: {
          items: items.map((i) => ({ slug: i.slug, weightGrams: i.weightGrams, qty: i.qty })),
          couponCode,
          express: mode === "instant",
          deliveryAddress: {
            pincode: address.pincode,
            latitude: address.latitude,
            longitude: address.longitude,
          },
        },
      });
    } catch (e) {
      failFlow(e instanceof Error ? e.message : "Could not verify your order — please retry.");
      return;
    }
    const preAckedTotal = ackedAdjustmentTotal;
    if (authoritative.couponRejected) {
      setAdjustment({
        kind: "coupon_rejected",
        previousTotal: total,
        previousCoupon: couponCode,
        server: authoritative,
      });
      setAckedAdjustmentTotal(null);
      clearCoupon();
      failFlow("Your coupon is no longer valid — review the updated total.");
      void logPricingMismatch({
        data: {
          kind: "coupon_rejected",
          previousTotal: total,
          serverTotal: authoritative.total,
          couponCode,
          items: authoritative.itemBreakdown.map((i) => ({
            slug: i.slug,
            qty: i.qty,
            weightGrams: i.weightGrams,
            pricingMode: i.pricingMode,
          })),
          userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
        },
      }).catch(() => {});
      return;
    }
    if (authoritative.total !== total && authoritative.total !== preAckedTotal) {
      setAdjustment({
        kind: "price_changed",
        previousTotal: total,
        previousCoupon: couponCode,
        server: authoritative,
      });
      setAckedAdjustmentTotal(null);
      failFlow("Prices changed — review the updated total before paying.");
      void logPricingMismatch({
        data: {
          kind: "price_changed",
          previousTotal: total,
          serverTotal: authoritative.total,
          couponCode,
          items: authoritative.itemBreakdown.map((i) => ({
            slug: i.slug,
            qty: i.qty,
            weightGrams: i.weightGrams,
            pricingMode: i.pricingMode,
          })),
          userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
        },
      }).catch(() => {});
      return;
    }
    // We're proceeding — clear any stale adjustment banner.
    setAdjustment(null);

    let paymentReference: string | null = null;

    // Persist to Lovable Cloud so the order shows up in the admin CMS and
    // customer inbox. Falls back to a client-only order if the DB write fails.
    let dbOrderId: string | null = null;
    let confirmedStatus: "confirmed" | "pending" = "confirmed";
    try {
      if (!user) throw new Error("Not signed in");
      setFlow((f) => ({ ...f, stage: "saving", error: null }));
      // Idempotency: a retry for the identical basket + total reuses the order
      // row we already saved, so a failed attempt never leaves duplicates.
      const signature = JSON.stringify({
        total: authoritative.total,
        payment,
        items: items.map((i) => [i.slug, i.weightGrams, i.qty]),
      });
      const reusable =
        draftOrder.current && draftOrder.current.signature === signature
          ? draftOrder.current.id
          : null;
      const slugs = Array.from(new Set(items.map((i) => i.slug)));
      const { data: prodRows, error: prodErr } = await supabase
        .from("products")
        .select("id, slug, name, image_url")
        .in("slug", slugs);
      if (prodErr) throw prodErr;
      const bySlug = new Map((prodRows ?? []).map((p) => [p.slug, p]));

      let orderRow: { id: string };
      if (reusable) {
        orderRow = { id: reusable };
      } else {
        const { data: inserted, error: orderErr } = await supabase
          .from("orders")
          .insert({
            user_id: user.id,
            address_snapshot: address as never,
            delivery_type: mode,
            scheduled_at:
              mode === "scheduled" && selectedSlot
                ? new Date(slotCutoff(dateISO, selectedSlot)).toISOString()
                : null,
            payment_method:
              payment === "cod"
                ? "cod"
                : selectedMethod
                  ? `razorpay · ${describeMethod(selectedMethod)}`
                  : "razorpay",
            // The DB trigger forces pending/pending for customer inserts; the
            // server-side confirmation below promotes the row once verified.
            payment_status: "pending",
            status: "pending",
            notes: selectedSlot?.label ?? null,
            discount: authoritative.discount,
            platform_fee: authoritative.platformFee,
            taxes: authoritative.taxes,
            coupon_code: authoritative.couponCode ?? null,
            transaction_id: null,
            estimated_delivery_at:
              mode === "instant"
                ? new Date(Date.now() + 35 * 60 * 1000).toISOString()
                : mode === "scheduled" && selectedSlot
                  ? new Date(slotCutoff(dateISO, selectedSlot)).toISOString()
                  : null,
          })
          .select("id")
          .single();
        if (orderErr) throw orderErr;
        orderRow = inserted as { id: string };
      }
      dbOrderId = orderRow.id;
      draftOrder.current = { id: orderRow.id, signature };
      setFlow((f) => ({ ...f, orderId: orderRow.id }));

      if (!reusable) {
        const rows = items
          .map((i) => {
            const p = bySlug.get(i.slug);
            const local = getProduct(i.slug);
            if (!p) return null;
            return {
              order_id: orderRow.id,
              product_id: p.id,
              product_slug: p.slug,
              product_name: p.name,
              image_url: p.image_url ?? local?.image ?? null,
              weight_grams: i.weightGrams,
              quantity: i.qty,
              unit_price: 0, // recomputed by DB trigger from products
              line_total: 0,
            };
          })
          .filter(Boolean) as Array<Record<string, unknown>>;
        if (rows.length === 0) throw new Error("None of the items are available in the catalog");
        const { error: itemsErr } = await supabase.from("order_items").insert(rows as never);
        if (itemsErr) throw itemsErr;
      }

      let razorpayVerification: {
        razorpayOrderId?: string;
        razorpayPaymentId?: string;
        razorpaySignature?: string;
      } = {};
      if (payment === "razorpay") {
        setFlow((f) => ({ ...f, stage: "gateway", error: null }));
        const razorpayOrder = await createRazorpayOrder({ data: { orderId: orderRow.id } });
        const result = await openRazorpayCheckout({
          key: razorpayOrder.keyId,
          amount: razorpayOrder.amount,
          currency: razorpayOrder.currency,
          order_id: razorpayOrder.orderId,
          name: "VeggieDoor",
          description: "Fresh produce order",
          prefill: { name: address.name, contact: address.phone },
        });
        paymentReference = result.razorpay_payment_id;
        razorpayVerification = {
          razorpayOrderId: result.razorpay_order_id,
          razorpayPaymentId: result.razorpay_payment_id,
          razorpaySignature: result.razorpay_signature,
        };
      }

      setFlow((f) => ({ ...f, stage: "confirming", error: null }));
      const settled = await confirmOrderPayment({
        data: { orderId: orderRow.id, method: payment, ...razorpayVerification },
      });
      if (
        payment === "razorpay" &&
        (settled.status !== "confirmed" ||
          settled.payment_status !== "paid" ||
          settled.transaction_id !== paymentReference)
      ) {
        throw new Error("Payment was received but has not been confirmed on the order yet");
      }
      confirmedStatus = settled.status === "confirmed" ? "confirmed" : "pending";
    } catch (e) {
      // Supabase returns plain objects (not Error instances) — surface their
      // message so failures are diagnosable instead of a generic retry toast.
      const detail =
        e instanceof Error
          ? e.message
          : typeof e === "object" && e && typeof (e as { message?: unknown }).message === "string"
            ? (e as { message: string }).message
            : "";
      const info = classifyPaymentError(detail || e);
      setErrorInfo({
        ...info,
        detail: dbOrderId
          ? `${info.detail} Your order is saved (reference ${dbOrderId.slice(0, 8)}) — retrying reuses it.`
          : info.detail,
      });
      setFlow((f) => ({ ...f, stage: "failed", error: info.detail }));
      setPlacing(false);
      submitLock.current = false;
      return;
    }

    const order: Order = {
      id: dbOrderId ?? newOrderId(),
      createdAt: Date.now(),
      items,
      address,
      delivery:
        mode === "instant"
          ? { mode, etaMinutes: 32, cutoffAt: Date.now() + 5 * 60 * 1000 }
          : {
              mode,
              date: dateISO,
              slot: selectedSlot?.label,
              cutoffAt: selectedSlot ? slotCutoff(dateISO, selectedSlot) : undefined,
            },
      payment: {
        method: payment,
        reference: paymentReference ?? undefined,
      },
      totals: {
        subtotal: authoritative.subtotal,
        delivery: authoritative.delivery,
        platformFee: authoritative.platformFee,
        taxes: authoritative.taxes,
        discount: authoritative.discount,
        couponCode: authoritative.couponCode,
        total: authoritative.total,
      },
      status: confirmedStatus,
    };
    place(order);
    clearCart();
    clearCoupon();
    setPlacedOrder(order);
    
    // Fetch DB order for success animation
    if (dbOrderId) {
      void (async () => {
        const { data: o } = await supabase.from("orders").select("*").eq("id", dbOrderId).maybeSingle();
        const { data: it } = await supabase.from("order_items").select("*").eq("order_id", dbOrderId);
        if (o) setDbPlacedOrder({ order: o, items: it ?? [] });
      })();
    }

    setErrorInfo(null);
    setFlow({ stage: "done", error: null, orderId: dbOrderId });
    draftOrder.current = null;
    setPlacing(false);
    submitLock.current = false;
    setStep(4);
    playSfx("checkout");
    vibrate("celebrate", "order");
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-24 pb-44 md:py-12">
        <Link
          to="/cart"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back to basket
        </Link>
        <header className="mt-4 mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              Secure checkout
            </p>
            <h1 className="mt-1 font-serif text-4xl md:text-5xl font-normal text-foreground tracking-[-0.02em]">
              Almost there.
            </h1>
          </div>
          <Stepper step={step} />
        </header>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <section className="min-w-0">
            {step > 0 && step < 4 && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3">
                <div className="flex items-start gap-2 min-w-0">
                  <MapPin
                    className={`mt-0.5 size-4 shrink-0 ${addressCoverage.covered ? "text-primary" : "text-destructive"}`}
                  />
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold text-foreground truncate">
                      {address.name || "Delivery address"} · {address.line1}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {address.city} {address.pincode}
                      {" · "}
                      {addressCoverage.covered
                        ? `Covered · ${addressCoverage.zone?.eta_window ?? "same-day"}`
                        : "Outside delivery zone"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Change address
                </button>
              </div>
            )}
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="rounded-[2rem] border border-border/70 bg-card p-6 md:p-8"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                {step === 0 && (
                  <AddressStep
                    address={address}
                    setAddress={(a) => {
                      setAddress(a);
                      if (selectedAddressId && selectedAddressId !== "new")
                        setSelectedAddressId("new");
                    }}
                    savedAddresses={savedAddresses}
                    selectedId={selectedAddressId}
                    onPickSaved={handlePickAddress}
                    deliveryZones={deliveryZones}
                  />
                )}
                {step === 1 && (
                  <DeliveryStep
                    mode={mode}
                    setMode={setMode}
                    days={days}
                    dateISO={dateISO}
                    setDateISO={setDateISO}
                    slotId={slotId}
                    setSlotId={setSlotId}
                  />
                )}
                {step === 2 && (
                  <PaymentStep
                    payment={payment}
                    setPayment={(p) => {
                      setPayment(p);
                      if (p === "cod") setSavedMethodId("");
                    }}
                    savedMethods={savedMethods}
                    savedMethodId={savedMethodId}
                    onPickSaved={(id) => {
                      setPayment("razorpay");
                      setSavedMethodId(id);
                    }}
                  />
                )}
                {step === 3 && (
                  <>
                    <ReviewStep
                      address={address}
                      mode={mode}
                      dateISO={dateISO}
                      slotLabel={selectedSlot?.label ?? null}
                      paymentLabel={paymentLabel}
                      items={items}
                    />
                    {/* Removed the "Final price is verified" card as it was deemed "weird" and cluttered the review step. */}
                    {adjustment && (
                      <ServerAdjustmentNotice
                        adjustment={adjustment}
                        onAccept={() => {
                          setAckedAdjustmentTotal(adjustment.server.total);
                          setAdjustment(null);
                          void submitOrder();
                        }}
                        onDismiss={() => setAdjustment(null)}
                      />
                    )}
                  </>
                )}
                {step === 4 && placedOrder && (
                  <Confirmation
                    order={placedOrder}
                    onTrack={() => navigate({ to: "/track/$id", params: { id: placedOrder.id } })}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {step < 4 && (
              <>
                {/* 
                  The user explicitly asked to remove the visual "Order status" block 
                  from the checkout flow to keep it clean. It is now screen-reader 
                  only inside FlowProgress to maintain accessibility without the 
                  visual clutter.
                */}
                {step === 3 && (
                  <FlowProgress
                    flow={flow}
                    method={payment}
                    live={livePollEnabled ? live : undefined}
                    errorInfo={errorInfo}
                  />
                )}
                <div className="mt-6 flex items-center justify-between gap-3">
                  <button
                    onClick={() => setStep((s) => Math.max(0, s - 1) as Step)}
                    disabled={step === 0}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-semibold text-muted-foreground hover:text-foreground disabled:opacity-40"
                  >
                    <ArrowLeft className="size-4" /> Back
                  </button>
                  {step < 3 ? (
                    <button
                      onClick={advanceCheckout}
                      disabled={!canNext()}
                      className="hidden min-h-11 items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] disabled:opacity-40 lg:inline-flex"
                    >
                      Continue <ArrowRight className="size-4" />
                    </button>
                  ) : (
                    <button
                      onClick={submitOrder}
                      disabled={placing || !!adjustment}
                      className="hidden min-h-11 items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] disabled:opacity-60 lg:inline-flex"
                    >
                      {placing ? (
                        <>
                          <Loader2 className="size-4 animate-spin" /> Confirming
                        </>
                      ) : adjustment ? (
                        <>Review updated total</>
                      ) : flow.stage === "failed" ? (
                        <>
                          Retry payment · {formatINR(total)} <ArrowRight className="size-4" />
                        </>
                      ) : (
                        <>
                          Place order · {formatINR(total)} <ArrowRight className="size-4" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>

          <aside
            className="lg:sticky lg:top-24 h-fit rounded-[2rem] border border-border/70 bg-gradient-to-br from-primary/5 via-background to-accent-warm/5 p-6"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              Order summary
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {items.reduce((count, item) => count + item.qty, 0)} items in your order
            </p>
            <ul className="mt-4 max-h-72 overflow-auto divide-y divide-border/60">
              {items.map((i) => {
                const p = getProduct(i.slug);
                if (!p) return null;
                return (
                  <li key={`${i.slug}-${i.weightGrams}`} className="flex gap-3 py-3">
                    <img src={p.image} alt="" className="size-14 rounded-xl object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatWeight(i.weightGrams)} · Qty {i.qty}
                      </p>
                    </div>
                    <span className="text-sm font-serif text-foreground tabular-nums">
                      {formatINR(priceFor(p, i.weightGrams) * i.qty)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 border-t border-border/60 pt-4">
              {couponCode ? (
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Tag className="size-4 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{couponCode}</p>
                      {appliedDiscount?.label ? (<p className="truncate text-xs text-muted-foreground">{appliedDiscount.label}</p>) : null}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={clearCoupon} className="shrink-0 text-xs">Remove</Button>
                </div>
              ) : (
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <label className="min-w-0">
                    <span className="sr-only">Coupon code</span>
                    <input
                      value={couponInput}
                      onChange={(event) => setCouponInput(event.target.value)}
                      onKeyDown={(event) => { if (event.key === "Enter") void applyCheckoutCoupon(); }}
                      placeholder="Coupon code"
                      className="h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    />
                  </label>
                  <Button variant="secondary" disabled={couponPending} onClick={() => void applyCheckoutCoupon()} className="h-11 shrink-0">{couponPending ? "Checking…" : "Apply"}</Button>
                </div>
              )}
              {couponError ? (
                <p className="mt-2 text-xs font-medium text-destructive" role="alert">{couponError}</p>
              ) : null}
            </div>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Truck className="size-3.5" /> Delivery
                </span>
                <span>{delivery === 0 ? "Free" : formatINR(delivery)}</span>
              </div>
              {delivery > 0 && (
                <p className="text-xs text-primary">
                  Add {formatINR(Math.max(0, pricingSettings.freeDeliveryThreshold - subtotal))} more for free delivery
                </p>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Platform fee</span>
                <span>{formatINR(platformFee)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Taxes (est.)</span>
                <span>{formatINR(taxes)}</span>
              </div>
              {discount > 0 && totals.couponCode && (
                <div className="flex justify-between text-primary">
                  <span>
                    Coupon {totals.couponCode}
                    {appliedDiscount?.label ? ` · ${appliedDiscount.label}` : ""}
                  </span>
                  <span>− {formatINR(discount)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between rounded-lg bg-primary/10 px-3 py-2 font-medium text-primary">
                  <span>Total savings</span>
                  <span>{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border/60 pt-3 text-base font-semibold text-foreground">
                <span>Payable total</span>
                <span className="font-serif text-2xl text-primary">{formatINR(total)}</span>
              </div>
            </div>
            <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" /> Payments secured by Razorpay. 100%
              freshness guarantee.
            </p>
          </aside>
        </div>
      </main>
      {step < 4 && (
        <div className="fixed inset-x-3 bottom-[6.75rem] z-30 md:bottom-4 lg:hidden" role="region" aria-label="Checkout action">
          <div className="mx-auto grid max-w-xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border/70 bg-card/95 p-3 shadow-[var(--shadow-card)] backdrop-blur-xl">
            <div className="min-w-0 pl-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Payable total</p>
              <p className="truncate font-serif text-2xl text-primary tabular-nums">{formatINR(total)}</p>
            </div>
            {step < 3 ? (
              <Button size="lg" onClick={advanceCheckout} disabled={!canNext()} className="h-12 shrink-0 rounded-full px-5">
                Continue <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button size="lg" onClick={submitOrder} disabled={placing || !!adjustment} className="h-12 shrink-0 rounded-full px-5" aria-describedby={flow.error ? "checkout-action-error" : undefined}>
                {placing ? <><Loader2 className="size-4 animate-spin" /> Confirming</> : adjustment ? "Review total" : flow.stage === "failed" ? "Retry payment" : payment === "razorpay" ? "Pay now" : "Place order"}
              </Button>
            )}
          </div>
          {flow.error && <p id="checkout-action-error" className="mx-auto mt-2 max-w-xl rounded-xl bg-destructive px-3 py-2 text-xs text-destructive-foreground" role="alert">{flow.error}</p>}
        </div>
      )}
      <Footer />
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  return (
    <ol className="hidden md:flex items-center gap-2 text-xs">
      {STEP_LABELS.map((label, i) => {
        const done = i < step;
        const active = i === step;
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`grid size-7 place-items-center rounded-full text-[11px] font-semibold ring-1 transition-colors ${
                done
                  ? "bg-primary text-primary-foreground ring-primary"
                  : active
                    ? "bg-primary/10 text-primary ring-primary"
                    : "bg-card text-muted-foreground ring-border"
              }`}
            >
              {done ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span
              className={`${active ? "text-foreground font-semibold" : done ? "text-muted-foreground" : "text-muted-foreground/70"}`}
            >
              {label}
            </span>
            {i < STEP_LABELS.length - 1 && (
              <span className={`mx-1 h-px w-6 ${done ? "bg-primary" : "bg-border"}`} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function AddressStep({
  address,
  setAddress,
  savedAddresses,
  selectedId,
  onPickSaved,
  deliveryZones,
}: {
  address: Address;
  setAddress: (a: Address) => void;
  savedAddresses: SavedAddress[];
  selectedId: string | "new" | null;
  onPickSaved: (id: string) => void;
  deliveryZones: import("@/lib/delivery-zones").DeliveryZone[];
}) {
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const pincodeRef = useRef<HTMLInputElement | null>(null);
  const line1Ref = useRef<HTMLInputElement | null>(null);
  const cityRef = useRef<HTMLInputElement | null>(null);

  const phoneValid = /^\d{10}$/.test(address.phone);
  const pincodeValid = /^\d{6}$/.test(address.pincode);
  const nameValid = address.name.trim().length >= 2;
  const line1Valid = address.line1.trim().length >= 3;
  const cityValid = address.city.trim().length >= 2;
  const coverage = findCoveringZone(deliveryZones, address.latitude, address.longitude, address.pincode);

  const errors: string[] = [];
  if (address.name.length > 0 && !nameValid) errors.push("Full name is required.");
  if (address.phone.length > 0 && !phoneValid) errors.push("Phone must be 10 digits.");
  if (address.pincode.length > 0 && !pincodeValid) errors.push("PIN code must be 6 digits.");
  if (address.line1.length > 0 && !line1Valid) errors.push("Address line is required.");
  if (address.city.length > 0 && !cityValid) errors.push("City is required.");

  type FieldOpts = {
    half?: boolean;
    type?: string;
    maxLength?: number;
    inputMode?: "text" | "numeric" | "tel" | "email";
    autoComplete?: string;
    pattern?: string;
    error?: string;
    ref?: React.RefObject<HTMLInputElement | null>;
    onChange?: (v: string) => void;
  };
  const F = (k: keyof Address, label: string, placeholder: string, opts: FieldOpts = {}) => (
    <label className={`block ${opts.half ? "sm:col-span-1" : "sm:col-span-2"}`}>
      <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      <input
        ref={opts.ref}
        type={opts.type ?? "text"}
        value={address[k]}
        maxLength={opts.maxLength}
        inputMode={opts.inputMode}
        autoComplete={opts.autoComplete}
        pattern={opts.pattern}
        aria-invalid={opts.error ? true : undefined}
        aria-describedby={opts.error ? `${label}-err` : undefined}
        onChange={(e) =>
          opts.onChange
            ? opts.onChange(e.target.value)
            : setAddress({ ...address, [k]: e.target.value })
        }
        placeholder={placeholder}
        className={`mt-1.5 min-h-11 w-full rounded-2xl border bg-background px-4 py-3 text-base outline-none focus:ring-2 sm:text-sm ${
          opts.error
            ? "border-destructive focus:ring-destructive/30"
            : "border-border focus:ring-primary/30"
        }`}
      />
      {opts.error ? (
        <span id={`${label}-err`} className="mt-1 block text-xs font-medium text-destructive">
          {opts.error}
        </span>
      ) : null}
    </label>
  );
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
          <MapPin className="size-5" />
        </span>
        <h2 className="font-serif text-2xl font-normal text-foreground tracking-tight">
          Where should we deliver?
        </h2>
      </div>

      {/* Screen-reader validation summary. Announces changes as the user
          fills the form, without visual duplication. */}
      <div aria-live="polite" aria-atomic="true" className="sr-only" role="status">
        {errors.length > 0
          ? `Please fix ${errors.length} error${errors.length > 1 ? "s" : ""}: ${errors.join(" ")}`
          : ""}
      </div>

      {savedAddresses.length > 0 && (
        <div className="mt-6">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Deliver to a saved address
            </span>
            <div className="mt-1.5 relative">
              <select
                value={selectedId ?? ""}
                onChange={(e) => onPickSaved(e.target.value)}
                className="w-full appearance-none rounded-2xl border border-border bg-background px-4 py-3 pr-10 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              >
                {savedAddresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} · {a.recipient_name} — {a.line1}, {a.city} {a.pincode}
                    {a.is_default ? "  (Default)" : ""}
                  </option>
                ))}
                <option value="new">+ Use a new address</option>
              </select>
              <MapPin className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            </div>
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            {savedAddresses.slice(0, 4).map((a) => {
              const active = selectedId === a.id;
              const Icon = a.label.toLowerCase() === "work" ? Briefcase : Home;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onPickSaved(a.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/50"
                  }`}
                >
                  <Icon className="size-3.5" /> {a.label}
                  {a.is_default && (
                    <span
                      className={`ml-1 rounded-full px-1.5 text-[10px] ${active ? "bg-primary-foreground/20" : "bg-primary/10 text-primary"}`}
                    >
                      Default
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onPickSaved("new")}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors active:scale-95 ${
                selectedId === "new"
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-dashed border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <PlusCircle className="size-3.5" /> New address
            </button>

          </div>
        </div>
      )}

      <div className="mt-6">
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Find your address
        </label>
        <AddressAutocomplete
          placeholder="Search building, street, or landmark"
          onPick={(pick: AddressPick) => {
            setAddress({
              ...address,
              line1: pick.line1 ?? address.line1,
              city: pick.city ?? address.city,
              pincode: pick.pincode ?? address.pincode,
              latitude: pick.lat,
              longitude: pick.lng,
            });
          }}
        />
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Pick a suggestion for accurate delivery — or fill the fields below manually.
        </p>
      </div>

      <div className="mt-4">
        <AddressMapPicker
          lat={address.latitude ?? null}
          lng={address.longitude ?? null}
          onChange={(pick) => {
            setAddress({
              ...address,
              line1: pick.line1 ?? address.line1,
              city: pick.city ?? address.city,
              pincode: pick.pincode ?? address.pincode,
              latitude: pick.lat,
              longitude: pick.lng,
            });
          }}
        />
      </div>

      {pincodeValid && !coverage.covered && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <svg
            className="mt-0.5 size-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          <div>
            <p className="font-semibold">We don't deliver to {address.pincode} yet.</p>
            <p className="mt-0.5 text-xs opacity-80">
              Try a nearby Jammu pincode, or{" "}
              <Link to="/delivery-areas" className="underline underline-offset-2">
                browse our coverage
              </Link>
              .
            </p>
          </div>
        </div>
      )}
      {pincodeValid && coverage.covered && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/5 p-3 text-xs font-semibold text-primary">
          <Check className="size-4" />
          Delivering to {coverage.zone?.name ?? address.pincode} ·{" "}
          {coverage.zone?.eta_window ?? "same-day"}
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {F("name", "Full name", "Priya Sharma", {
          autoComplete: "name",
          error: address.name.length > 0 && !nameValid ? "Enter a valid name" : undefined,
        })}
        {F("phone", "Phone", "10-digit mobile", {
          half: true,
          type: "tel",
          maxLength: 10,
          inputMode: "tel",
          autoComplete: "tel-national",
          pattern: "\\d{10}",
          ref: phoneRef,
          onChange: (v) => {
            const digits = v.replace(/\D/g, "").slice(0, 10);
            setAddress({ ...address, phone: digits });
            if (digits.length === 10) pincodeRef.current?.focus();
          },
          error: address.phone.length > 0 && !phoneValid ? "10 digits, numbers only" : undefined,
        })}
        {F("pincode", "PIN code", "180004", {
          half: true,
          maxLength: 6,
          inputMode: "numeric",
          autoComplete: "postal-code",
          pattern: "\\d{6}",
          ref: pincodeRef,
          onChange: (v) => {
            const digits = v.replace(/\D/g, "").slice(0, 6);
            setAddress({ ...address, pincode: digits });
            if (digits.length === 6) line1Ref.current?.focus();
          },
          error: address.pincode.length > 0 && !pincodeValid ? "6 digits" : undefined,
        })}
        {F("line1", "Address line", "Flat, building, street", {
          autoComplete: "street-address",
          ref: line1Ref,
          error: address.line1.length > 0 && !line1Valid ? "Add flat / street" : undefined,
        })}
        {F("line2", "Landmark (optional)", "Near…", { autoComplete: "address-line2" })}
        {F("city", "City", "Jammu", {
          half: true,
          autoComplete: "address-level2",
          ref: cityRef,
          error: address.city.length > 0 && !cityValid ? "Enter city" : undefined,
        })}
      </div>
    </div>
  );
}

function DeliveryStep({
  mode,
  setMode,
  days,
  dateISO,
  setDateISO,
  slotId,
  setSlotId,
}: {
  mode: DeliveryMode;
  setMode: (m: DeliveryMode) => void;
  days: ReturnType<typeof nextDays>;
  dateISO: string;
  setDateISO: (s: string) => void;
  slotId: string | null;
  setSlotId: (s: string | null) => void;
}) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
          <CalendarClock className="size-5" />
        </span>
        <h2 className="font-serif text-2xl font-normal text-foreground tracking-tight">
          Pick your delivery
        </h2>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <ModeCard
          active={mode === "instant"}
          onClick={() => setMode("instant")}
          icon={<Zap className="size-5" />}
          title="Instant delivery"
          sub="Arriving in ~30 – 45 minutes"
          badge="Fastest"
        />
        <ModeCard
          active={mode === "scheduled"}
          onClick={() => setMode("scheduled")}
          icon={<CalendarClock className="size-5" />}
          title="Schedule for later"
          sub="Choose a day and 20-minute window"
        />
      </div>

      {mode === "scheduled" && (
        <div className="mt-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">
              Choose a date
            </p>
            <div className="flex -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar gap-2">
              {days.map((d) => (
                <button
                  key={d.iso}
                  onClick={() => {
                    setDateISO(d.iso);
                    setSlotId(null);
                  }}
                  className={`rounded-2xl border p-3 min-w-[80px] text-center transition-all active:scale-95 ${dateISO === d.iso ? "border-primary bg-primary text-primary-foreground shadow-[var(--shadow-soft)]" : "border-border bg-card text-foreground hover:border-primary/40"}`}
                >
                  <div
                    className={`text-[10px] font-semibold uppercase tracking-wider ${dateISO === d.iso ? "text-primary-foreground/80" : "text-muted-foreground"}`}
                  >
                    {d.weekday}
                  </div>
                  <div className="font-serif text-lg mt-0.5">{d.label}</div>
                </button>
              ))}
            </div>

          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">
              Available slots
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SLOTS.map((s) => {
                const seats = seatsAvailable(dateISO, s);
                const avail = isSlotAvailable(dateISO, s);
                const sel = slotId === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => avail && setSlotId(s.id)}
                    disabled={!avail}
                    className={`rounded-2xl border p-3 text-left transition-all ${
                      !avail
                        ? "border-border bg-muted/50 text-muted-foreground/60 line-through cursor-not-allowed"
                        : sel
                          ? "border-primary bg-primary text-primary-foreground shadow-[var(--shadow-soft)]"
                          : "border-border bg-card text-foreground hover:border-primary/40"
                    }`}
                  >
                    <div
                      className={`text-sm font-semibold ${sel ? "text-primary-foreground" : ""}`}
                    >
                      {s.label}
                    </div>
                    <div
                      className={`text-[11px] mt-1 ${sel ? "text-primary-foreground/80" : seats < 5 ? "text-amber-600" : "text-muted-foreground"}`}
                    >
                      {!avail
                        ? "Unavailable"
                        : seats < 5
                          ? `Only ${seats} left`
                          : `${seats} seats left`}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Edit or cancel until 30 minutes before your slot.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function ModeCard({
  active,
  onClick,
  icon,
  title,
  sub,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  sub: string;
  badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl border p-5 text-left transition-all active:scale-[0.98] ${active ? "border-primary bg-primary/5 shadow-[var(--shadow-soft)]" : "border-border bg-card hover:border-primary/40"}`}
    >

      <div className="flex items-center gap-3">
        <span
          className={`grid size-10 place-items-center rounded-xl ${active ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}
        >
          {icon}
        </span>
        <div className="flex-1">
          <p className="font-semibold text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{sub}</p>
        </div>
        {badge && (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
            {badge}
          </span>
        )}
      </div>
    </button>
  );
}

/** Shows which gateway + mode checkout will actually use before ordering. */
function ActiveGatewayIndicator() {
  const { data } = useQuery({
    queryKey: ["active-payment-gateway"],
    queryFn: () => getActiveGateway(),
    staleTime: 60_000,
  });
  if (!data) return null;
  const testMode = data.mode === "test";
  const problem = !data.ready || !data.supported;
  return (
    <div
      data-testid="active-gateway-indicator"
      data-gateway={data.id}
      data-mode={data.mode}
      data-ready={String(data.ready && data.supported)}
      className={`mt-4 flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-3 text-xs ${
        problem
          ? "border-destructive/40 bg-destructive/5 text-destructive"
          : "border-border bg-muted/40 text-muted-foreground"
      }`}
    >
      <ShieldCheck className="size-4" />
      <span>
        Payments processed by <span className="font-semibold text-foreground">{data.name}</span>
      </span>
      <span
        className={`rounded-full px-2 py-0.5 font-bold uppercase tracking-[0.14em] ${
          testMode ? "bg-amber-500/15 text-amber-600" : "bg-primary/10 text-primary"
        }`}
      >
        {testMode ? "Test mode" : "Live mode"}
      </span>
      {testMode && <span>No real money will be charged.</span>}
      {!data.supported && <span>This gateway is not wired into checkout yet.</span>}
      {data.supported && !data.ready && <span>Credentials are missing for this mode.</span>}
    </div>
  );
}

function PaymentStep({
  payment,
  setPayment,
  savedMethods,
  savedMethodId,
  onPickSaved,
}: {
  payment: "razorpay" | "cod";
  setPayment: (p: "razorpay" | "cod") => void;
  savedMethods: SavedPaymentMethod[];
  savedMethodId: string | null;
  onPickSaved: (id: string) => void;
}) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
          <CreditCard className="size-5" />
        </span>
        <h2 className="font-serif text-2xl font-normal text-foreground tracking-tight">
          How would you like to pay?
        </h2>
      </div>
      <ActiveGatewayIndicator />
      {savedMethods.length > 0 && (
        <div className="mt-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
            Saved payment methods
          </p>
          <div className="mt-3 grid gap-2">
            {savedMethods.map((m) => {
              const active = payment === "razorpay" && savedMethodId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onPickSaved(m.id)}
                  aria-pressed={active}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm transition-all ${
                    active
                      ? "border-primary bg-primary/5 shadow-[var(--shadow-soft)]"
                      : "border-border bg-card hover:border-primary/40"
                  }`}
                >
                  <span className="font-semibold text-foreground">{describeMethod(m)}</span>
                  <span className="text-xs text-muted-foreground">
                    {m.is_default ? "Default" : m.holder_name || m.kind}
                  </span>
                </button>
              );
            })}
          </div>
          <Link
            to="/account/payment-methods"
            className="mt-2 inline-block text-xs font-semibold text-primary hover:underline"
          >
            Manage payment methods
          </Link>
        </div>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <ModeCard
          active={payment === "razorpay" && !savedMethodId}
          onClick={() => {
            setPayment("razorpay");
            onPickSaved("");
          }}
          icon={<Sparkles className="size-5" />}
          title="Razorpay"
          sub="UPI · Cards · Netbanking · Wallets"
          badge="Instant"
        />
        <ModeCard
          active={payment === "cod"}
          onClick={() => setPayment("cod")}
          icon={<Package className="size-5" />}
          title="Cash on delivery"
          sub="Pay when your order arrives"
        />
      </div>
      <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 text-primary" /> 256-bit encrypted. We never store card
        details.
      </p>
    </div>
  );
}

function ReviewStep({
  address,
  mode,
  dateISO,
  slotLabel,
  paymentLabel,
  items,
}: {
  address: Address;
  mode: DeliveryMode;
  dateISO: string;
  slotLabel: string | null;
  paymentLabel: string;
  items: { slug: string; weightGrams: number; qty: number }[];
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
          <ShieldCheck className="size-5" />
        </span>
        <h2 className="font-serif text-2xl font-normal text-foreground tracking-tight">
          Review & confirm
        </h2>
      </div>
      <ReviewRow
        label="Delivering to"
        body={
          <>
            <p className="text-sm font-semibold text-foreground">
              {address.name} · {address.phone}
            </p>
            <p className="text-sm text-muted-foreground">
              {address.line1}
              {address.line2 ? `, ${address.line2}` : ""}, {address.city} — {address.pincode}
            </p>
          </>
        }
      />
      <ReviewRow
        label="Delivery"
        body={
          <p className="text-sm text-foreground">
            {mode === "instant"
              ? "Instant · arriving in ~30 – 45 min"
              : `Scheduled · ${dateISO} · ${slotLabel ?? "—"}`}
          </p>
        }
      />
      <ReviewRow label="Payment" body={<p className="text-sm text-foreground">{paymentLabel}</p>} />
      <ReviewRow
        label={`${items.length} item${items.length === 1 ? "" : "s"}`}
        body={
          <ul className="text-sm text-muted-foreground space-y-1">
            {items.map((i) => {
              const p = getProduct(i.slug);
              if (!p) return null;
              return (
                <li key={`${i.slug}-${i.weightGrams}`}>
                  · {p.name} — {formatWeight(i.weightGrams)} × {i.qty}
                </li>
              );
            })}
          </ul>
        }
      />
    </div>
  );
}

function ReviewRow({ label, body }: { label: string; body: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="mt-1.5">{body}</div>
    </div>
  );
}

function Confirmation({ order, onTrack }: { order: Order; onTrack: () => void }) {
  // placeholder anchor — real Confirmation continues below
  return ConfirmationInner({ order, onTrack });
}

function ServerAdjustmentNotice({
  adjustment,
  onAccept,
  onDismiss,
}: {
  adjustment: {
    kind: "price_changed" | "coupon_rejected";
    previousTotal: number;
    previousCoupon: string | null;
    server: ServerTotals;
  };
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const s = adjustment.server;
  const delta = s.total - adjustment.previousTotal;
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            {adjustment.kind === "coupon_rejected"
              ? `Coupon ${adjustment.previousCoupon ?? ""} is no longer valid`
              : "Your basket total has changed"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {adjustment.kind === "coupon_rejected"
              ? "We removed it and recalculated your order using current prices. Please review the updated breakdown before paying."
              : "Product prices refreshed since you opened the basket. Please review the updated breakdown before paying."}
          </p>

          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-xs">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular-nums text-foreground">{formatINR(s.subtotal)}</dd>
            <dt className="text-muted-foreground">Delivery</dt>
            <dd className="tabular-nums text-foreground">
              {s.delivery === 0 ? "Free" : formatINR(s.delivery)}
            </dd>
            <dt className="text-muted-foreground">Platform fee</dt>
            <dd className="tabular-nums text-foreground">{formatINR(s.platformFee)}</dd>
            <dt className="text-muted-foreground">Taxes</dt>
            <dd className="tabular-nums text-foreground">{formatINR(s.taxes)}</dd>
            {s.discount > 0 && s.couponCode && (
              <>
                <dt className="text-primary">Coupon {s.couponCode}</dt>
                <dd className="tabular-nums text-primary">− {formatINR(s.discount)}</dd>
              </>
            )}
            <dt className="border-t border-border/60 pt-2 text-sm font-semibold text-foreground">
              Updated total
            </dt>
            <dd className="border-t border-border/60 pt-2 text-sm font-semibold tabular-nums text-foreground">
              {formatINR(s.total)}
              <span
                className={`ml-2 text-xs font-medium ${delta > 0 ? "text-destructive" : delta < 0 ? "text-primary" : "text-muted-foreground"}`}
              >
                {delta === 0
                  ? "no change"
                  : `${delta > 0 ? "+" : "−"}${formatINR(Math.abs(delta))} vs ${formatINR(adjustment.previousTotal)}`}
              </span>
            </dd>
          </dl>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAccept}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
            >
              Pay updated total · {formatINR(s.total)}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ConfirmationInner({ order, onTrack }: { order: Order; onTrack: () => void }) {
  const isCod = order.payment.method === "cod";
  const [settled, setSettled] = useState<{ payment_status: string | null; status: string } | null>(
    null,
  );
  const [checking, setChecking] = useState(!isCod);

  // The success headline must reflect the persisted, server-verified row —
  // never the in-memory checkout state.
  useEffect(() => {
    if (isCod) return;
    let alive = true;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      attempts += 1;
      const { data } = await supabase
        .from("orders")
        .select("status, payment_status")
        .eq("id", order.id)
        .maybeSingle();
      if (!alive) return;
      if (data)
        setSettled({
          payment_status: data.payment_status as string | null,
          status: String(data.status),
        });
      const done = data?.payment_status === "paid" || data?.payment_status === "failed";
      if (done || attempts >= 8) {
        setChecking(false);
        return;
      }
      timer = setTimeout(poll, 2000);
    };
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [isCod, order.id]);

  const paid = settled?.payment_status === "paid";
  const failed = settled?.payment_status === "failed";
  const headline = isCod
    ? "Order confirmed"
    : paid
      ? "Payment confirmed"
      : failed
        ? "Payment could not be confirmed"
        : checking
          ? "Confirming your payment…"
          : "Awaiting payment confirmation";

  return (
    <div className="text-center py-6">
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 14 }}
        className={`mx-auto grid size-20 place-items-center rounded-full shadow-[var(--shadow-soft)] ${failed ? "bg-destructive text-destructive-foreground" : isCod || paid ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
      >
        {isCod || paid ? (
          <Check className="size-10" />
        ) : failed ? (
          <AlertTriangle className="size-10" />
        ) : (
          <Loader2 className="size-10 animate-spin" />
        )}
      </motion.div>
      <h2 aria-live="polite" className="mt-6 font-serif text-4xl font-normal tracking-[-0.02em]">
        {headline}
      </h2>
      <p className="mt-2 text-muted-foreground">
        {failed
          ? "Your bank declined the payment. Nothing has been charged — you can retry from Your Orders."
          : isCod || paid
            ? `Thanks ${order.address.name.split(" ")[0] || "friend"}, your basket is on its way.`
            : "We're verifying the payment with your bank. This usually takes a few seconds."}
      </p>
      <div className="mx-auto mt-6 inline-flex flex-col rounded-2xl border border-border/70 bg-background/80 px-6 py-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Order ID
        </p>
        <p className="font-serif text-2xl text-primary">{order.id}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          {order.delivery.mode === "instant"
            ? `Instant · arriving in ~${order.delivery.etaMinutes} min`
            : `Scheduled · ${order.delivery.date} · ${order.delivery.slot}`}
        </p>
      </div>
      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          onClick={onTrack}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)]"
        >
          Track live <ArrowRight className="size-4" />
        </button>
        <button
          onClick={async () => {
            try {
              const { downloadOrderReceipt } = await import("@/lib/receipt");
              await downloadOrderReceipt(order);
            } catch (e) {
            }
          }}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <Download className="size-4" /> Receipt
        </button>
        <Link
          to="/"
          className="rounded-full border border-border px-5 py-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
