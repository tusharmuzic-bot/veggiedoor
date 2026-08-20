import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Mail, Phone, MapPin, Calendar, User, History } from "lucide-react";
import { getAdminCustomerDetail } from "@/lib/admin-customers.functions";
import { formatINR } from "@/lib/veggie-data";
import { GlassPanel, SectionHeading } from "../veggie/AccountShell";
import { Link } from "@tanstack/react-router";

interface CustomerQuickViewProps {
  customerId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function CustomerQuickView({ customerId, isOpen, onClose }: CustomerQuickViewProps) {
  const fetchDetail = useServerFn(getAdminCustomerDetail);
  
  const { data: c, isLoading } = useQuery({
    queryKey: ["admin-customer-detail", customerId],
    enabled: !!customerId && isOpen,
    queryFn: () => fetchDetail({ data: { userId: customerId! } }),
  });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2rem] border-border/40 p-6 scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Customer Details</DialogTitle>
        </DialogHeader>

        {isLoading || !c ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-6">
            <GlassPanel className="p-6">
              <div className="flex items-start gap-4">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <User className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-serif text-2xl">{c.name ?? "Customer"}</h2>
                  <div className="mt-2 grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
                    <span className="inline-flex items-center gap-2"><Mail className="size-3.5" /> {c.email ?? "—"}</span>
                    <span className="inline-flex items-center gap-2"><Phone className="size-3.5" /> {c.phone ?? "—"}</span>
                    <span className="inline-flex items-center gap-2"><Calendar className="size-3.5" /> Joined {new Date(c.created_at || "").toLocaleDateString()}</span>
                    <span className="font-mono text-[11px] sm:col-span-2">ID {c.id}</span>
                  </div>
                </div>
              </div>
            </GlassPanel>

            <div className="grid gap-3 sm:grid-cols-4">
              <GlassPanel className="p-4"><p className="text-[10px] font-bold uppercase text-muted-foreground">Orders</p><p className="text-lg font-bold">{c.stats.orders}</p></GlassPanel>
              <GlassPanel className="p-4"><p className="text-[10px] font-bold uppercase text-muted-foreground">Spent</p><p className="text-lg font-bold">{formatINR(c.stats.spend)}</p></GlassPanel>
              <GlassPanel className="p-4"><p className="text-[10px] font-bold uppercase text-muted-foreground">Avg Order</p><p className="text-lg font-bold">{formatINR(c.stats.avgOrder)}</p></GlassPanel>
              <GlassPanel className="p-4"><p className="text-[10px] font-bold uppercase text-muted-foreground">Active</p><p className="text-lg font-bold">{c.stats.active}</p></GlassPanel>
            </div>

            <GlassPanel>
              <SectionHeading title="Order History" />
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-[10px] uppercase text-muted-foreground">
                    <tr><th className="py-2 text-left">Order</th><th className="py-2 text-left">Date</th><th className="py-2 text-left">Total</th><th className="py-2 text-left">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {c.history.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 font-semibold">{o.order_number}</td>
                        <td className="py-3">{new Date(o.created_at).toLocaleDateString()}</td>
                        <td className="py-3">{formatINR(Number(o.total ?? 0))}</td>
                        <td className="py-3 uppercase text-[10px] font-bold">{o.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassPanel>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}