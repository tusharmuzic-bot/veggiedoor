// src/lib/invoice-utils.server.ts
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Ensures an order has a unique invoice number.
 * Format: VD-YYYY-XXXXXX (e.g. VD-2026-000123)
 */
export async function ensureInvoiceNumber(orderId: string): Promise<string> {
  const { data: order, error: fetchErr } = await supabaseAdmin
    .from("orders")
    .select("invoice_number, order_number, created_at")
    .eq("id", orderId)
    .single();

  if (fetchErr || !order) throw new Error("Order not found");
  if (order.invoice_number) return order.invoice_number;

  const year = new Date(order.created_at).getFullYear();
  
  // Get count of existing invoices for the same year to generate sequence
  const { count, error: countErr } = await supabaseAdmin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .not("invoice_number", "is", null)
    .gte("created_at", `${year}-01-01`)
    .lt("created_at", `${year + 1}-01-01`);

  if (countErr) throw countErr;

  const sequence = String((count || 0) + 1).padStart(6, "0");
  const invoiceNumber = `VD-${year}-${sequence}`;

  const { error: updErr } = await supabaseAdmin
    .from("orders")
    .update({ invoice_number: invoiceNumber } as any)
    .eq("id", orderId);

  if (updErr) throw updErr;

  return invoiceNumber;
}
