import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useMemo, Suspense, lazy } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { 
  Truck, 
  MapPin, 
  Navigation, 
  CheckCircle2, 
  Package, 
  User, 
  LogOut, 
  Power,
  Clock,
  ExternalLink,
  Wallet,
  Check,
  IndianRupee,
  Map as MapIcon,
  Bell
} from "lucide-react";
import { requestNotificationPermission } from "@/lib/notifications.functions";

import { toast } from "sonner";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { 
  getRiderProfile, 
  setRiderOnlineStatus, 
  getAssignedOrders,
  updateOrderStatusRider,
  getRiderOrderHistory,
  getRiderWallet,
  getRiderWithdrawals,
  requestWithdrawal,
  getOnboardingStatus
} from "@/lib/rider.functions";
import { useRiderLocation } from "@/hooks/use-rider-location";
import { formatINR } from "@/lib/veggie-data";

// Lazy load map to avoid SSR issues
const RiderLiveMap = lazy(() => import("@/components/rider/RiderLiveMap"));


export const Route = createFileRoute("/rider/dashboard")({
  component: RiderDashboardPage,
  head: () => ({
    meta: [
      { title: "Rider Dashboard · VeggieDoor" },
      { name: "robots", content: "noindex, nofollow" }
    ],
  }),
});

function RiderDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const getProfile = useServerFn(getRiderProfile);
  const setOnline = useServerFn(setRiderOnlineStatus);
  const getOrders = useServerFn(getAssignedOrders);
  const updateStatus = useServerFn(updateOrderStatusRider);
  const getHistory = useServerFn(getRiderOrderHistory);
  const getWallet = useServerFn(getRiderWallet);
  const getWithdrawals = useServerFn(getRiderWithdrawals);
  const sendWithdrawalRequest = useServerFn(requestWithdrawal);
  const getOnboarding = useServerFn(getOnboardingStatus);

  const { data: status, isLoading: statusLoading } = useQuery({
    queryKey: ["rider-onboarding-status", user?.id],
    queryFn: () => getOnboarding(),
    enabled: !!user,
  });

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["rider-profile", user?.id],
    queryFn: () => getProfile(),
    enabled: !!user,
  });

  const { data: orders, isLoading: ordersLoading } = useQuery({
    queryKey: ["rider-orders", user?.id],
    queryFn: () => getOrders(),
    enabled: !!user,
    refetchInterval: 10000, 
  });

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ["rider-history", user?.id],
    queryFn: () => getHistory(),
    enabled: !!user,
  });

  const { data: wallet } = useQuery({
    queryKey: ["rider-wallet", user?.id],
    queryFn: () => getWallet(),
    enabled: !!user,
  });

  const { data: withdrawals } = useQuery({
    queryKey: ["rider-withdrawals", user?.id],
    queryFn: () => getWithdrawals(),
    enabled: !!user,
  });

  // Start location tracking if online
  const isOnline = profile?.is_online ?? false;
  const coords = useRiderLocation(isOnline);

  const getPayoutHistory = useServerFn(async () => {
    return withdrawals || [];
  });


  useEffect(() => {
    if (!statusLoading && status && !status.onboarding_completed) {
      navigate({ to: "/rider/onboarding" as any });
    }
  }, [status, statusLoading, navigate]);
  
  // Real-time notification listener
  useEffect(() => {
    if (!user) return;
    
    requestNotificationPermission();

    const channel = supabase
      .channel(`rider-alerts-${user.id}`)
      .on("broadcast", { event: "new-order" }, (payload) => {
        const { title, body } = payload.payload;
        
        // Browser Notification
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(title, { body, icon: "/favicon.png" });
        }
        
        // In-app Toast
        toast.info(title, {
          description: body,
          duration: 10000,
          action: {
            label: "View",
            onClick: () => queryClient.invalidateQueries({ queryKey: ["rider-orders"] })
          }
        });
        
        queryClient.invalidateQueries({ queryKey: ["rider-orders"] });
      })
      .subscribe();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, queryClient]);

  const toggleStatus = useMutation({
    mutationFn: (online: boolean) => setOnline({ data: { isOnline: online } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rider-profile"] });
      toast.success(isOnline ? "You are now offline" : "You are now online and ready for deliveries!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const updateOrder = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string, status: string }) => 
      updateStatus({ data: { orderId, status } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rider-orders"] });
      toast.success("Order status updated");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const withdrawalMutation = useMutation({
    mutationFn: (amount: number) => sendWithdrawalRequest({ data: { amount } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rider-wallet"] });
      queryClient.invalidateQueries({ queryKey: ["rider-withdrawals"] });
      toast.success("Withdrawal request submitted");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const handleLogout = async () => {
    if (isOnline) {
      await toggleStatus.mutateAsync(false);
    }
    
    const { userId } = await (async () => {
      const { data } = await supabase.auth.getUser();
      return { userId: data.user?.id };
    })();

    if (userId) {
      await supabase.from("rider_logs").insert({
        rider_id: userId,
        action: 'logout',
        metadata: { timestamp: new Date().toISOString() }
      });
    }

    await supabase.auth.signOut();
    navigate({ to: "/rider/login" as any });
  };

  if (profileLoading || statusLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
        <Truck className="size-12 text-primary animate-bounce mb-4" />
        <p className="text-muted-foreground font-medium">Loading your portal...</p>
      </div>
    );
  }

  const activeOrders = orders?.filter(o => o.status !== 'delivered' && o.status !== 'cancelled') || [];
  const outForDelivery = activeOrders.filter(o => o.status === 'out_for_delivery');


  return (
    <>
      <div className="w-full px-4 py-8 pb-32">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="size-12 rounded-2xl bg-primary/10 text-primary grid place-items-center font-bold text-lg ring-1 ring-primary/20">
              {profile?.name?.[0] || 'R'}
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">{profile?.name || 'Rider'}</h1>
              <p className="text-xs text-muted-foreground">Delivery Partner</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => navigate({ to: "/rider/profile" as any })}
              className="p-2.5 rounded-2xl bg-card border border-border/60 text-muted-foreground hover:text-primary transition-colors"
              title="Edit Profile"
            >
              <User className="size-5" />
            </button>
            <button 
              onClick={handleLogout}
              className="p-2.5 rounded-2xl bg-card border border-border/60 text-muted-foreground hover:text-red-600 transition-colors"
              title="Logout"
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </div>

        {/* Status Card */}
        <div className="bg-card rounded-3xl border border-border/60 p-6 shadow-sm mb-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className={`size-3 rounded-full ${isOnline ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-300'}`} />
              <span className="font-bold text-sm">{isOnline ? 'Online' : 'Offline'}</span>
            </div>
            <button
              onClick={() => toggleStatus.mutate(!isOnline)}
              disabled={toggleStatus.isPending}
              className={`px-5 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-2 ${
                isOnline 
                  ? 'bg-red-500 text-white shadow-lg shadow-red-500/20' 
                  : 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
              }`}
            >
              <Power className="size-3.5" />
              {isOnline ? 'Go Offline' : 'Go Online'}
            </button>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="p-4 rounded-2xl bg-muted/50 border border-border/40">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Active</p>
              <p className="text-2xl font-serif">{activeOrders.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-muted/50 border border-border/40">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Lifetime Earnings</p>
              <p className="text-2xl font-serif text-emerald-600">
                {formatINR((wallet as any)?.total_withdrawn ? ((wallet?.balance || 0) + Number((wallet as any).total_withdrawn)) : (history?.reduce((acc, o) => acc + (Number(o.rider_commission) || 0), 0) || 0))}
              </p>
            </div>
          </div>
          
          <div className="mt-4 p-5 rounded-2xl bg-primary/5 border border-primary/10 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Available to Withdraw</p>
                <p className="text-2xl font-serif text-primary">
                  {formatINR(wallet?.balance || 0)}
                </p>
              </div>
              <button
                onClick={() => {
                  if (wallet?.balance && wallet.balance > 0) {
                    withdrawalMutation.mutate(wallet.balance);
                  }
                }}
                disabled={withdrawalMutation.isPending || !wallet?.balance || wallet.balance <= 0}
                className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 disabled:opacity-50 transition-all"
              >
                Withdraw Funds
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-primary/10">
              <div>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Pending Earnings</p>
                <p className="text-sm font-bold text-amber-600">{formatINR((wallet as any)?.pending_earnings || 0)}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Total Withdrawn</p>
                <p className="text-sm font-bold text-emerald-600">{formatINR((wallet as any)?.total_withdrawn || 0)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Live Delivery Map */}
        {activeOrders.length > 0 && (
          <div className="mb-8">
            <h2 className="font-bold text-sm uppercase tracking-wider text-muted-foreground mb-4 px-2 flex items-center gap-2">
              <MapIcon className="size-4" />
              Live Delivery Track
            </h2>
            <div className="relative h-[300px] w-full rounded-3xl overflow-hidden border border-border/60 shadow-lg bg-muted/20">
              <Suspense fallback={
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <Navigation className="size-8 text-primary/30 animate-pulse" />
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Loading Map...</p>
                </div>
              }>
                <RiderLiveMap 
                  activeOrders={activeOrders} 
                  riderCoords={coords} 
                  isOnline={isOnline}
                />
              </Suspense>
              
              <div className="absolute bottom-4 left-4 right-4 p-3 bg-white/90 backdrop-blur rounded-2xl border border-border/40 shadow-sm flex items-center gap-3 z-[1000]">
                <div className="size-8 rounded-xl bg-primary/10 text-primary grid place-items-center">
                  <Truck className="size-4" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-primary uppercase tracking-wider">
                    {coords ? 'Live Tracking Active' : 'Waiting for GPS...'}
                  </p>
                  <p className="text-xs font-medium">Broadcast to {activeOrders.length} customers</p>
                </div>
              </div>
            </div>
          </div>
        )}



        {/* Orders List */}
        <div className="space-y-4 mb-8">
          <div className="flex items-center justify-between px-2">
            <h2 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">
              Assigned Orders
            </h2>
            <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-bold">
              {activeOrders.length} ACTIVE
            </span>
          </div>

          {activeOrders.length === 0 ? (
            <div className="py-16 text-center bg-card rounded-3xl border border-border/60 shadow-sm border-dashed">
              <Truck className="size-10 mx-auto mb-3 opacity-20" />
              <p className="text-sm text-muted-foreground">Waiting for new orders...</p>
            </div>
          ) : (
            activeOrders.map(order => (
              <div key={order.id} className="bg-card rounded-3xl border border-border/60 p-5 shadow-sm space-y-4 transition-all hover:ring-1 hover:ring-primary/20">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-primary">#{order.order_number}</span>
                      <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest ${
                        order.status === 'out_for_delivery' ? 'bg-amber-100 text-amber-700' : 'bg-primary/10 text-primary'
                      }`}>
                        {order.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="size-3" />
                      <span>Placed {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatINR(order.total)}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{order.payment_status}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-muted/50 border border-border/40">
                  <MapPin className="size-4 text-primary mt-0.5" />
                  <div>
                    <p className="text-xs font-bold">{(order.address_snapshot as any)?.recipient_name}</p>
                    <p className="text-[10px] text-muted-foreground leading-relaxed mt-0.5">
                      {(order.address_snapshot as any)?.line1}, {(order.address_snapshot as any)?.city}
                      <br />
                      Pincode: {(order.address_snapshot as any)?.pincode}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  {order.status !== 'out_for_delivery' ? (
                    <button
                      disabled
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-primary/20 py-2.5 text-xs font-bold text-primary-foreground/50 cursor-not-allowed transition-all"
                    >
                      <Navigation className="size-3.5" />
                      Start Delivery
                    </button>
                  ) : (
                    <button
                      disabled
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500/20 py-2.5 text-xs font-bold text-white/50 cursor-not-allowed transition-all"
                    >
                      <CheckCircle2 className="size-3.5" />
                      Mark Delivered
                    </button>
                  )}
                  <a 
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${(order.address_snapshot as any)?.line1}, ${(order.address_snapshot as any)?.city}, ${(order.address_snapshot as any)?.pincode}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-full border border-border/60 text-muted-foreground hover:text-primary transition-colors"
                  >
                    <ExternalLink className="size-4" />
                  </a>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Order History */}
        <div className="space-y-4 mb-8">
          <div className="flex items-center justify-between px-2">
            <h2 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">
              Past Deliveries
            </h2>
            <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full font-bold">
              {history?.length || 0} COMPLETED
            </span>
          </div>

          {history?.length === 0 ? (
            <div className="py-12 text-center bg-card/50 rounded-3xl border border-border/40 border-dashed">
              <p className="text-xs text-muted-foreground">No past deliveries found</p>
            </div>
          ) : (
            history?.map(order => (
              <div key={order.id} className="bg-card/60 rounded-3xl border border-border/40 p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs">#{order.order_number}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(order.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {(order.address_snapshot as any)?.recipient_name}
                    </p>
                    <p className="text-[10px] font-bold text-emerald-600 mt-1">
                      Commission: {formatINR(order.rider_commission || 0)}
                    </p>
                  </div>
                  <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full text-emerald-700 bg-emerald-100">
                    <CheckCircle2 className="size-3" />
                    DELIVERED
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Withdrawals History */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2">
            <h2 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">
              Payout History
            </h2>
          </div>

          {(!withdrawals || withdrawals.length === 0) ? (
            <div className="py-12 text-center bg-card/50 rounded-3xl border border-border/40 border-dashed">
              <p className="text-xs text-muted-foreground">No payouts found</p>
            </div>
          ) : (
            withdrawals.map(request => (
              <div key={`withdrawal-${request.id}`} className="bg-card rounded-3xl border border-border/60 p-4 shadow-sm flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`size-8 rounded-full grid place-items-center ${
                      request.status === 'completed' ? 'bg-emerald-100 text-emerald-600' : 
                      request.status === 'failed' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
                    }`}>
                      <Wallet className="size-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">
                        {request.status === 'completed' ? 'Payout Success' : 
                         request.status === 'failed' ? 'Payout Failed' : 'Withdrawal Request'}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {request.created_at ? new Date(request.created_at).toLocaleString() : 'Pending'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{formatINR(request.amount)}</p>
                    <span className={`text-[9px] font-bold uppercase tracking-widest ${
                      request.status === 'completed' ? 'text-emerald-600' : 
                      request.status === 'failed' ? 'text-red-600' : 'text-amber-600'
                    }`}>
                      {request.status || 'pending'}
                    </span>
                  </div>
                </div>
                
                {request.status === 'completed' && request.payout_date && (
                  <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[9px] text-muted-foreground uppercase tracking-wider font-bold">
                    <span>Paid on {new Date(request.payout_date).toLocaleDateString()}</span>
                    <span>Ref: {request.external_payout_id?.slice(0, 10)}</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="space-y-4 pb-12">
          <div className="flex items-center justify-between px-2">
            <h2 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">
              Earnings History
            </h2>
          </div>

          <div className="bg-card rounded-3xl border border-border/60 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Lifetime Earnings</p>
                <p className="text-3xl font-serif text-emerald-600">
                  {formatINR(history?.reduce((acc, o) => acc + (Number(o.rider_commission) || 0), 0) || 0)}
                </p>
              </div>
              <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 grid place-items-center">
                <IndianRupee className="size-6" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs py-2 border-b border-border/40">
                <span className="text-muted-foreground">Orders Delivered</span>
                <span className="font-bold">{history?.length || 0}</span>
              </div>
              <div className="flex items-center justify-between text-xs py-2 border-b border-border/40">
                <span className="text-muted-foreground">Average per Order</span>
                <span className="font-bold">
                  {formatINR(history?.length ? Math.round((history.reduce((acc, o) => acc + (Number(o.rider_commission) || 0), 0) || 0) / history.length) : 0)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs py-2">
                <span className="text-muted-foreground">Payment Success Rate</span>
                <span className="font-bold text-emerald-600">
                  {history?.length ? Math.round((history.filter(o => o.rider_payment_status === 'paid').length / history.length) * 100) : 0}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      
      {/* Floating GPS Indicator */}
      {isOnline && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-900/90 text-white text-[10px] font-bold flex items-center gap-2 backdrop-blur shadow-xl border border-white/10">
          <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
          GPS TRACKING ACTIVE
        </div>
      )}
    </>
  );
}
