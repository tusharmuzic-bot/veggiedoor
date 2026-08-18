// Admin-only server functions powering CMS → Customers.
// Emails live in auth.users (not `profiles`), so identity is resolved through
// the service-role admin client after the caller is verified as an admin.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "@/integrations/supabase/admin-auth-middleware";
import { requireSuperAdmin } from "@/integrations/supabase/admin-auth-middleware";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateUserId(input: unknown): { userId: string } {
  const userId =
    typeof (input as { userId?: unknown })?.userId === "string"
      ? (input as { userId: string }).userId
      : "";
  if (!UUID_RE.test(userId)) throw new Error("A valid customer id is required");
  return { userId };
}

export type AdminCustomerRow = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  orders: number;
  spend: number;
  last_order: string | null;
};

export type AdminCustomerOrder = {
  id: string;
  order_number: string;
  created_at: string;
  status: string;
  payment_status: string | null;
  delivery_type: string | null;
  total: number | null;
  coupon_code: string | null;
  items: string[];
};

export type AdminCustomerDetail = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string | null;
  lastActivity: string | null;
  defaultAddress: string | null;
  stats: {
    orders: number;
    spend: number;
    avgOrder: number;
    lastOrder: string | null;
    active: number;
    delivered: number;
    cancelled: number;
    refunded: number;
  };
  history: AdminCustomerOrder[];
};

/** Every account that exists — profile rows joined with auth emails + order rollups. */
export const listAdminCustomers = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .handler(async (): Promise<AdminCustomerRow[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: profiles }, { data: orders }, authList] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id, display_name, phone, created_at")
        .order("created_at", { ascending: false })
        .limit(1000),
      supabaseAdmin.from("orders").select("user_id, total, created_at, payment_status").limit(5000),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

    const emails = new Map<string, string | null>();
    for (const u of authList.data?.users ?? []) emails.set(u.id, u.email ?? null);

    const rollup = new Map<string, { orders: number; spend: number; last: string | null }>();
    for (const o of orders ?? []) {
      const uid = o.user_id as string | null;
      if (!uid) continue;
      const g = rollup.get(uid) ?? { orders: 0, spend: 0, last: null };
      g.orders += 1;
      if (o.payment_status !== "refunded") g.spend += Number(o.total ?? 0);
      if (!g.last || (o.created_at as string) > g.last) g.last = o.created_at as string;
      rollup.set(uid, g);
    }

    return (profiles ?? []).map((p) => {
      const g = rollup.get(p.id as string);
      return {
        id: p.id as string,
        name: (p.display_name as string | null) ?? null,
        email: emails.get(p.id as string) ?? null,
        phone: (p.phone as string | null) ?? null,
        created_at: p.created_at as string,
        orders: g?.orders ?? 0,
        spend: g?.spend ?? 0,
        last_order: g?.last ?? null,
      };
    });
  });

/** Full customer record: identity, lifetime stats and complete order history. */
export const getAdminCustomerDetail = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator(validateUserId)
  .handler(async ({ data }): Promise<AdminCustomerDetail> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { userId } = data;

    const [{ data: authUser }, { data: profile }, { data: orders }, { data: addresses }] =
      await Promise.all([
        supabaseAdmin.auth.admin.getUserById(userId),
        supabaseAdmin
          .from("profiles")
          .select("display_name, phone, created_at")
          .eq("id", userId)
          .maybeSingle(),
        supabaseAdmin
          .from("orders")
          .select(
            "id, order_number, created_at, status, payment_status, delivery_type, total, coupon_code",
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(200),
        supabaseAdmin
          .from("addresses")
          .select("label, line1, line2, city, state, pincode, is_default")
          .eq("user_id", userId)
          .order("is_default", { ascending: false })
          .limit(1),
      ]);

    const orderRows = (orders ?? []) as Array<Record<string, unknown>>;
    const ids = orderRows.map((o) => o["id"] as string);

    const itemsByOrder = new Map<string, string[]>();
    if (ids.length) {
      const { data: items } = await supabaseAdmin
        .from("order_items")
        .select("order_id, product_name, quantity")
        .in("order_id", ids.slice(0, 100));
      for (const it of items ?? []) {
        const key = it.order_id as string;
        const list = itemsByOrder.get(key) ?? [];
        list.push(`${it.product_name as string} × ${it.quantity as number}`);
        itemsByOrder.set(key, list);
      }
    }

    const history: AdminCustomerOrder[] = orderRows.map((o) => ({
      id: o["id"] as string,
      order_number: o["order_number"] as string,
      created_at: o["created_at"] as string,
      status: o["status"] as string,
      payment_status: (o["payment_status"] as string | null) ?? null,
      delivery_type: (o["delivery_type"] as string | null) ?? null,
      total: (o["total"] as number | null) ?? null,
      coupon_code: (o["coupon_code"] as string | null) ?? null,
      items: itemsByOrder.get(o["id"] as string) ?? [],
    }));

    const paid = history.filter((h) => h.payment_status !== "refunded");
    const spend = paid.reduce((s, h) => s + Number(h.total ?? 0), 0);
    const addr = (addresses ?? [])[0] as
      | { line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; pincode?: string | null }
      | undefined;

    return {
      id: userId,
      name: (profile?.display_name as string | null) ?? null,
      email: authUser?.user?.email ?? null,
      phone:
        (profile?.phone as string | null) ?? (authUser?.user?.phone as string | undefined) ?? null,
      created_at:
        (profile?.created_at as string | null) ?? (authUser?.user?.created_at as string) ?? null,
      lastActivity:
        (authUser?.user?.last_sign_in_at as string | undefined) ?? history[0]?.created_at ?? null,
      defaultAddress: addr
        ? [addr.line1, addr.line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ")
        : null,
      stats: {
        orders: history.length,
        spend,
        avgOrder: history.length ? Math.round(spend / history.length) : 0,
        lastOrder: history[0]?.created_at ?? null,
        active: history.filter(
          (h) => !["delivered", "cancelled", "refunded"].includes(h.status),
        ).length,
        delivered: history.filter((h) => h.status === "delivered").length,
        cancelled: history.filter((h) => h.status === "cancelled").length,
        refunded: history.filter(
          (h) => h.status === "refunded" || h.payment_status === "refunded",
        ).length,
      },
      history,
    };
  });

export const createTestCustomer = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data) =>
    z.object({
      email: z.string().email(),
      password: z.string().min(8),
      name: z.string().min(2),
      phone: z.string().optional(),
    }).parse(data)
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Create Auth User
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.name },
    });
    if (authError) throw authError;
    if (!authUser.user) throw new Error("Failed to create test customer auth");

    // 2. Profile row is usually created via trigger, but let's ensure it has the name/phone
    await supabaseAdmin
      .from("profiles")
      .upsert({
        id: authUser.user.id,
        display_name: data.name,
        phone: data.phone || null,
      });

    return { id: authUser.user.id };
  });

/**
 * Create (or promote) a real store owner account with full admin access.
 * Super-admin only — this hands out the `admin` role.
 */
export const createStoreAdminAccount = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((data) =>
    z
      .object({
        email: z.string().trim().email().max(255),
        password: z.string().min(10).max(72),
        name: z.string().trim().min(2).max(100),
        phone: z.string().trim().max(20).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Reuse the account when the email already exists, otherwise create it.
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const existing = list?.users?.find(
      (u) => (u.email ?? "").toLowerCase() === data.email.toLowerCase(),
    );

    let userId = existing?.id ?? "";
    if (existing) {
      await supabaseAdmin.auth.admin.updateUserById(existing.id, {
        password: data.password,
        email_confirm: true,
        user_metadata: { full_name: data.name },
      });
    } else {
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: data.password,
        email_confirm: true,
        user_metadata: { full_name: data.name },
      });
      if (error) throw error;
      if (!created.user) throw new Error("Could not create the store account");
      userId = created.user.id;
    }

    await supabaseAdmin
      .from("profiles")
      .upsert({ id: userId, display_name: data.name, phone: data.phone || null });

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
    if (roleError) throw roleError;

    return { id: userId, existed: Boolean(existing) };
  });
