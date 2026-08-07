// Admin-only server functions backing the Order Details page: resolving the
// real customer identity (email lives in auth, not in `profiles`), their order
// history, and re-sending the invoice to the customer.
import { createServerFn } from "@tanstack/react-start";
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

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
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
 * Re-issues the invoice for an order: guarantees an invoice number exists and
 * drops a fresh notification into the customer's inbox with a link back to the
 * order, so they can download the PDF again.
 */
export const resendOrderInvoice = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator(validateOrderId)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ensureInvoiceNumber } = await import("@/lib/invoice-utils.server");

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select("id, user_id, order_number, invoice_number, total")
      .eq("id", data.orderId)
      .maybeSingle();
    if (error || !order) throw new Error("Order not found");

    const invoiceNumber = order.invoice_number ?? (await ensureInvoiceNumber(order.id as string));

    if (order.user_id) {
      await supabaseAdmin.from("notification_deliveries").insert({
        user_id: order.user_id as string,
        title: `Invoice ${invoiceNumber}`,
        body: `Your invoice for order ${order.order_number} is ready to download.`,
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
      metadata: { order_number: order.order_number, invoice_number: invoiceNumber },
    } as never);

    return { ok: true, invoiceNumber, orderNumber: order.order_number as string };
  });
