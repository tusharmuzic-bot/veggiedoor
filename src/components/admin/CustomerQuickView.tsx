import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Mail, Phone, Calendar, User, ExternalLink } from "lucide-react";
import { getAdminCustomerDetail } from "@/lib/admin-customers.functions";
import { formatINR } from "@/lib/veggie-data";
import { GlassPanel, SectionHeading } from "../veggie/AccountShell";
import { Skeleton } from "@/components/ui/skeleton";

interface CustomerQuickViewProps {
  customerId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function CustomerQuickView({ customerId, isOpen, onClose }: CustomerQuickViewProps) {
  const navigate = useNavigate();
  const search = useSearch({ strict: false });
  const qc = useQueryClient();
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
          <div className="space-y-6">
            <GlassPanel className="p-6">
              <div className="flex items-start gap-4">
                <Skeleton className="size-12 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-8 w-48" />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                </div>
              </div>
            </GlassPanel>
            <div className="grid gap-3 sm:grid-cols-4">
              {[...Array(4)].map((_, i) => (
                <GlassPanel key={i} className="p-4">
                  <Skeleton className="h-3 w-12 mb-2" />
                  <Skeleton className="h-6 w-16" />
                </GlassPanel>
              ))}
            </div>
            <GlassPanel className="p-6">
              <Skeleton className="h-6 w-32 mb-4" />
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex justify-between py-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            </GlassPanel>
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
                      <tr 
                        key={o.id}
                        className="cursor-pointer hover:bg-muted/30 transition-colors"
                        onClick={() => {
                          navigate({
                            search: { ...search, orderId: o.id } as any,
                          });
                        }}
                        onMouseEnter={() => {
                          qc.prefetchQuery({
                            queryKey: ["admin-order-detail", o.id],
                            staleTime: 1000 * 60 * 5,
                          });
                        }}
                      >
                        <td className="py-3 font-semibold flex items-center gap-2">
                          {o.order_number}
                          <ExternalLink className="size-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </td>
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