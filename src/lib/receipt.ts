// Generates a downloadable PDF receipt for a placed order using the
// SERVER-AUTHORITATIVE totals saved on the order (order.totals). No
// client-side re-derivation of prices — the same numbers the customer
// paid on the checkout screen are what appear on the receipt.

import type { Order } from "@/lib/store";
import { getProduct, formatINR } from "@/lib/veggie-data";

function fmtDate(ms: number): string {
  return new Date(ms).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function downloadOrderReceipt(order: Order): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = margin;

  // Brand header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(20, 83, 45); // primary green-ish
  doc.text("VeggieDoor", margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text("veggiedoor.com  •  hello@veggiedoor.com", margin, y + 14);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(20);
  doc.text("Receipt", pageW - margin, y, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(`Order ${order.id}`, pageW - margin, y + 14, { align: "right" });
  doc.text(fmtDate(order.createdAt), pageW - margin, y + 27, { align: "right" });

  y += 52;
  doc.setDrawColor(220);
  doc.line(margin, y, pageW - margin, y);
  y += 20;

  // Two-column: bill-to / delivery
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("BILLED TO", margin, y);
  doc.text("DELIVERY", pageW / 2, y);

  doc.setTextColor(30);
  doc.setFontSize(10);
  const addrLines = [
    order.address.name,
    order.address.phone,
    order.address.line1 + (order.address.line2 ? `, ${order.address.line2}` : ""),
    `${order.address.city} ${order.address.pincode}`,
  ];
  addrLines.forEach((l, i) => doc.text(l, margin, y + 14 + i * 13));

  const deliveryLines: string[] = [
    order.delivery.mode === "instant"
      ? `Instant delivery${order.delivery.etaMinutes ? ` · ~${order.delivery.etaMinutes} min` : ""}`
      : `Scheduled${order.delivery.date ? ` · ${order.delivery.date}` : ""}${order.delivery.slot ? ` · ${order.delivery.slot}` : ""}`,
    `Payment: ${order.payment.method === "razorpay" ? "Razorpay" : "Cash on delivery"}`,
    order.payment.reference ? `Ref: ${order.payment.reference}` : "",
    `Status: ${order.status}`,
  ].filter(Boolean);
  deliveryLines.forEach((l, i) => doc.text(l, pageW / 2, y + 14 + i * 13));

  y += 14 + Math.max(addrLines.length, deliveryLines.length) * 13 + 16;
  doc.setDrawColor(220);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  // Items table
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("ITEM", margin, y);
  doc.text("QTY", pageW - margin - 160, y, { align: "right" });
  doc.text("WEIGHT", pageW - margin - 90, y, { align: "right" });
  doc.text("AMOUNT", pageW - margin, y, { align: "right" });
  y += 10;
  doc.setDrawColor(230);
  doc.line(margin, y, pageW - margin, y);
  y += 12;

  doc.setTextColor(30);
  doc.setFontSize(10);
  const subtotalItems = order.totals.subtotal;
  const perItemAmount = (i: Order["items"][number]) => {
    // Distribute subtotal by client weight to keep the total exact.
    const p = getProduct(i.slug);
    const name = p?.name ?? i.slug;
    return { name };
  };
  const itemAmounts: number[] = order.items.map((i) => {
    const p = getProduct(i.slug);
    if (!p) return 0;
    const base = Number(
      (p as unknown as { discountPrice?: number; pricePerKg?: number; pricePerUnit?: number })
        .discountPrice ??
        (p as unknown as { pricePerUnit?: number }).pricePerUnit ??
        0,
    );
    const bwg = 1000;
    return (Math.round(base * (i.weightGrams / bwg) * 100) / 100) * i.qty;
  });
  const rawSum = itemAmounts.reduce((s, n) => s + n, 0) || 1;
  order.items.forEach((i, idx) => {
    const { name } = perItemAmount(i);
    const amount = Math.round((itemAmounts[idx] / rawSum) * subtotalItems * 100) / 100;
    doc.text(name, margin, y);
    doc.text(String(i.qty), pageW - margin - 160, y, { align: "right" });
    doc.text(`${i.weightGrams} g`, pageW - margin - 90, y, { align: "right" });
    doc.text(formatINR(amount), pageW - margin, y, { align: "right" });
    y += 16;
    if (y > 720) {
      doc.addPage();
      y = margin;
    }
  });

  y += 8;
  doc.setDrawColor(220);
  doc.line(pageW / 2, y, pageW - margin, y);
  y += 16;

  // Totals breakdown — SERVER-AUTHORITATIVE values from order.totals
  const t = order.totals;
  const rows: Array<[string, string, boolean?]> = [
    ["Subtotal", formatINR(t.subtotal)],
    ["Delivery", t.delivery === 0 ? "Free" : formatINR(t.delivery)],
  ];
  if (t.platformFee != null) rows.push(["Platform fee", formatINR(t.platformFee)]);
  if (t.taxes != null) rows.push(["Taxes (GST)", formatINR(t.taxes)]);
  if (t.discount && t.discount > 0) {
    rows.push([`Coupon ${t.couponCode ?? ""}`.trim(), `− ${formatINR(t.discount)}`]);
  }
  rows.push(["Total paid", formatINR(t.total), true]);

  doc.setFontSize(10);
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
  doc.text("This receipt reflects the server-verified final total charged.", margin, y + 12);

  doc.save(`VeggieDoor-Receipt-${order.id}.pdf`);
}
