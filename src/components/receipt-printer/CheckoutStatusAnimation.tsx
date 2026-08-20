"use client";

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, Printer, CheckCircle2, House, ArrowRight } from "lucide-react";
import { ReceiptPrinter, type ReceiptPrinterStage } from "./index";
import { Logo } from "@/components/veggie/Logo";
import { formatINR, getProduct } from "@/lib/veggie-data";
import { downloadDbInvoice, type DbOrder, type DbOrderItem } from "@/lib/receipt-db";
import { toast } from "sonner";
import { motion } from "framer-motion";

export function CheckoutStatusAnimation({ 
  order, 
  items 
}: { 
  order: any; 
  items: any[] 
}) {
  const [stage, setStage] = useState<ReceiptPrinterStage>("processing");

  useEffect(() => {
    // Stage transition: processing -> printing -> complete
    const t1 = setTimeout(() => setStage("printing"), 1500);
    const t2 = setTimeout(() => setStage("complete"), 4500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  async function handleDownload() {
    try {
      await downloadDbInvoice(
        order as unknown as DbOrder,
        items as unknown as DbOrderItem[],
        (slug) => getProduct(slug)?.name ?? slug,
        "save"
      );
    } catch (e) {
      toast.error("Could not generate receipt");
    }
  }

  const subtotal = Number(order.subtotal ?? 0);
  const total = Number(order.total ?? 0);
  const discount = Number(order.discount ?? 0);
  const fee = Number(order.delivery_fee ?? 0);

  return (
    <div className="w-full max-w-sm mx-auto">
      <ReceiptPrinter.Root stage={stage}>
        <ReceiptPrinter.Machine>
          <ReceiptPrinter.Header>
            <Logo compact className="h-8" />
            <Link 
              to="/" 
              className="grid size-8 place-items-center rounded-full bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
            >
              <House className="size-4" />
            </Link>
          </ReceiptPrinter.Header>

          <ReceiptPrinter.Screen>
            <div className="space-y-1">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Order ID</p>
                  <p className="text-xs font-mono font-semibold">{order.order_number}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Total</p>
                  <p className="text-sm font-bold text-primary">{formatINR(total)}</p>
                </div>
              </div>
              
              <div className="pt-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Items</p>
                <div className="flex -space-x-2 mt-1 px-0.5">
                  {items.slice(0, 5).map((it, idx) => {
                    const p = getProduct(it.product_slug);
                    return (
                      <div 
                        key={it.id} 
                        className="size-6 rounded-full border border-background bg-muted overflow-hidden ring-1 ring-border/20"
                        style={{ zIndex: 10 - idx }}
                      >
                        <img src={p?.image || ""} alt="" className="size-full object-cover" />
                      </div>
                    );
                  })}
                  {items.length > 5 && (
                    <div className="size-6 rounded-full border border-background bg-muted flex items-center justify-center text-[8px] font-bold z-0">
                      +{items.length - 5}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </ReceiptPrinter.Screen>

          <ReceiptPrinter.Status />
        </ReceiptPrinter.Machine>

        <ReceiptPrinter.Output>
          <ReceiptPrinter.Paper>
            <div className="text-center pb-4 border-b border-dashed border-black/10">
              <div className="flex justify-center mb-2">
                <Logo compact className="h-6 filter grayscale brightness-0" />
              </div>
              <p className="text-[10px] font-mono uppercase tracking-widest opacity-60">Official Receipt</p>
              <p className="text-[10px] font-mono opacity-60">#{order.order_number}</p>
            </div>

            <div className="py-4 space-y-2">
              {items.map((it) => (
                <div key={it.id} className="flex justify-between items-start text-[11px] font-mono leading-tight">
                  <span className="flex-1 pr-4">{it.product_name || it.product_slug} x{it.quantity}</span>
                  <span className="shrink-0">{formatINR(Number(it.line_total ?? 0))}</span>
                </div>
              ))}
            </div>

            <div className="py-3 border-t border-dashed border-black/10 space-y-1">
              <div className="flex justify-between text-[11px] font-mono opacity-70">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              {fee > 0 && (
                <div className="flex justify-between text-[11px] font-mono opacity-70">
                  <span>Delivery</span>
                  <span>{formatINR(fee)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-[11px] font-mono text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-bold font-mono pt-1">
                <span>TOTAL</span>
                <span>{formatINR(total)}</span>
              </div>
            </div>

            <div className="pt-4 text-center space-y-2">
              <p className="text-[10px] font-mono italic opacity-60 leading-tight">
                Thanks for ordering from VeggieDoor! Your fresh picks are on the way.
              </p>
              <div className="flex justify-center pt-2">
                <div className="p-1 border border-black/10 rounded-sm">
                   {/* Minimal QR representation */}
                   <div className="size-12 bg-black/5 flex flex-wrap gap-[2px] p-[2px]">
                      {Array.from({length: 16}).map((_, i) => (
                        <div key={i} className={`size-[10px] ${Math.random() > 0.5 ? 'bg-black/40' : 'bg-transparent'}`} />
                      ))}
                   </div>
                </div>
              </div>
            </div>
          </ReceiptPrinter.Paper>
        </ReceiptPrinter.Output>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={stage === "complete" ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
          className="mt-6 flex flex-col gap-2"
        >
          <button
            onClick={handleDownload}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            <Download className="size-4" /> Download PDF Receipt
          </button>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/account/orders/$id"
              params={{ id: order.id }}
              search={{ page: 1, q: "", tab: "active" } as any}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted transition-colors"
            >
              Order Details
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted transition-colors"
            >
              Back Home <ArrowRight className="size-3" />
            </Link>
          </div>
        </motion.div>
      </ReceiptPrinter.Root>
    </div>
  );
}
