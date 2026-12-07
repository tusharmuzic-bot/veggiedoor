import { absUrl } from "@/lib/seo-head";
// src/lib/receipt-db.ts
// PDF invoice generator for orders stored in Supabase. Uses server-authoritative
// totals from the `orders` row and `order_items` rows.
// Recreates the design from the reference image with premium styling and dynamic data.

import { formatINR } from "@/lib/veggie-data";
import { preloadImages, qrDataUrl } from "@/lib/invoice-assets";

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
  taxes: number | null;
  coupon_code: string | null;
  created_at: string;
  address_snapshot: Record<string, unknown> | null;
  delivery_type: string | null;
  scheduled_at: string | null;
  transaction_id: string | null;
  special_instructions?: string | null;
};

export type DbOrderItem = {
  id: string;
  product_id: string | null;
  product_slug?: string | null;
  product_name?: string | null;
  product_image?: string | null;
  quantity: number | null;
  weight_grams: number | null;
  unit_price: number | null;
  line_total: number | null;
};

function fmtDate(ts: string): string {
  return new Date(ts).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function fmtTime(ts: string): string {
  return new Date(ts).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export async function generateDbInvoice(
  order: DbOrder,
  items: DbOrderItem[],
  productName: (slug: string) => string,
  outputType: "save" | "base64" | "print" = "save"
): Promise<string | void> {
  const { jsPDF } = await import("jspdf");
  const { supabase } = await import("@/integrations/supabase/client");
  
  // Fetch CMS settings for company info
  const { data: settingsData } = await supabase
    .from("site_settings" as never)
    .select("value")
    .eq("key", "general")
    .maybeSingle();
  const config = (settingsData as any)?.value || {};

  // jsPDF can only embed already-decoded images, so resolve every remote asset
  // to a data URL up-front.
  const trackingLink = absUrl(`/track/${order.id}`);
  const [imageMap, qrImage] = await Promise.all([
    preloadImages(items.map((i) => i.product_image)),
    qrDataUrl(trackingLink),
  ]);

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 30;

  // --- Header Section ---
  // Logo placeholder (VeggieDoor Text)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(28);
  doc.setTextColor(20, 83, 45); // Dark Green
  doc.text("VEGGIE", margin, y + 25);
  doc.setTextColor(234, 179, 8); // Yellow/Orange for "DOOR"
  doc.text("DOOR", margin + 110, y + 25);
  
  doc.setFontSize(10);
  doc.setTextColor(20, 83, 45);
  doc.setFont("helvetica", "bold");
  doc.text("FRESH. HEALTHY. DELIVERED.", margin, y + 40);

  // Invoice Details Box (Top Right)
  const boxW = 180;
  const boxH = 60;
  doc.setDrawColor(240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(pageW - margin - boxW, y, boxW, boxH, 8, 8, "FD");
  
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.setFont("helvetica", "bold");
  doc.text("INVOICE NO.", pageW - margin - boxW + 10, y + 18);
  doc.text("INVOICE DATE", pageW - margin - boxW + 10, y + 36);
  doc.text("ORDER TYPE", pageW - margin - boxW + 10, y + 54);
  
  doc.setTextColor(40);
  doc.setFont("helvetica", "normal");
  doc.text(order.invoice_number || order.order_number || "—", pageW - margin - 10, y + 18, { align: "right" });
  doc.text(order.created_at ? fmtDate(order.created_at) : "—", pageW - margin - 10, y + 36, { align: "right" });
  doc.text(order.delivery_type === "scheduled" ? "Scheduled" : "Instant", pageW - margin - 10, y + 54, { align: "right" });

  y += 85;

  // --- Addresses Section (3 Columns) ---
  const colW = (pageW - 2 * margin) / 3;
  
  // FROM
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.setFont("helvetica", "bold");
  doc.text("FROM", margin, y);
  doc.setTextColor(20, 83, 45);
  doc.text(config.brand_name || "Veggie Door", margin, y + 15);
  doc.setFontSize(8);
  doc.setTextColor(80);
  doc.setFont("helvetica", "normal");
  const fromAddress = config.address || "123, Green Street, Gandhi Nagar, Jammu, J&K - 180001";
  const fromLines = doc.splitTextToSize(fromAddress, colW - 20);
  doc.text(fromLines, margin, y + 28, { lineHeightFactor: 1.15 });
  
  const fromY = y + 28 + (fromLines.length * 10);
  doc.text(`+91 ${config.support_phone || "98765 43210"}`, margin, fromY + 5);
  doc.text(config.support_email || "hello@veggiedoor.com", margin, fromY + 15);
  doc.text(config.website || "www.veggiedoor.com", margin, fromY + 25);
  if (config.gstin) doc.text(`GSTIN: ${config.gstin}`, margin, fromY + 35);

  // BILL TO
  const addr = (order.address_snapshot ?? {}) as Record<string, string | undefined>;
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.setFont("helvetica", "bold");
  doc.text("BILL TO", margin + colW, y);
  doc.setTextColor(20, 83, 45);
  doc.text(addr.recipient_name || addr.name || "Customer", margin + colW, y + 15);
  doc.setFontSize(8);
  doc.setTextColor(80);
  doc.setFont("helvetica", "normal");
  const billAddress = [addr.line1, addr.line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ");
  const billLines = doc.splitTextToSize(billAddress || "Address not provided", colW - 20);
  doc.text(billLines, margin + colW, y + 28, { lineHeightFactor: 1.15 });
  
  const billY = y + 28 + (billLines.length * 10);
  doc.text(`+91 ${addr.phone || "—"}`, margin + colW, billY + 5);
  if (addr.email) doc.text(String(addr.email), margin + colW, billY + 15);

  // DELIVERY TO
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.setFont("helvetica", "bold");
  doc.text("DELIVERY TO", margin + 2 * colW, y);
  doc.setTextColor(20, 83, 45);
  doc.text(addr.recipient_name || addr.name || "Customer", margin + 2 * colW, y + 15);
  doc.setFontSize(8);
  doc.setTextColor(80);
  doc.setFont("helvetica", "normal");
  doc.text(billLines, margin + 2 * colW, y + 28, { lineHeightFactor: 1.15 });
  
  const delY = y + 28 + (billLines.length * 10);
  doc.text(`+91 ${addr.phone || "—"}`, margin + 2 * colW, delY + 5);
  if (order.special_instructions) {
    doc.setFont("helvetica", "bold");
    doc.text("Instructions:", margin + 2 * colW, delY + 20);
    doc.setFont("helvetica", "normal");
    const instLines = doc.splitTextToSize(order.special_instructions, colW - 20);
    doc.text(instLines, margin + 2 * colW, delY + 30, { lineHeightFactor: 1.1 });
  }


  y += 120;

  // --- Order Summary Strip ---
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, pageW - 2 * margin, 50, 8, 8, "F");
  
  const stripCol = (pageW - 2 * margin) / 5;
  const stripItems = [
    { label: "ORDER NUMBER", value: order.order_number || "—" },
    { label: "ORDER DATE", value: order.created_at ? `${fmtDate(order.created_at)}\n${fmtTime(order.created_at)}` : "—" },
    { label: "DELIVERY SLOT", value: order.scheduled_at ? `${fmtDate(order.scheduled_at)}\n${fmtTime(order.scheduled_at)}` : "Instant\nDelivery" },
    { label: "PAYMENT METHOD", value: order.payment_method === 'cod' ? "Cash on Delivery" : `${(order.payment_method || "Online").toUpperCase()}\n${(order.payment_status || "pending").toUpperCase()}` },
    { label: "ORDER STATUS", value: order.status.replace(/_/g, " ").toUpperCase(), isBadge: true }
  ];

  stripItems.forEach((item, i) => {
    const centerX = margin + i * stripCol + stripCol / 2;
    doc.setFontSize(7);
    doc.setTextColor(100);
    doc.setFont("helvetica", "bold");
    doc.text(item.label, centerX, y + 15, { align: "center" });
    
    if (item.isBadge) {
      doc.setFillColor(220, 252, 231); // Light Green Badge
      doc.setTextColor(21, 128, 61);
      const badgeW = 60;
      doc.roundedRect(centerX - badgeW / 2, y + 22, badgeW, 14, 4, 4, "F");
      doc.text(item.value, centerX, y + 31, { align: "center" });
    } else {
      doc.setFontSize(8);
      doc.setTextColor(40);
      doc.setFont("helvetica", "normal");
      doc.text(item.value, centerX, y + 28, { align: "center" });
    }
  });

  y += 70;

  // --- Items Table ---
  doc.setFillColor(20, 83, 45); // Dark Green Header
  doc.rect(margin, y, pageW - 2 * margin, 25, "F");
  doc.setFontSize(9);
  doc.setTextColor(255);
  doc.setFont("helvetica", "bold");
  doc.text("ITEM", margin + 15, y + 16);
  doc.text("QTY", pageW - margin - 180, y + 16, { align: "right" });
  doc.text("UNIT PRICE", pageW - margin - 80, y + 16, { align: "right" });
  doc.text("TOTAL", pageW - margin - 15, y + 16, { align: "right" });

  y += 25;

  doc.setFontSize(9);
  doc.setTextColor(40);
  doc.setFont("helvetica", "normal");

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const name = item.product_name || (item.product_slug ? productName(item.product_slug) : "Item");
    const imageUrl = item.product_image ? (imageMap[item.product_image] ?? null) : null;
    
    // Dynamic text wrapping for name
    const textOffset = imageUrl ? 70 : 15;
    const nameMaxWidth = pageW - margin - textOffset - 200; // Leave space for Qty, Price, Total
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    const nameLines = doc.splitTextToSize(name, nameMaxWidth);
    
    // Calculate row height based on name lines (minimum height for image)
    const textHeight = nameLines.length * 12 + 25; // 12pt line height + padding
    const rowH = Math.max(imageUrl ? 60 : 40, textHeight);

    if (y + rowH > 750) {
      doc.addPage();
      y = margin;
      // Redraw header on new page
      doc.setFillColor(20, 83, 45);
      doc.rect(margin, y, pageW - 2 * margin, 25, "F");
      doc.setFontSize(9);
      doc.setTextColor(255);
      doc.setFont("helvetica", "bold");
      doc.text("ITEM", margin + 15, y + 16);
      doc.text("QTY", pageW - margin - 180, y + 16, { align: "right" });
      doc.text("UNIT PRICE", pageW - margin - 80, y + 16, { align: "right" });
      doc.text("TOTAL", pageW - margin - 15, y + 16, { align: "right" });
      y += 25;
    }
    
    // Alt row background
    if (i % 2 === 1) {
      doc.setFillColor(252, 252, 252);
      doc.rect(margin, y, pageW - 2 * margin, rowH, "F");
    }

    if (imageUrl) {
      try {
        doc.addImage(imageUrl, margin + 15, y + 5, 45, 45, undefined, "FAST");
      } catch (e) {
        console.warn("Failed to add product image to PDF", e);
      }
    }

    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20, 83, 45);
    doc.text(nameLines, margin + textOffset, y + 18);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120);
    const weight = item.weight_grams ? (item.weight_grams >= 1000 ? `${item.weight_grams/1000} kg` : `${item.weight_grams} g`) : "—";
    doc.text(weight === "—" ? "" : weight, margin + textOffset, y + 18 + (nameLines.length * 10) + 5);

    doc.setFontSize(9);
    doc.setTextColor(40);
    doc.text(`${item.quantity} units`, pageW - margin - 180, y + (rowH / 2), { align: "right" });
    doc.text(formatINR(item.unit_price || 0), pageW - margin - 80, y + (rowH / 2), { align: "right" });
    doc.text(formatINR(item.line_total || 0), pageW - margin - 15, y + (rowH / 2), { align: "right" });

    y += rowH;
    doc.setDrawColor(245);
    doc.line(margin, y, pageW - margin, y);
  }

  y += 20;

  // --- Totals Section ---
  const totalsW = 200;
  const totalsX = pageW - margin - totalsW;
  
  // Coupon box (if applied)
  if (order.coupon_code && Number(order.discount) > 0) {
    doc.setDrawColor(230);
    doc.setFillColor(252, 255, 253);
    doc.roundedRect(margin, y, 160, 50, 8, 8, "FD");
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text("COUPON APPLIED", margin + 45, y + 15);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20, 83, 45);
    doc.text(order.coupon_code || '', margin + 45, y + 28);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text(`Discount of ${formatINR(Number(order.discount || 0))} applied`, margin + 45, y + 40);
    
    // Percentage pill
    doc.setFillColor(220, 252, 231);
    doc.roundedRect(margin + 120, y + 10, 30, 30, 15, 15, "F");
    doc.setFontSize(8);
    doc.text("OFF", margin + 135, y + 32, { align: "center" });
  }

  const totals: Array<{ label: string; value: string; isRed?: boolean }> = [
    { label: "SUBTOTAL", value: formatINR(order.subtotal || 0) },
    { label: "DELIVERY CHARGES", value: Number(order.delivery_fee || 0) === 0 ? "FREE" : formatINR(order.delivery_fee || 0) },
  ];
  if (Number(order.discount || 0) > 0) {
    totals.push({
      label: order.coupon_code ? `COUPON DISCOUNT (${order.coupon_code})` : "DISCOUNT",
      value: `- ${formatINR(order.discount || 0)}`,
      isRed: true,
    });
  }
  if (Number(order.taxes || 0) > 0) {
    totals.push({ label: "TAXES", value: formatINR(order.taxes || 0) });
  }

  totals.forEach((t, i) => {
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.setFont("helvetica", "bold");
    doc.text(t.label, totalsX, y + 10 + i * 18);
    if (t.isRed) doc.setTextColor(220, 38, 38);
    else doc.setTextColor(40);
    doc.setFont("helvetica", "normal");
    doc.text(t.value, pageW - margin - 15, y + 10 + i * 18, { align: "right" });
  });

  y += totals.length * 18 + 10;
  
  // Grand Total Strip
  doc.setFillColor(20, 83, 45);
  doc.roundedRect(totalsX, y, totalsW + 15, 30, 6, 6, "F");
  doc.setFontSize(10);
  doc.setTextColor(255);
  doc.setFont("helvetica", "bold");
  doc.text("TOTAL AMOUNT", totalsX + 10, y + 20);
  doc.setFontSize(12);
  doc.text(formatINR(order.total || 0), pageW - margin - 15, y + 20, { align: "right" });

  if (Number(order.discount) > 0) {
    doc.setFontSize(9);
    doc.setTextColor(21, 128, 61);
    doc.text(`You Saved ${formatINR(Number(order.discount || 0))} on this order!`, totalsX + 10, y + 45);
  }

  // --- Payment details ---
  y += Number(order.discount) > 0 ? 60 : 45;
  const payLines = [
    `Payment method: ${order.payment_method === "cod" ? "Cash on delivery" : (order.payment_method || "Online").toUpperCase()}`,
    `Payment status: ${(order.payment_status || "pending").toUpperCase()}`,
    order.transaction_id ? `Razorpay payment ID: ${order.transaction_id}` : null,
    order.invoice_number ? `Invoice number: ${order.invoice_number}` : null,
    `Order status: ${order.status.replace(/_/g, " ").toUpperCase()}`,
  ].filter(Boolean) as string[];
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(100);
  doc.text("PAYMENT DETAILS", margin, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60);
  payLines.forEach((line, i) => doc.text(line, margin, y + 14 + i * 11));

  // --- Footer ---
  y = doc.internal.pageSize.getHeight() - 80;
  doc.setFillColor(20, 83, 45);
  doc.rect(0, y, pageW, 80, "F");
  
  doc.setFontSize(14);
  doc.setTextColor(255);
  doc.setFont("helvetica", "bold");
  doc.text("Thank You! ❤️", margin, y + 30);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Healthy choices, happy life.", margin, y + 45);

  doc.setFontSize(8);
  doc.text("Follow us for offers & updates", pageW / 2, y + 25, { align: "center" });
  doc.text("@veggiedoor", pageW / 2, y + 40, { align: "center" });

  // QR Code for tracking the order
  if (qrImage) {
    doc.addImage(qrImage, pageW - margin - 60, y + 5, 60, 60);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(255);
    doc.text("Scan to track order", pageW - margin - 65, y + 25, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(config.brand_website || "www.veggiedoor.com", pageW - margin - 65, y + 35, { align: "right" });
  }

  if (outputType === "base64") {
    return doc.output("datauristring").split(",")[1];
  }

  if (outputType === "print") {
    const url = doc.output("bloburl") as unknown as string;
    const w = window.open(url, "_blank");
    if (w) w.addEventListener("load", () => w.print(), { once: true });
    return;
  }

  const label = order.invoice_number || order.order_number;
  doc.save(`VeggieDoor-Invoice-${label}.pdf`);
}

/** Legacy alias */
export const downloadDbInvoice = generateDbInvoice;
