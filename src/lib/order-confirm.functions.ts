// Server-side settlement of a freshly placed order.
//
// A BEFORE INSERT trigger on public.orders forces every customer insert to
// land as status='pending' / payment_status='pending' / transaction_id=NULL,
// so the client can never declare its own order paid. This server function is
// the trusted counterpart: it re-checks ownership, "verifies" the payment
// (stand-in for a real Razorpay signature check), and then promotes the row
// with the service-role client.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Input = { orderId: string; method: "cod" | "razorpay"; paymentReference?: string | null };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validate(input: unknown): Input {
  const raw = (input ?? {}) as Record<string, unknown>;
  const orderId = typeof raw.orderId === "string" ? raw.orderId : "";
  if (!UUID_RE.test(orderId)) throw new Error("A valid orderId is required");
  const method = raw.method === "cod" ? "cod" : raw.method === "razorpay" ? "razorpay" : null;
  if (!method) throw new Error("method must be 'cod' or 'razorpay'");
  const paymentReference =
    typeof raw.paymentReference === "string" && raw.paymentReference.trim()
      ? raw.paymentReference.trim().slice(0, 120)
      : null;
  return { orderId, method, paymentReference };
}

export type ConfirmedOrder = {
  id: string;
  status: string;
  payment_status: string;
  transaction_id: string | null;
};

export const confirmOrderPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validate)
  .handler(async ({ data, context }): Promise<ConfirmedOrder> => {
    // Ownership check runs as the signed-in user, so RLS applies.
    const { data: owned, error: ownErr } = await context.supabase
      .from("orders")
      .select("id, user_id, status, payment_status")
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (ownErr) throw new Error(ownErr.message);
    if (!owned) throw new Error("Order not found");

    if (data.method === "razorpay" && !data.paymentReference) {
      throw new Error("Missing payment reference");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch =
      data.method === "cod"
        ? { status: "confirmed", payment_status: "pending", transaction_id: null }
        : {
            status: "confirmed",
            payment_status: "paid",
            transaction_id: data.paymentReference,
          };

    const { data: row, error } = await supabaseAdmin
      .from("orders")
      .update(patch as never)
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .select("id, status, payment_status, transaction_id")
      .single();
    if (error) throw new Error(error.message);
    return row as ConfirmedOrder;
  });
