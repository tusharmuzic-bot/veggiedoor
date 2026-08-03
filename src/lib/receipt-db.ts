// PDF invoice generator for orders stored in Supabase. Uses server-authoritative
// totals from the `orders` row and `order_items` rows.
import { formatINR } from "@/lib/veggie-data";

export type DbOrder = {
  id: string;
  order_number: string;
  invoice_number: string | null;
  status: string;
  payment_status: string | null;
  payment_method: string | null;
  subtotal: number | null;
  delivery_fee: number | null;
  discount: number | null;
  total: number | null;
  coupon_code: string | null;
  created_at: string;
  address_snapshot: Record<string, unknown> | null;
  delivery_type: string | null;
  scheduled_at: string | null;
  transaction_id: string | null;
};

export type DbOrderItem = {
  id: string;
  product_id: string | null;
  product_slug?: string | null;
  product_name?: string | null;
  quantity: number | null;
  weight_grams: number | null;
  unit_price: number | null;
  line_total: number | null;
};

function fmt(ts: string): string {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function downloadDbInvoice(
  order: DbOrder,
  items: DbOrderItem[],
  productName: (slug: string) => string,
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(20, 83, 45);
  doc.text("VeggieDoor", margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text("veggiedoor.com  •  hello@veggiedoor.com", margin, y + 14);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(20);
  doc.text("Tax invoice", pageW - margin, y, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(order.invoice_number ?? order.order_number, pageW - margin, y + 14, { align: "right" });
  doc.text(fmt(order.created_at), pageW - margin, y + 27, { align: "right" });

  y += 52;
  doc.setDrawColor(220);
  doc.line(margin, y, pageW - margin, y);
  y += 20;

  const addr = (order.address_snapshot ?? {}) as Record<string, string | undefined>;
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("BILLED TO", margin, y);
  doc.text("DELIVERY", pageW / 2, y);

  doc.setTextColor(30);
  doc.setFontSize(10);
  const addrLines = [
    addr.recipient_name || addr.name || "",
    addr.phone || "",
    [addr.line1, addr.line2].filter(Boolean).join(", "),
    [addr.city, addr.state, addr.pincode].filter(Boolean).join(" "),
  ].filter(Boolean);
  addrLines.forEach((l, i) => doc.text(String(l), margin, y + 14 + i * 13));

  const deliveryLines = [
    order.delivery_type === "scheduled" && order.scheduled_at
      ? `Scheduled · ${fmt(order.scheduled_at)}`
      : `Instant delivery`,
    `Payment: ${order.payment_method ?? "—"}${order.payment_status ? ` (${order.payment_status})` : ""}`,
    order.transaction_id ? `Ref: ${order.transaction_id}` : "",
    `Status: ${order.status.replace(/_/g, " ")}`,
  ].filter(Boolean);
  deliveryLines.forEach((l, i) => doc.text(l, pageW / 2, y + 14 + i * 13));

  y += 14 + Math.max(addrLines.length, deliveryLines.length) * 13 + 16;
  doc.setDrawColor(220);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("ITEM", margin, y);
  doc.text("QTY", pageW - margin - 180, y, { align: "right" });
  doc.text("WEIGHT", pageW - margin - 110, y, { align: "right" });
  doc.text("PRICE", pageW - margin - 60, y, { align: "right" });
  doc.text("AMOUNT", pageW - margin, y, { align: "right" });
  y += 10;
  doc.setDrawColor(230);
  doc.line(margin, y, pageW - margin, y);
  y += 12;

  doc.setTextColor(30);
  doc.setFontSize(10);
  for (const it of items) {
    const name = it.product_name || (it.product_slug ? productName(it.product_slug) : "") || "Item";
    doc.text(String(name).slice(0, 42), margin, y);
    doc.text(String(it.quantity ?? 1), pageW - margin - 180, y, { align: "right" });
    doc.text(it.weight_grams ? `${it.weight_grams} g` : "—", pageW - margin - 110, y, {
      align: "right",
    });
    doc.text(formatINR(Number(it.unit_price ?? 0)), pageW - margin - 60, y, { align: "right" });
    doc.text(formatINR(Number(it.line_total ?? 0)), pageW - margin, y, { align: "right" });
    y += 16;
    if (y > 720) {
      doc.addPage();
      y = margin;
    }
  }

  y += 8;
  doc.setDrawColor(220);
  doc.line(pageW / 2, y, pageW - margin, y);
  y += 16;

  const rows: Array<[string, string, boolean?]> = [
    ["Subtotal", formatINR(Number(order.subtotal ?? 0))],
    [
      "Delivery",
      Number(order.delivery_fee ?? 0) === 0 ? "Free" : formatINR(Number(order.delivery_fee)),
    ],
  ];
  if (Number(order.discount ?? 0) > 0) {
    rows.push([
      `Coupon ${order.coupon_code ?? ""}`.trim(),
      `− ${formatINR(Number(order.discount))}`,
    ]);
  }
  rows.push(["Total paid", formatINR(Number(order.total ?? 0)), true]);

  rows.forEach(([label, value, bold]) => {
    if (bold) {
      doc.setDrawColor(30);
      doc.line(pageW / 2, y - 6, pageW - margin, y - 6);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
    }
    doc.setTextColor(bold ? 20 : 60);
    doc.text(label, pageW / 2, y);
    doc.text(value, pageW - margin, y, { align: "right" });
    y += bold ? 20 : 15;
  });

  y += 20;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("Thanks for shopping with VeggieDoor — farm-fresh, at your door.", margin, y);

  const label = order.invoice_number ?? order.order_number;
  doc.save(`VeggieDoor-Invoice-${label}.pdf`);
}
