// Admin-only server functions backing the Order Details page: resolving the
// real customer identity (email lives in auth, not in `profiles`), their order
// history, and re-sending the invoice to the customer.
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireAdmin } from "@/integrations/supabase/admin-auth-middleware";
import { validateOrderId } from "@/lib/payment-ops-input";

export type AdminOrderCustomer = {
  userId: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  memberSince: string | null;
  history: Array<{
    id: string;
    order_number: string;
    status: string;
    payment_status: string | null;
    total: number | null;
    created_at: string;
  }>;
  lifetimeValue: number;
  orderCount: number;
};

export const getAdminOrderCustomer = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator(validateOrderId)
  .handler(async ({ data, context }): Promise<AdminOrderCustomer> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const request = getRequest();

    // Server-side audit logging for administrative order access.
    // metadata is stored as JSONB in admin_activity_log.
    await supabaseAdmin.from("admin_activity_log").insert({
      actor_id: context.userId,
      action: "order.viewed",
      entity: "orders",
      entity_id: data.orderId,
      metadata: {
        roles: context.claims.roles ?? [],
        ip: request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for") || "unknown",
      },
    } as never);

    const { data: order } = await context.supabase
      .from("orders")
      .select("user_id")
      .eq("id", data.orderId)
      .maybeSingle();
    const userId = (order?.user_id as string | null) ?? null;
    if (!userId) {
      return {
        userId: null,
        name: null,
        email: null,
        phone: null,
        memberSince: null,
        history: [],
        lifetimeValue: 0,
        orderCount: 0,
      };
    }

    const [{ data: authUser }, { data: profile }, { data: history }] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(userId),
      supabaseAdmin
        .from("profiles")
        .select("display_name, phone, created_at")
        .eq("id", userId)
        .maybeSingle(),
      supabaseAdmin
        .from("orders")
        .select("id, order_number, status, payment_status, total, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const rows = (history ?? []) as AdminOrderCustomer["history"];
    return {
      userId,
      name: (profile?.display_name as string | null) ?? null,
      email: authUser?.user?.email ?? null,
      phone:
        (profile?.phone as string | null) ?? (authUser?.user?.phone as string | undefined) ?? null,
      memberSince: (profile?.created_at as string | null) ?? null,
      history: rows.slice(0, 10),
      lifetimeValue: rows.reduce((s, r) => s + Number(r.total ?? 0), 0),
      orderCount: rows.length,
    };
  });

/**
 * Re-issues the invoice for an order. Totals are recomputed from the order's
 * own line items first, so the customer always receives the current invoice
 * rather than a stale snapshot, and a repeat send within five minutes is
 * treated as a no-op so the inbox never fills with duplicates.
 */
export const resendOrderInvoice = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator(validateOrderId)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ensureInvoiceNumber } = await import("@/lib/invoice-utils.server");

    // Recompute server-authoritative totals before quoting an amount.
    await supabaseAdmin.rpc("recompute_order_totals", { _order_id: data.orderId } as never);

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select("id, user_id, order_number, invoice_number, total, payment_status")
      .eq("id", data.orderId)
      .maybeSingle();
    if (error || !order) throw new Error("Order not found");

    const invoiceNumber = order.invoice_number ?? (await ensureInvoiceNumber(order.id as string));

    const amount = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(order.total ?? 0));

    if (order.user_id) {
      // Duplicate guard: skip if the same invoice was already pushed recently.
      const since = new Date(Date.now() - 5 * 60_000).toISOString();
      const { data: recent } = await supabaseAdmin
        .from("notification_deliveries")
        .select("id")
        .eq("user_id", order.user_id as string)
        .eq("title", `Invoice ${invoiceNumber}`)
        .gte("created_at", since)
        .limit(1);
      if (recent && recent.length > 0) {
        return {
          ok: true,
          duplicate: true,
          invoiceNumber,
          orderNumber: order.order_number as string,
        };
      }

      await supabaseAdmin.from("notification_deliveries").insert({
        user_id: order.user_id as string,
        title: `Invoice ${invoiceNumber}`,
        body: `Your updated invoice for order ${order.order_number} (${amount}, ${String(order.payment_status ?? "pending")}) is ready to download.`,
        category: "order_update",
        priority: "normal",
        cta_label: "View order",
        cta_link: `/account/orders/${order.id}`,
      } as never);
    }

    await supabaseAdmin.from("admin_activity_log").insert({
      actor_id: context.userId,
      action: "order.invoice_resent",
      entity: "orders",
      entity_id: order.id as string,
      metadata: {
        order_number: order.order_number,
        invoice_number: invoiceNumber,
        total: Number(order.total ?? 0),
      },
    } as never);

    return {
      ok: true,
      duplicate: false,
      invoiceNumber,
      orderNumber: order.order_number as string,
    };
  });

export const notifyCustomer = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data: unknown) => {
    const d = data as { orderId: string; message: string };
    if (typeof d.orderId !== "string" || !d.orderId) throw new Error("Order ID required");
    if (typeof d.message !== "string" || !d.message.trim()) throw new Error("Message required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("user_id, order_number")
      .eq("id", data.orderId)
      .maybeSingle();
      
    if (!order?.user_id) throw new Error("No customer associated with this order");

    await supabaseAdmin.from("notification_deliveries").insert({
      user_id: order.user_id as string,
      title: `Update on Order ${order.order_number}`,
      body: data.message.trim(),
      category: "order_update",
      priority: "normal",
      cta_label: "View order",
      cta_link: `/account/orders/${data.orderId}`,
    } as never);

    await supabaseAdmin.from("admin_activity_log").insert({
      actor_id: context.userId,
      action: "order.customer_notified",
      entity: "orders",
      entity_id: data.orderId,
      metadata: {
        message: data.message,
        order_number: order.order_number,
      },
    } as never);

    return { ok: true };
  });

export const cancelOrder = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data: unknown) => {
    const d = data as { orderId: string; reason?: string };
    if (!d.orderId) throw new Error("Order ID required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendTemplatedNotification } = await import("@/lib/notification-engine.server");

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("status, payment_status, order_number, user_id")
      .eq("id", data.orderId)
      .maybeSingle();

    if (!order) throw new Error("Order not found");
    if (order.status === "cancelled") throw new Error("Already cancelled");

    await supabaseAdmin
      .from("orders")
      .update({
        status: "cancelled",
        cancellation_reason: data.reason || "Cancelled by administrator"
      })
      .eq("id", data.orderId);

    await supabaseAdmin.from("order_status_events").insert({
      order_id: data.orderId,
      status: "cancelled",
      note: data.reason || "Cancelled by administrator",
    } as never);

    if (order.user_id) {
      try {
        await sendTemplatedNotification(
          order.user_id as string,
          "order_update",
          "cancelled",
          {
            order_number: order.order_number,
            reason: data.reason || "Cancelled by administrator",
            order_id: data.orderId
          }
        );
      } catch (e) {
        console.error("[AdminOrder] Failed to send cancellation email", e);
      }
    }

    await supabaseAdmin.from("admin_activity_log").insert({
      actor_id: context.userId,
      action: "order.cancelled",
      entity: "orders",
      entity_id: data.orderId,
      metadata: {
        order_number: order.order_number,
        previous_status: order.status,
        reason: data.reason,
      },
    } as never);

    return { ok: true };
  });

export const processRefund = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data: unknown) => {
    const d = data as { orderId: string; amount?: number; reason?: string };
    if (!d.orderId) throw new Error("Order ID required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendTemplatedNotification } = await import("@/lib/notification-engine.server");

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("status, payment_status, order_number, user_id, total, refund_status")
      .eq("id", data.orderId)
      .maybeSingle();

    if (!order) throw new Error("Order not found");
    if (order.payment_status !== "paid") throw new Error("Can only refund paid orders");

    const refundAmount = data.amount ?? Number(order.total);

    await supabaseAdmin
      .from("orders")
      .update({
        refund_status: "completed",
        refund_amount: refundAmount,
        status: "refunded"
      })
      .eq("id", data.orderId);

    await supabaseAdmin.from("order_status_events").insert({
      order_id: data.orderId,
      status: "refunded",
      note: `Refund of ${refundAmount} processed. Reason: ${data.reason || "Administrator action"}`,
    } as never);

    if (order.user_id) {
      try {
        await sendTemplatedNotification(
          order.user_id as string,
          "order_update",
          "refunded",
          {
            order_number: order.order_number,
            refund_amount: refundAmount,
            reason: data.reason || "Administrator action",
            order_id: data.orderId
          }
        );
      } catch (e) {
        console.error("[AdminOrder] Failed to send refund email", e);
      }
    }

    await supabaseAdmin.from("admin_activity_log").insert({
      actor_id: context.userId,
      action: "order.refunded",
      entity: "orders",
      entity_id: data.orderId,
      metadata: {
        order_number: order.order_number,
        amount: refundAmount,
        reason: data.reason,
      },
    } as never);

    return { ok: true };
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data: unknown) => {
    const d = data as { orderId: string; status: string; note?: string };
    if (!d.orderId || !d.status) throw new Error("Order ID and Status required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendTemplatedNotification } = await import("@/lib/notification-engine.server");
    const { getAdminOrderCustomer } = await import("@/lib/admin-order.functions");

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("status, order_number, user_id")
      .eq("id", data.orderId)
      .maybeSingle();

    if (!order) throw new Error("Order not found");

    await supabaseAdmin
      .from("orders")
      .update({ status: data.status })
      .eq("id", data.orderId);

    await supabaseAdmin.from("order_status_events").insert({
      order_id: data.orderId,
      status: data.status,
      note: data.note || `Status updated to ${data.status.replace(/_/g, " ")} by admin`,
    } as never);

    // Trigger templated notification if customer exists
    if (order.user_id) {
      try {
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("display_name")
          .eq("id", order.user_id as string)
          .maybeSingle();

        await sendTemplatedNotification(
          order.user_id as string,
          "order_update",
          data.status,
          {
            name: profile?.display_name || "Customer",
            order_number: order.order_number,
            order_id: data.orderId
          }
        );
      } catch (e) {
        console.error("[AdminOrder] Failed to send templated notification", e);
      }
    }

    await supabaseAdmin.from("admin_activity_log").insert({
      actor_id: context.userId,
      action: "order.status_updated",
      entity: "orders",
      entity_id: data.orderId,
      metadata: {
        order_number: order.order_number,
        old_status: order.status,
        new_status: data.status,
      },
    } as never);

    return { ok: true };
  });
