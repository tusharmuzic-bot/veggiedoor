import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { 
  Truck, 
  Clock, 
  Timer, 
  BadgePercent, 
  Plus, 
  Trash2, 
  Save, 
  AlertCircle,
  CheckCircle2,
  Calendar,
  UserCheck,
  UserMinus,
  MapPin,
  Navigation,
  Navigation2,
  UserPlus,
  ClipboardList,
  IndianRupee,
  Search,
  Check,
  DollarSign,
  Wallet,
  ShieldCheck,
  ShieldAlert,
  History,
  Lock,
  Eye,
  Landmark,
  AlertTriangle,
  CreditCard,
  RefreshCcw,
  Loader2,
  Briefcase,
  ExternalLink
} from "lucide-react";

import { toast } from "sonner";
import { 
  getAllRiderEarnings, 
  updateWithdrawalStatusAdmin, 
  getAllRidersAdmin, 
  getRiderDetailedLogs, 
  adminRequestWithdrawal,
  getRiderBankDetailsAdmin,
  verifyRiderBankAdmin,
  signupRider,
  triggerTestPayout
} from "@/lib/rider.functions";

import { 
  getAdminRefunds, 
  updateRefundStatus, 
  getAdminDisputes, 
  updateDisputeStatus 
} from "@/lib/disputes.functions";

import {
  adminListRiderKyc,
  adminSaveRiderKycDoc,
  adminReviewKycDoc,
  adminSetRiderApproval,
  RiderKycDoc
} from "@/lib/rider-kyc.functions";

import { getPrivacyAuditData } from "@/lib/admin.functions";
import { PaymentProviders } from "@/components/admin/PaymentProviders";
import { sendRiderNotification } from "@/lib/notifications.functions";
import { listRiderApplications, approveRiderApplication } from "@/lib/recruitment.functions";


import { formatINR } from "@/lib/veggie-data";

export const Route = createFileRoute("/admin/logistics")({
  component: LogisticsManagementPage,
  head: () => ({
    meta: [
      { title: "Logistics & Operations · Admin" },
      { name: "robots", content: "noindex, nofollow" }
    ],
  }),
});

function LogisticsManagementPage() {
  const [activeTab, setActiveTab] = useState<'hours' | 'slots' | 'riders' | 'pricing' | 'tracking' | 'assignment' | 'logs' | 'earnings' | 'directory' | 'privacy' | 'payout-config' | 'refunds' | 'disputes' | 'kyc' | 'recruitment'>('tracking');
  const [showAddRider, setShowAddRider] = useState(false);
  const [riderForm, setRiderForm] = useState({ name: "", email: "", phone: "", password: "" });
  
  const qc = useQueryClient();
  const signupRiderFn = useServerFn(signupRider);
  const riderMutation = useMutation({
    mutationFn: (data: typeof riderForm) => signupRiderFn({ data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['riders'] });
      qc.invalidateQueries({ queryKey: ['riders-tracking'] });
      toast.success("Rider registered successfully");
      setShowAddRider(false);
    },
    onError: (e: Error) => toast.error(e.message)
  });
  useEffect(() => {
    const handler = () => setShowAddRider(true);
    window.addEventListener('open-rider-signup', handler);
    return () => window.removeEventListener('open-rider-signup', handler);
  }, []);


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Logistics & Operations</h1>
          <p className="text-sm text-muted-foreground">
            Manage shop hours, delivery schedules, rider availability, and dynamic pricing.
          </p>
          <div className="flex items-center gap-2 mt-2">
            <button
              id="add-rider-btn"
              onClick={() => setShowAddRider(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-full text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-90 transition-all"
            >
              <UserPlus className="size-4" /> Add Rider
            </button>
          </div>
        </div>

      </div>

      <div className="flex -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar gap-2 border-b border-border/60 pb-1">
        <TabButton 
          active={activeTab === 'hours'} 
          onClick={() => setActiveTab('hours')} 
          icon={Clock} 
          label="Hours" 
        />
        <TabButton 
          active={activeTab === 'slots'} 
          onClick={() => setActiveTab('slots')} 
          icon={Calendar} 
          label="Slots" 
        />
        <TabButton 
          active={activeTab === 'riders'} 
          onClick={() => setActiveTab('riders')} 
          icon={Truck} 
          label="Fleet" 
        />
        <TabButton 
          active={activeTab === 'pricing'} 
          onClick={() => setActiveTab('pricing')} 
          icon={BadgePercent} 
          label="Pricing" 
        />
        <TabButton 
          active={activeTab === 'tracking'} 
          onClick={() => setActiveTab('tracking')} 
          icon={Navigation} 
          label="Tracking" 
        />
        <TabButton 
          active={activeTab === 'assignment'} 
          onClick={() => setActiveTab('assignment')} 
          icon={ClipboardList} 
          label="Assign" 
        />
        <TabButton 
          active={activeTab === 'logs'} 
          onClick={() => setActiveTab('logs')} 
          icon={Clock} 
          label="Logs" 
        />
        <TabButton 
          active={activeTab === 'earnings'} 
          onClick={() => setActiveTab('earnings')} 
          icon={IndianRupee} 
          label="Earnings" 
        />
        <TabButton 
          active={activeTab === 'directory'} 
          onClick={() => setActiveTab('directory')} 
          icon={UserCheck} 
          label="Directory" 
        />
        <TabButton 
          active={activeTab === 'privacy'} 
          onClick={() => setActiveTab('privacy')} 
          icon={ShieldCheck} 
          label="Audit" 
        />
        <TabButton 
          active={activeTab === 'payout-config'} 
          onClick={() => setActiveTab('payout-config')} 
          icon={CreditCard} 
          label="Payouts" 
        />
        <TabButton 
          active={activeTab === 'refunds'} 
          onClick={() => setActiveTab('refunds')} 
          icon={RefreshCcw} 
          label="Refunds" 
        />
        <TabButton 
          active={activeTab === 'disputes'} 
          onClick={() => setActiveTab('disputes')} 
          icon={AlertTriangle} 
          label="Disputes" 
        />
        <TabButton 
          active={activeTab === 'kyc'} 
          onClick={() => setActiveTab('kyc')} 
          icon={ShieldCheck} 
          label="Onboarding/KYC" 
        />
        <TabButton 
          active={activeTab === 'recruitment'} 
          onClick={() => setActiveTab('recruitment')} 
          icon={Briefcase} 
          label="Recruitment" 
        />

      </div>


      <div className="mt-6">
        {activeTab === 'hours' && <ShopHoursManager />}
        {activeTab === 'slots' && <DeliverySlotsManager />}
        {activeTab === 'riders' && <RiderFleetManager />}
        {activeTab === 'pricing' && <DynamicPricingManager />}
        {activeTab === 'tracking' && <RiderTrackingPanel />}
        {activeTab === 'assignment' && <OrderAssignmentManager />}
        {activeTab === 'logs' && <RiderLogsPanel />}
        {activeTab === 'earnings' && <RiderEarningsPanel />}
        {activeTab === 'directory' && <RiderDirectoryPanel />}
        {activeTab === 'privacy' && <PrivacyAuditPanel />}
        {activeTab === 'payout-config' && <PaymentProviders />}
        {activeTab === 'refunds' && <RefundsManager />}
        {activeTab === 'disputes' && <DisputesManager />}
        {activeTab === 'kyc' && <RiderKycManager />}
        {activeTab === 'recruitment' && <RiderRecruitmentTab />}

      </div>

      {showAddRider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-card border border-border p-6 shadow-2xl">
            <h3 className="text-lg font-bold mb-4">Register New Rider</h3>
            <div className="space-y-4">
              <input placeholder="Full Name" className="w-full p-2 border rounded-xl" onChange={(e) => setRiderForm(p => ({ ...p, name: e.target.value }))} />
              <input placeholder="Email" type="email" className="w-full p-2 border rounded-xl" onChange={(e) => setRiderForm(p => ({ ...p, email: e.target.value }))} />
              <input placeholder="Phone" type="tel" className="w-full p-2 border rounded-xl" onChange={(e) => setRiderForm(p => ({ ...p, phone: e.target.value }))} />
              <input placeholder="Password" type="password" className="w-full p-2 border rounded-xl" onChange={(e) => setRiderForm(p => ({ ...p, password: e.target.value }))} />
              <div className="flex gap-2 pt-2">
                <button onClick={() => setShowAddRider(false)} className="flex-1 py-2 border rounded-full font-bold">Cancel</button>
                <button 
                  onClick={() => riderMutation.mutate(riderForm)} 
                  disabled={riderMutation.isPending}
                  className="flex-1 py-2 bg-primary text-white rounded-full font-bold flex items-center justify-center gap-2"
                >
                  {riderMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Register
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


    </div>
  );
}

function PrivacyAuditPanel() {
  const fetchAuditData = useServerFn(getPrivacyAuditData);
  const { data, isLoading } = useQuery({
    queryKey: ['privacy-audit'],
    queryFn: () => fetchAuditData()
  });

  if (isLoading) return <div className="animate-pulse space-y-6"><div className="h-64 bg-muted rounded-3xl" /><div className="h-64 bg-muted rounded-3xl" /></div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-4 flex gap-3">
        <ShieldAlert className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-bold text-amber-900 dark:text-amber-100">Sensitive Data Access Monitoring</h4>
          <p className="text-xs text-amber-700/80 dark:text-amber-300/60 leading-relaxed">
            This panel shows Row-Level Security (RLS) policies and access grants for rider financial data. 
            All administrator interactions with these tables are logged for compliance auditing.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {data?.tables.map((table: any) => (
          <div key={table.name} className="rounded-3xl border border-border/60 bg-card overflow-hidden shadow-sm">
            <div className="p-5 border-b border-border/40 bg-muted/30">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-bold flex items-center gap-2">
                  <Lock className="size-4 text-primary" />
                  {table.name}
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold uppercase tracking-wider">
                  RLS Enabled
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{table.description}</p>
            </div>
            
            <div className="p-5 space-y-4">
              <div>
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                  <ShieldCheck className="size-3" />
                  Security Policies
                </h4>
                <div className="space-y-3">
                  {table.policies.map((policy: any, idx: number) => (
                    <div key={idx} className="p-3 rounded-xl bg-muted/30 border border-border/40">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-foreground">{policy.name}</span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-foreground/5 font-mono">{policy.access}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {policy.roles.map((role: string, ridx: number) => (
                          <span key={ridx} className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 font-medium">
                            {role}
                          </span>
                        ))}
                      </div>
                      <div className="p-2 rounded bg-black/5 dark:bg-white/5 font-mono text-[9px] text-muted-foreground overflow-x-auto">
                        {policy.condition}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
                  <Eye className="size-3" />
                  Table Grants
                </h4>
                <div className="flex flex-wrap gap-2">
                  {table.grants.map((grant: string, idx: number) => (
                    <span key={idx} className="text-[10px] px-2 py-1 rounded-lg border border-border/60 bg-muted/20 text-foreground font-medium">
                      {grant}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-border/60 bg-card overflow-hidden shadow-sm">
        <div className="p-5 border-b border-border/40 bg-muted/30 flex items-center justify-between">
          <h3 className="font-bold flex items-center gap-2">
            <History className="size-4 text-primary" />
            Recent Administrative Access
          </h3>
          <button className="text-[10px] font-bold text-primary hover:underline uppercase tracking-wider">
            View Full Audit Log
          </button>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border/40 bg-muted/10">
                <th className="px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Timestamp</th>
                <th className="px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Administrator</th>
                <th className="px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Action</th>
                <th className="px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {data?.recentAccess.length ? data.recentAccess.map((log: any) => (
                <tr key={log.id} className="hover:bg-muted/10 transition-colors">
                  <td className="px-5 py-4 text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-5 py-4 text-xs font-medium text-foreground">
                    {log.actor}
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold uppercase">
                      {log.action.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-xs text-muted-foreground">
                    {log.entity}
                    {log.details?.id && (
                      <span className="ml-2 px-1 rounded bg-muted text-[9px] font-mono">
                        ID: {log.details.id.slice(0, 8)}...
                      </span>
                    )}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-sm text-muted-foreground italic">
                    No recent administrative access recorded for financial entities.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
        active 
          ? "border-primary text-primary" 
          : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
      }`}
    >
      <Icon className="size-4" />
      {label}
    </button>
  );
}

function ShopHoursManager() {
  const queryClient = useQueryClient();
  const { data: hours, isLoading } = useQuery({
    queryKey: ['shop-hours'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('shop_operating_hours')
        .select('*')
        .eq('key', 'general')
        .maybeSingle();
      if (error) throw error;
      return data;
    }
  });

  const mutation = useMutation({
    mutationFn: async (updated: any) => {
      const { error } = await (supabase as any)
        .from("shop_operating_hours")
        .update(updated)
        .eq("key", "general");
      if (error) throw error;
      
      // Audit log for the change
      const { data: user } = await supabase.auth.getUser();
      await (supabase as any).from("admin_activity_log").insert({
        action: "update_shop_hours",
        entity: "logistics",
        entity_id: "general",
        actor_id: user.user?.id,
        actor_email: user.user?.email,
        metadata: updated,
        route: window.location.pathname
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shop-hours"] });
      toast.success("Shop hours updated successfully");
    },
  });

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-32 bg-muted rounded-xl" /></div>;

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Clock className="size-5 text-primary" />
          Operating Status
        </h2>
        <div className="flex items-center gap-3">
          <span className={`text-sm font-medium ${hours?.is_open ? 'text-emerald-600' : 'text-red-600'}`}>
            {hours?.is_open ? 'SHOP IS OPEN' : 'SHOP IS CLOSED'}
          </span>
          <button
            onClick={() => mutation.mutate({ is_open: !hours?.is_open })}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
              hours?.is_open 
                ? 'bg-red-500 text-white hover:bg-red-600' 
                : 'bg-emerald-500 text-white hover:bg-emerald-600'
            }`}
          >
            {hours?.is_open ? 'Force Close Shop' : 'Open Shop Now'}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(hours?.weekly_schedule || {}).map(([day, schedule]: [string, any]) => (
          <div key={day} className="p-4 rounded-xl bg-muted/30 border border-border/40">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">{day}</span>
            <div className="text-sm font-semibold">
              {schedule.open} — {schedule.close}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-muted-foreground italic">
        * Weekly schedule changes are currently managed via database console. Only emergency status toggle is available in UI.
      </p>
    </div>
  );
}

function DeliverySlotsManager() {
  const queryClient = useQueryClient();
  const { data: slots, isLoading } = useQuery({
    queryKey: ['delivery-slots'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('delivery_slots')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data;
    }
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, is_active }: any) => {
      const { error } = await (supabase as any)
        .from("delivery_slots")
        .update({ is_active })
        .eq("id", id);
      if (error) throw error;

      const { data: user } = await supabase.auth.getUser();
      await (supabase as any).from("admin_activity_log").insert({
        action: is_active ? "enable_delivery_slot" : "disable_delivery_slot",
        entity: "delivery_slots",
        entity_id: id,
        actor_id: user.user?.id,
        actor_email: user.user?.email,
        route: window.location.pathname
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["delivery-slots"] }),
  });

  if (isLoading) return <div>Loading slots...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Calendar className="size-5 text-primary" />
          Active Delivery Windows
        </h2>
        <button className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-full text-sm font-semibold hover:opacity-90">
          <Plus className="size-4" /> Add Slot
        </button>
      </div>

      <div className="grid gap-4">
        {slots?.map((slot: any) => (
          <div key={slot.id} className="flex items-center justify-between p-4 rounded-2xl border border-border/60 bg-card shadow-sm">
            <div className="flex items-center gap-4">
              <div className={`size-3 rounded-full ${slot.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`} />
              <div>
                <p className="font-bold">{slot.label}</p>
                <p className="text-xs text-muted-foreground">{slot.start_time} - {slot.end_time} • Capacity: {slot.capacity} orders</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => toggleMutation.mutate({ id: slot.id, is_active: !slot.is_active })}
                className="px-3 py-1 text-xs border rounded-full hover:bg-muted"
              >
                {slot.is_active ? 'Disable' : 'Enable'}
              </button>
              <button className="p-2 text-muted-foreground hover:text-red-600">
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RiderFleetManager() {
  const { data: riders, isLoading } = useQuery({
    queryKey: ['riders'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('rider_availability')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    }
  });

  if (isLoading) return <div>Loading fleet status...</div>;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {riders?.map((rider: any) => (
          <div key={rider.id} className="p-5 rounded-2xl border border-border/60 bg-card shadow-sm">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-primary/10 grid place-items-center text-primary font-bold">
                  {rider.name[0]}
                </div>
                <div>
                  <h3 className="font-bold">{rider.name}</h3>
                  <p className="text-xs text-muted-foreground">{rider.phone || 'No phone'}</p>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                rider.is_online ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
              }`}>
                {rider.is_online ? 'Online' : 'Offline'}
              </span>
            </div>
            
            <div className="flex items-center justify-between text-xs pt-4 border-t border-border/40">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <AlertCircle className="size-3" />
                Status: <span className="text-foreground font-medium capitalize">{rider.status.replace('_', ' ')}</span>
              </div>
              <div className="flex gap-2">
                <button className="text-primary hover:underline">Edit</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {riders?.length === 0 && (
        <div className="p-12 text-center border-2 border-dashed border-border/60 rounded-3xl text-muted-foreground">
          <Truck className="size-12 mx-auto mb-4 opacity-20" />
          <p>No riders registered in the fleet yet.</p>
          <button 
            onClick={() => {
              // We need access to setShowAddRider here, but since it's in the parent, 
              // we'll trigger the registration flow. 
              // In this structure, we can just use a custom event or props, 
              // but for a quick fix we'll use a DOM click on the parent's button if it existed
              // Or better, we'll just re-read the component structure.
              const btn = document.getElementById('add-rider-btn');
              if (btn) btn.click();
              else window.dispatchEvent(new CustomEvent('open-rider-signup'));
            }}
            className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-full text-sm font-semibold"
          >
            Add First Rider
          </button>
        </div>
      )}

    </div>
  );
}

function DynamicPricingManager() {
  const { data: rules, isLoading } = useQuery({
    queryKey: ['pricing-rules'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('dynamic_pricing_rules')
        .select('*')
        .order('rule_type');
      if (error) throw error;
      return data;
    }
  });

  if (isLoading) return <div>Loading pricing rules...</div>;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 flex items-start gap-3">
        <AlertCircle className="size-5 text-red-600 mt-0.5" />
        <div>
          <h4 className="text-sm font-bold text-red-600">Surge Pricing Alert</h4>
          <p className="text-xs text-red-600/80">Dynamic rules directly affect checkout totals. Verify multipliers before enabling.</p>
        </div>
      </div>

      <div className="grid gap-4">
        {rules?.map((rule: any) => (
          <div key={rule.id} className="p-5 rounded-2xl border border-border/60 bg-card shadow-sm flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-bold">{rule.name}</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted font-mono uppercase">
                  {rule.rule_type}
                </span>
              </div>
              <div className="flex gap-4 text-xs text-muted-foreground">
                <span>Multiplier: <b className="text-foreground">{rule.multiplier}x</b></span>
                <span>Flat Fee: <b className="text-foreground">₹{rule.flat_fee}</b></span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                rule.is_active ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
              }`}>
                {rule.is_active ? 'ACTIVE' : 'INACTIVE'}
              </div>
              <button className="p-2 border rounded-xl hover:bg-muted transition-colors">
                <Save className="size-4" />
              </button>
            </div>
          </div>
        ))}

        {rules?.length === 0 && (
          <div className="p-12 text-center border-2 border-dashed border-border/60 rounded-3xl text-muted-foreground">
            <BadgePercent className="size-12 mx-auto mb-4 opacity-20" />
            <p>No dynamic pricing rules configured.</p>
            <button className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-full text-sm font-semibold">
              Create Rule
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RiderTrackingPanel() {
  const { data: riders, isLoading } = useQuery({
    queryKey: ['riders-tracking'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('rider_availability')
        .select('*')
        .select('*'); // Show all riders, we'll indicate if they are offline
      if (error) throw error;
      return data;
    },
    refetchInterval: 5000, // Update every 5s for "live" feel
  });

  const { data: activeOrders } = useQuery({
    queryKey: ['active-delivery-orders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('id, order_number, status, driver_name, estimated_delivery_at, address_snapshot')
        .in('status', ['out_for_delivery', 'confirmed', 'preparing', 'packed']);
      if (error) throw error;
      return data;
    },
    refetchInterval: 5000,
  });

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-64 bg-muted rounded-3xl" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-3xl border border-border/60 bg-card overflow-hidden shadow-sm h-[500px] relative">
          {/* Mock Map Background */}
          <div className="absolute inset-0 bg-slate-100 dark:bg-zinc-900 flex items-center justify-center">
             <div className="absolute inset-0 opacity-20 pointer-events-none bg-[url('https://www.google.com/maps/vt/pb=!1m4!1m3!1i12!2i2345!3i1234!2m3!1e0!2sm!3i123456789!3m8!2sen!3sin!5e1105!12m4!1e68!2m2!1sset!2sRoadmap!4e0!5m1!1e0!23i12345678')] bg-cover" />
             <div className="relative z-10 text-center">
               <Navigation2 className="size-10 text-primary mx-auto mb-2 animate-pulse" />
               <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Jammu Live Operations</p>
               <p className="text-[10px] text-muted-foreground mt-1">Real-time GPS tracking enabled</p>
             </div>

             
              {/* Riders on the map */}
              {riders?.map((rider: any) => {
                const loc = rider.last_location as { lat: number, lng: number } | null;
                // If we have GPS data, we'd map it to the grid. 
                // For now, if no GPS, we use a stable pseudo-random position based on ID.
                // In a real map implementation (e.g. Google Maps), we'd use loc.lat/loc.lng.
                const lat = loc ? 50 + (loc.lat - 32.733) * 1000 : 20 + (rider.id.charCodeAt(0) * 15) % 60;
                const lng = loc ? 50 + (loc.lng - 74.864) * 1000 : 20 + (rider.id.charCodeAt(1) * 25) % 60;
                
                return (
                  <div 
                    key={rider.id}
                    className="absolute transition-all duration-1000"
                    style={{ 
                      top: `${Math.max(5, Math.min(95, lat))}%`, 
                      left: `${Math.max(5, Math.min(95, lng))}%` 
                    }}
                  >
                    <div className="group relative">
                      <div className={`size-4 rounded-full border-2 border-white shadow-lg ${
                        rider.status === 'on_delivery' ? 'bg-amber-500' : 'bg-emerald-500'
                      }`} />
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap bg-card border border-border p-3 rounded-xl shadow-2xl text-[10px] z-50 min-w-[120px]">
                        <p className="font-bold text-sm">{rider.name}</p>
                        <p className="text-muted-foreground text-[10px]">{rider.phone || 'No contact'}</p>
                        <div className="h-px bg-border my-2" />
                        <p className="capitalize font-medium">{rider.status.replace('_', ' ')}</p>
                        {loc && <p className="text-[8px] text-primary mt-1 font-bold">GPS ACTIVE</p>}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        <div className="space-y-4 overflow-y-auto max-h-[500px] pr-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground px-2">Active Fleet Status</h3>
          {riders?.map((rider: any) => {
            const currentOrder = activeOrders?.find(o => o.driver_name === rider.name);
            return (
              <div key={rider.id} className="p-4 rounded-2xl border border-border/60 bg-card shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="size-8 rounded-full bg-primary/10 grid place-items-center text-primary font-bold text-xs">
                      {rider.name[0]}
                    </div>
                    <div>
                      <p className="text-sm font-bold">{rider.name}</p>
                      <p className="text-[10px] text-muted-foreground">{rider.phone || 'No contact'}</p>
                    </div>
                  </div>
                  <div className={`size-2 rounded-full animate-pulse ${rider.is_online ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                </div>

                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-muted-foreground">Status</span>
                  <span className={`px-2 py-0.5 rounded-full ${
                    rider.status === 'on_delivery' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {rider.status.replace('_', ' ')}
                  </span>
                </div>

                {currentOrder && (
                  <div className="p-3 rounded-xl bg-muted/50 border border-border/40 space-y-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-primary">#{currentOrder.order_number}</span>
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Timer className="size-3" /> 
                        {currentOrder.estimated_delivery_at ? new Date(currentOrder.estimated_delivery_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Calculating...'}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground line-clamp-1">
                      To: {(currentOrder.address_snapshot as any)?.line1}, {(currentOrder.address_snapshot as any)?.city}
                    </p>
                  </div>
                )}
              </div>
            );
          })}

          {riders?.length === 0 && (
            <div className="text-center py-12 border-2 border-dashed border-border/60 rounded-3xl">
               <Truck className="size-8 mx-auto mb-2 opacity-20" />
               <p className="text-xs text-muted-foreground">No riders are currently online.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OrderAssignmentManager() {
  const queryClient = useQueryClient();
  
  const { data: pendingOrders, isLoading: ordersLoading } = useQuery({
    queryKey: ['pending-delivery-orders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .in('status', ['confirmed', 'preparing', 'packed'])
        .is('driver_id', null)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
    refetchInterval: 5000
  });

  const { data: availableRiders, isLoading: ridersLoading } = useQuery({
    queryKey: ['available-riders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rider_availability')
        .select('*')
        .eq('is_online', true)
        .eq('status', 'available')
        .order('name');
      if (error) throw error;
      return data;
    },
    refetchInterval: 5000
  });

  const assignMutation = useMutation({
    mutationFn: async ({ orderId, rider }: { orderId: string, rider: any }) => {
      // 1. Update order with rider details
      const { error: orderError } = await supabase
        .from('orders')
        .update({
          driver_id: rider.user_id,
          driver_name: rider.name,
          driver_phone: rider.phone,
          status: 'packed' // Set to packed when assigned if not already
        })
        .eq('id', orderId);
      
      if (orderError) throw orderError;

      // 2. Update rider status
      const { error: riderError } = await supabase
        .from('rider_availability')
        .update({ status: 'on_delivery' })
        .eq('user_id', rider.user_id);

      if (riderError) throw riderError;

      // 3. Send notification to rider
      await sendRiderNotification(
        rider.user_id,
        "New Order Assigned!",
        `You have been assigned order #${pendingOrders?.find(o => o.id === orderId)?.order_number}.`,
        orderId
      );

      // 4. Add status event
      await supabase.from('order_status_events').insert({
        order_id: orderId,
        status: 'packed',
        note: `Order assigned to rider ${rider.name}`
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-delivery-orders'] });
      queryClient.invalidateQueries({ queryKey: ['available-riders'] });
      queryClient.invalidateQueries({ queryKey: ['riders-tracking'] });
      toast.success("Order assigned successfully");
    },
    onError: (err: Error) => toast.error(err.message)
  });

  if (ordersLoading || ridersLoading) return <div className="animate-pulse space-y-4"><div className="h-64 bg-muted rounded-3xl" /></div>;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <h3 className="text-lg font-bold flex items-center gap-2">
          <Clock className="size-5 text-primary" />
          Pending Assignment ({pendingOrders?.length || 0})
        </h3>
        
        <div className="space-y-3">
          {pendingOrders?.map((order) => (
            <div key={order.id} className="p-4 rounded-2xl border border-border/60 bg-card shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm">Order #{order.order_number}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {order.delivery_type}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm">₹{order.total}</p>
                  <p className="text-[10px] uppercase font-bold text-primary">{order.status}</p>
                </div>
              </div>

              <div className="text-xs text-muted-foreground bg-muted/30 p-2 rounded-lg">
                <p className="line-clamp-1">To: {(order.address_snapshot as any)?.line1}, {(order.address_snapshot as any)?.city}</p>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Select Rider to Assign</p>
                <div className="flex flex-wrap gap-2">
                  {availableRiders?.length ? (
                    availableRiders.map((rider) => (
                      <button
                        key={rider.id}
                        onClick={() => assignMutation.mutate({ orderId: order.id, rider })}
                        disabled={assignMutation.isPending}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-border hover:border-primary hover:bg-primary/5 transition-all text-[10px] font-bold"
                      >
                        <div className="size-5 rounded-full bg-primary/10 grid place-items-center text-[10px]">
                          {rider.name[0]}
                        </div>
                        {rider.name}
                      </button>
                    ))
                  ) : (
                    <p className="text-[10px] text-red-500 italic">No available riders online</p>
                  )}
                </div>
              </div>
            </div>
          ))}

          {pendingOrders?.length === 0 && (
            <div className="text-center py-12 border-2 border-dashed border-border/60 rounded-3xl">
              <CheckCircle2 className="size-8 mx-auto mb-2 text-emerald-500/20" />
              <p className="text-xs text-muted-foreground">All orders have been assigned.</p>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-bold flex items-center gap-2">
          <Truck className="size-5 text-primary" />
          Available Riders ({availableRiders?.length || 0})
        </h3>
        
        <div className="grid gap-3">
          {availableRiders?.map((rider) => (
            <div key={rider.id} className="p-4 rounded-2xl border border-border/60 bg-card shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-primary/10 grid place-items-center text-primary font-bold">
                  {rider.name[0]}
                </div>
                <div>
                  <p className="font-bold text-sm">{rider.name}</p>
                  <p className="text-xs text-muted-foreground">{rider.phone || 'No contact'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-bold uppercase text-emerald-600">Available</span>
              </div>
            </div>
          ))}

          {availableRiders?.length === 0 && (
            <div className="text-center py-12 border-2 border-dashed border-border/60 rounded-3xl">
              <UserMinus className="size-8 mx-auto mb-2 opacity-20" />
              <p className="text-xs text-muted-foreground">No riders are currently available.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RiderLogsPanel() {
  const { data: logs, isLoading } = useQuery({
    queryKey: ['rider-logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rider_logs')
        .select(`
          *,
          rider:rider_availability(name)
        `)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
    refetchInterval: 10000,
  });

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-64 bg-muted rounded-3xl" /></div>;

  return (
    <div className="bg-card rounded-3xl border border-border/60 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-border/60 flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Clock className="size-5 text-primary" />
          Rider Portal Activity
        </h2>
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Last 100 Events</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-muted-foreground text-[10px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-6 py-4">Time</th>
              <th className="px-6 py-4">Rider</th>
              <th className="px-6 py-4">Action</th>
              <th className="px-6 py-4">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {logs?.map((log: any) => (
              <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-6 py-4 whitespace-nowrap text-xs text-muted-foreground">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="px-6 py-4 font-medium">
                  {log.rider?.name || 'Unknown Rider'}
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    log.action === 'login' || log.action === 'online' ? 'bg-emerald-100 text-emerald-700' :
                    log.action === 'logout' || log.action === 'offline' ? 'bg-red-100 text-red-700' :
                    'bg-primary/10 text-primary'
                  }`}>
                    {log.action.replace('_', ' ')}
                  </span>
                </td>
                <td className="px-6 py-4 text-xs text-muted-foreground truncate max-w-xs">
                  {JSON.stringify(log.metadata)}
                </td>
              </tr>
            ))}
            {logs?.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-muted-foreground italic">
                  No activity logs found yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BankDetailsSection({ riderId }: { riderId: string }) {
  const getBank = useServerFn(getRiderBankDetailsAdmin);
  const verifyBank = useServerFn(verifyRiderBankAdmin);
  const queryClient = useQueryClient();

  const { data: bank, isLoading } = useQuery({
    queryKey: ['admin-rider-bank', riderId],
    queryFn: () => getBank({ data: { riderId } }),
  });

  const verifyMutation = useMutation({
    mutationFn: (args: { status: 'verified' | 'failed', error?: string }) => 
      verifyBank({ data: { riderId, ...args } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-rider-bank', riderId] });
      toast.success("Bank verification updated");
    },
    onError: (err: any) => toast.error(err.message),
  });

  if (isLoading) return <div className="h-20 animate-pulse bg-muted/50 rounded-2xl" />;
  if (!bank) return (
    <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-center gap-3">
      <AlertTriangle className="size-4 text-amber-600" />
      <p className="text-[10px] font-bold text-amber-900 uppercase">No Bank Details Added</p>
    </div>
  );

  return (
    <div className="p-4 rounded-2xl bg-muted/30 border border-border/40 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Landmark className="size-4 text-primary" />
          <p className="text-[10px] font-bold uppercase tracking-wider">{bank.bank_name}</p>
        </div>
        <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
          bank.verification_status === 'verified' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
        }`}>
          {bank.verification_status}
        </span>
      </div>
      
      <div className="space-y-1">
        <p className="text-[9px] text-muted-foreground uppercase font-bold">Account Holder</p>
        <p className="text-xs font-bold">{bank.account_holder_name}</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <p className="text-[9px] text-muted-foreground uppercase font-bold">Account (Masked)</p>
          <p className="text-xs font-mono font-bold tracking-tight">{bank.account_number_masked}</p>
        </div>
        <div className="space-y-1">
          <p className="text-[9px] text-muted-foreground uppercase font-bold">IFSC</p>
          <p className="text-xs font-bold">{bank.ifsc_code}</p>
        </div>
      </div>

      {bank.verification_status !== 'verified' && (
        <div className="flex gap-2 pt-2 border-t border-border/40">
          <button 
            onClick={() => verifyMutation.mutate({ status: 'verified' })}
            className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-white text-[9px] font-bold hover:bg-emerald-600 transition-colors"
          >
            Verify
          </button>
          <button 
            onClick={() => verifyMutation.mutate({ status: 'failed', error: 'Invalid details' })}
            className="flex-1 py-1.5 rounded-lg border border-red-200 text-red-600 text-[9px] font-bold hover:bg-red-50"
          >
            Reject
          </button>
        </div>
      )}
    </div>
  );
}

function RiderEarningsPanel() {
  const queryClient = useQueryClient();
  const getEarnings = useServerFn(getAllRiderEarnings);
  const updateWithdrawalStatus = useServerFn(updateWithdrawalStatusAdmin);
  const adminRequest = useServerFn(adminRequestWithdrawal);
  const testPayout = useServerFn(triggerTestPayout);

  const { data, isLoading } = useQuery({

    queryKey: ['admin-rider-earnings'],
    queryFn: () => getEarnings(),
    refetchInterval: 10000,
  });

  const updateWithdrawal = useMutation({
    mutationFn: (args: { withdrawalId: string, status: 'approved' | 'processing' | 'paid' | 'failed' | 'pending' | 'rejected' | 'cancelled' }) => 
      updateWithdrawalStatus({ data: args }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-rider-earnings'] });
      toast.success("Withdrawal status updated");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const [requestForm, setRequestForm] = useState({ riderId: '', amount: '' });

  const submitAdminRequest = useMutation({
    mutationFn: () => adminRequest({ 
      data: { 
        riderId: requestForm.riderId, 
        amount: Number(requestForm.amount) 
      } 
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-rider-earnings'] });
      toast.success("Manual withdrawal request created");
      setRequestForm({ riderId: '', amount: '' });
    },
    onError: (err: any) => toast.error(err.message),
  });

  const triggerPayoutMutation = useMutation({
    mutationFn: () => testPayout(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-rider-earnings'] });
      toast.success(res.message);
    },
    onError: (err: any) => toast.error(err.message),
  });

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-64 bg-muted rounded-3xl" /></div>;


  const { wallets = [], withdrawals = [] } = data || {};


  return (
    <div className="space-y-8">
      {/* Quick Admin Withdrawal Request Form */}
      <section className="bg-card rounded-3xl border border-border/60 p-6 shadow-sm">
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 mb-4">
          <Plus className="size-4" />
          Quick Withdrawal Request
        </h3>
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px] space-y-1.5">
            <label className="text-[10px] font-bold text-muted-foreground uppercase ml-1">Select Rider</label>
            <select 
              value={requestForm.riderId}
              onChange={(e) => setRequestForm(prev => ({ ...prev, riderId: e.target.value }))}
              className="w-full h-10 px-4 rounded-xl border border-border bg-muted/30 text-sm font-medium focus:ring-2 focus:ring-primary/20 transition-all outline-none"
            >
              <option value="">Choose a delivery partner...</option>
              {wallets.map((w: any) => (
                <option key={w.rider_id} value={w.rider_id}>
                  {w.rider?.name} (Bal: {formatINR(w.balance)})
                </option>
              ))}
            </select>
          </div>
          <div className="w-32 space-y-1.5">
            <label className="text-[10px] font-bold text-muted-foreground uppercase ml-1">Amount (₹)</label>
            <input 
              type="number"
              value={requestForm.amount}
              onChange={(e) => setRequestForm(prev => ({ ...prev, amount: e.target.value }))}
              placeholder="0.00"
              className="w-full h-10 px-4 rounded-xl border border-border bg-muted/30 text-sm font-medium focus:ring-2 focus:ring-primary/20 transition-all outline-none"
            />
          </div>
          <button
            onClick={() => submitAdminRequest.mutate()}
            disabled={submitAdminRequest.isPending || !requestForm.riderId || !requestForm.amount}
            className="h-10 px-6 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 disabled:opacity-50 transition-all"
          >
            {submitAdminRequest.isPending ? 'Requesting...' : 'Request Withdrawal'}
          </button>
        </div>
      </section>

      {/* Pending Withdrawals */}
      <section className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <Clock className="size-4" />
          Pending Withdrawal Requests
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {withdrawals.length === 0 ? (
            <div className="col-span-full py-12 text-center bg-card rounded-3xl border border-border/40 border-dashed">
              <p className="text-sm text-muted-foreground">No pending requests</p>
            </div>
          ) : (
            withdrawals.map((withdrawal: any) => (
              <div key={withdrawal.id} className={`bg-card rounded-3xl border p-6 shadow-sm transition-all ${
                withdrawal.status === 'approved' ? 'border-emerald-500/50 ring-1 ring-emerald-500/10' : 'border-border/60'
              }`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-amber-100 text-amber-700 grid place-items-center font-bold">
                      {withdrawal.rider?.name?.[0] || 'R'}
                    </div>
                    <div>
                      <p className="font-bold text-sm">{withdrawal.rider?.name}</p>
                      <div className="flex items-center gap-2">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Withdrawal</p>
                        <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                          withdrawal.status === 'approved' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 
                          withdrawal.status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {withdrawal.status === 'approved' ? 'Approved (Action Required)' : 
                           withdrawal.status === 'failed' ? 'Payout Failed' : withdrawal.status}

                        </span>
                      </div>
                    </div>
                  </div>
                  <IndianRupee className="size-5 text-amber-500 opacity-20" />
                </div>
                <div className="bg-amber-500/5 border border-amber-500/10 rounded-2xl p-4 mb-4">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-[9px] font-bold text-amber-600 uppercase tracking-widest">Amount</p>
                    <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">#{withdrawal.id.slice(0, 8)}</p>
                  </div>
                  <p className="text-2xl font-serif text-amber-700">{formatINR(withdrawal.amount)}</p>
                </div>

                {withdrawal.rider_id && (
                  <BankDetailsSection riderId={withdrawal.rider_id} />
                )}

                <div className="flex flex-col gap-2 mt-4">
                  {withdrawal.status === 'pending' ? (
                    <button 
                      onClick={() => updateWithdrawal.mutate({ withdrawalId: withdrawal.id, status: 'approved' })}
                      className="w-full py-2 rounded-full bg-primary text-primary-foreground text-[10px] font-bold hover:opacity-90 transition-all"
                    >
                      Approve Request
                    </button>
                  ) : withdrawal.status === 'approved' ? (
                    <button 
                      onClick={() => updateWithdrawal.mutate({ withdrawalId: withdrawal.id, status: 'processing' })}
                      className="w-full py-2 rounded-full bg-amber-500 text-white text-[10px] font-bold hover:bg-amber-600 transition-colors"
                    >
                      Initiate Payout
                    </button>
                  ) : withdrawal.status === 'failed' ? (
                    <button 
                      onClick={() => updateWithdrawal.mutate({ withdrawalId: withdrawal.id, status: 'processing' })}
                      className="w-full py-2 rounded-full bg-amber-500 text-white text-[10px] font-bold hover:bg-amber-600 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <RefreshCcw className="size-3" />
                      Retry Payout
                    </button>
                  ) : (
                    <button 
                      onClick={() => updateWithdrawal.mutate({ withdrawalId: withdrawal.id, status: 'paid' })}
                      className="w-full py-2 rounded-full bg-emerald-500 text-white text-[10px] font-bold hover:bg-emerald-600 transition-colors"
                    >
                      Mark as Paid
                    </button>
                  )}

                  <button 
                    onClick={() => updateWithdrawal.mutate({ withdrawalId: withdrawal.id, status: 'rejected' })}
                    className="w-full py-2 rounded-full border border-border/60 text-red-600 text-[10px] font-bold hover:bg-red-50"
                  >
                    Reject / Cancel
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Rider Wallets */}
      <section className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <Wallet className="size-4" />
          Rider Wallets (Current Balances)
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {wallets.map((wallet: any) => (
            <div key={wallet.id} className="bg-card rounded-3xl border border-border/60 p-5 shadow-sm transition-all hover:ring-1 hover:ring-primary/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="size-8 rounded-full bg-primary/10 text-primary grid place-items-center text-xs font-bold">
                  {wallet.rider?.name?.[0] || 'R'}
                </div>
                <div>
                  <p className="font-bold text-xs">{wallet.rider?.name}</p>
                  <p className="text-[9px] text-muted-foreground">{wallet.rider?.phone}</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-muted/30 border border-border/40">
                <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Balance</p>
                <p className="text-lg font-serif text-emerald-600">{formatINR(wallet.balance)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Admin Paid Withdrawals History */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <CheckCircle2 className="size-4" />
            Completed Payouts (History)
          </h3>
          <button
            onClick={() => triggerPayoutMutation.mutate()}
            disabled={triggerPayoutMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-primary/20 bg-primary/5 text-primary text-[10px] font-bold hover:bg-primary/10 transition-all disabled:opacity-50"
          >
            {triggerPayoutMutation.isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <RefreshCcw className="size-3" />
            )}
            Trigger Test Payout
          </button>
        </div>

        <div className="rounded-3xl border border-border/60 bg-card overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/50 border-b border-border/60">
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Rider</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Amount</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Date</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Processed By</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {(data as any)?.completedWithdrawals?.map((withdrawal: any) => (
                <tr key={withdrawal.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-4 font-bold text-sm">{withdrawal.rider?.name}</td>
                  <td className="p-4 text-sm font-serif">{formatINR(withdrawal.amount)}</td>
                  <td className="p-4 text-xs text-muted-foreground">
                    {new Date(withdrawal.updated_at).toLocaleDateString()}
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col gap-0.5">
                      {withdrawal.approved_by_user?.email && (
                        <p className="text-[9px] text-muted-foreground">Appr: {withdrawal.approved_by_user.email}</p>
                      )}
                      {withdrawal.paid_by_user?.email && (
                        <p className="text-[9px] text-muted-foreground">Paid: {withdrawal.paid_by_user.email}</p>
                      )}
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700">
                      Paid
                    </span>
                  </td>
                </tr>
              ))}
              {!(data as any)?.completedWithdrawals?.length && (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-xs text-muted-foreground italic">No completed payouts found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function RiderRecruitmentTab() {
  const fetchApplications = useServerFn(listRiderApplications);
  const approveApp = useServerFn(approveRiderApplication);
  const qc = useQueryClient();

  const { data: apps, isLoading } = useQuery({
    queryKey: ['admin-rider-applications'],
    queryFn: () => fetchApplications()
  });

  const mutation = useMutation({
    mutationFn: (id: string) => approveApp({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-rider-applications'] });
      toast.success("Rider approved and account created");
    },
    onError: (e: Error) => toast.error(e.message)
  });

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-64 bg-muted rounded-3xl" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Briefcase className="size-5 text-primary" />
          Fleet Recruitment
        </h2>
      </div>

      <div className="grid gap-6">
        {apps?.map((app: any) => (
          <div key={app.id} className="rounded-3xl border border-border/60 bg-card overflow-hidden shadow-sm p-6">
            <div className="flex flex-col md:flex-row gap-6">
              {/* Photo & Basic Info */}
              <div className="flex items-start gap-4 flex-1">
                <div className="size-20 rounded-2xl bg-primary/10 overflow-hidden ring-1 ring-primary/20 shrink-0">
                  {app.photo_url ? (
                    <img src={app.photo_url} alt={app.name} className="size-full object-cover" />
                  ) : (
                    <div className="size-full grid place-items-center text-primary font-bold text-2xl">
                      {app.name[0]}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-lg">{app.name}</h3>
                  <div className="text-sm text-muted-foreground">{app.email}</div>
                  <div className="text-sm text-muted-foreground">{app.phone}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold uppercase">
                      {app.vehicle_type}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-bold uppercase">
                      {app.experience_years} Exp
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      app.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 
                      app.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {app.status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Documents */}
              <div className="flex-1 space-y-3">
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">KYC Documents</h4>
                <div className="grid gap-2">
                  {app.kyc_documents_url && Object.entries(app.kyc_documents_url as Record<string, string>).map(([type, url]) => (
                    <a 
                      key={type} 
                      href={url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-xl bg-muted/50 border border-border/40 hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="size-4 text-primary" />
                        <span className="text-xs font-medium capitalize">{type.replace('_', ' ')}</span>
                      </div>
                      <ExternalLink className="size-3 text-muted-foreground" />
                    </a>
                  ))}
                  {!app.kyc_documents_url && (
                    <div className="text-xs text-muted-foreground italic">No documents uploaded</div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex md:flex-col justify-end gap-2">
                {app.status === 'pending' && (
                  <>
                    <button 
                      onClick={() => mutation.mutate(app.id)}
                      disabled={mutation.isPending}
                      className="px-6 py-2 rounded-full bg-primary text-white text-xs font-bold shadow-lg shadow-primary/20 hover:opacity-90 transition-all flex items-center justify-center gap-2"
                    >
                      {mutation.isPending ? <Loader2 className="size-3 animate-spin" /> : <CheckCircle2 className="size-3" />}
                      Approve Applicant
                    </button>
                    <button className="px-6 py-2 rounded-full border border-border text-xs font-bold hover:bg-red-50 hover:text-red-600 transition-all">
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}

        {(!apps || apps.length === 0) && (
          <div className="py-20 text-center bg-card rounded-3xl border border-dashed border-border">
            <Briefcase className="size-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No pending recruitment applications.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function RiderDirectoryPanel() {
  const fetchRiders = useServerFn(getAllRidersAdmin);
  const { data: riders, isLoading } = useQuery({
    queryKey: ['admin-rider-directory'],
    queryFn: () => fetchRiders()
  });

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-64 bg-muted rounded-3xl" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <UserPlus className="size-5 text-primary" />
          Delivery Partner Directory
        </h2>
      </div>

      <div className="rounded-3xl border border-border/60 bg-card overflow-hidden shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-muted/50 border-b border-border/60">
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Partner</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Joined</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Onboarding Stage</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Photo</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {riders?.map((rider: any) => (
              <tr key={rider.user_id} className="hover:bg-muted/30 transition-colors">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-primary/10 grid place-items-center text-primary font-bold overflow-hidden">
                      {rider.photo_url ? (
                        <img src={rider.photo_url} alt={rider.name} className="size-full object-cover" />
                      ) : (
                        rider.name?.[0] || 'R'
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-sm">{rider.name}</div>
                      <div className="text-xs text-muted-foreground">{rider.phone || 'No phone'}</div>
                    </div>
                  </div>
                </td>
                <td className="p-4 text-sm">
                  {rider.profiles?.created_at ? new Date(rider.profiles.created_at).toLocaleDateString() : 'Unknown'}
                </td>
                <td className="p-4">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    rider.onboarding_completed 
                      ? 'bg-emerald-100 text-emerald-700' 
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {rider.onboarding_completed ? 'Completed' : 'Pending Onboarding'}
                  </span>
                </td>
                <td className="p-4">
                  {rider.photo_url ? (
                    <a 
                      href={rider.photo_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View Photo
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">No photo</span>
                  )}
                </td>
                <td className="p-4 text-right">
                  <button className="text-xs font-bold text-muted-foreground hover:text-foreground">Manage</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {(!riders || riders.length === 0) && (
          <div className="p-12 text-center text-muted-foreground">
            No delivery partners found.
          </div>
        )}
      </div>
    </div>
  );
}

function RefundsManager() {
  const fetchRefunds = useServerFn(getAdminRefunds);
  const updateStatus = useServerFn(updateRefundStatus);
  const qc = useQueryClient();

  const { data: refunds, isLoading } = useQuery({
    queryKey: ['admin-refunds'],
    queryFn: () => fetchRefunds()
  });

  const mutation = useMutation({
    mutationFn: (vars: { refundId: string, status: string, adminNotes?: string }) => updateStatus({ data: vars }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-refunds'] });
      toast.success("Refund status updated");
    },
    onError: (e: Error) => toast.error(e.message)
  });

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-64 bg-muted rounded-3xl" /></div>;


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <RefreshCcw className="size-5 text-primary" />
          Order Refund Requests
        </h2>
      </div>

      <div className="rounded-3xl border border-border/60 bg-card overflow-hidden shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-muted/50 border-b border-border/60">
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Order</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Reason</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Amount</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Status</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {(refunds as any[])?.map((refund: any) => (

              <tr key={refund.id} className="hover:bg-muted/30 transition-colors">
                <td className="p-4">
                  <div className="font-bold text-sm">#{refund.order?.order_number || 'N/A'}</div>
                  <div className="text-[10px] text-muted-foreground">{new Date(refund.created_at).toLocaleDateString()}</div>
                </td>
                <td className="p-4 text-xs max-w-xs truncate" title={refund.reason}>{refund.reason}</td>
                <td className="p-4 font-serif text-sm">{formatINR(refund.amount)}</td>
                <td className="p-4">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    refund.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 
                    refund.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {refund.status}
                  </span>
                </td>
                <td className="p-4 text-right space-x-2">
                  {refund.status === 'pending' && (
                    <>
                      <button 
                        onClick={() => mutation.mutate({ refundId: refund.id, status: 'approved' })}
                        className="text-[10px] font-bold text-emerald-600 hover:underline"
                      >
                        Approve
                      </button>
                      <button 
                        onClick={() => mutation.mutate({ refundId: refund.id, status: 'rejected' })}
                        className="text-[10px] font-bold text-red-600 hover:underline"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {refund.status === 'approved' && (
                    <button 
                      onClick={() => mutation.mutate({ refundId: refund.id, status: 'completed' })}
                      className="text-[10px] font-bold text-primary hover:underline"
                    >
                      Process Payout
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {(!(refunds as any[]) || (refunds as any[]).length === 0) && (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground italic">No refund requests found.</td></tr>
            )}

          </tbody>
        </table>
      </div>
    </div>
  );
}

function DisputesManager() {
  const fetchDisputes = useServerFn(getAdminDisputes);
  const updateStatus = useServerFn(updateDisputeStatus);
  const qc = useQueryClient();

  const { data: disputes, isLoading } = useQuery({
    queryKey: ['admin-disputes'],
    queryFn: () => fetchDisputes()
  });

  const mutation = useMutation({
    mutationFn: (vars: { disputeId: string, status: string, adminNotes?: string }) => updateStatus({ data: vars }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-disputes'] });
      toast.success("Dispute status updated");
    },
    onError: (e: Error) => toast.error(e.message)
  });

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-64 bg-muted rounded-3xl" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <AlertTriangle className="size-5 text-primary" />
          Rider Payment Disputes
        </h2>
      </div>

      <div className="rounded-3xl border border-border/60 bg-card overflow-hidden shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-muted/50 border-b border-border/60">
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Rider</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Reason</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Amount</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Status</th>
              <th className="p-4 text-xs font-bold uppercase tracking-wider text-muted-foreground text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {(disputes as any[])?.map((dispute: any) => (
              <tr key={dispute.id} className="hover:bg-muted/30 transition-colors">

                <td className="p-4">
                  <div className="font-bold text-sm">{dispute.rider?.name || 'Rider'}</div>
                  <div className="text-[10px] text-muted-foreground">{new Date(dispute.created_at).toLocaleDateString()}</div>
                </td>
                <td className="p-4 text-xs max-w-xs truncate" title={dispute.reason}>{dispute.reason}</td>
                <td className="p-4 font-serif text-sm">{formatINR(dispute.amount)}</td>
                <td className="p-4">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    dispute.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' : 
                    dispute.status === 'dismissed' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {dispute.status}
                  </span>
                </td>
                <td className="p-4 text-right space-x-2">
                  {dispute.status === 'open' && (
                    <>
                      <button 
                        onClick={() => mutation.mutate({ disputeId: dispute.id, status: 'investigating' })}
                        className="text-[10px] font-bold text-primary hover:underline"
                      >
                        Investigate
                      </button>
                    </>
                  )}
                  {(dispute.status === 'open' || dispute.status === 'investigating') && (
                    <>
                      <button 
                        onClick={() => mutation.mutate({ disputeId: dispute.id, status: 'resolved' })}
                        className="text-[10px] font-bold text-emerald-600 hover:underline"
                      >
                        Resolve
                      </button>
                      <button 
                        onClick={() => mutation.mutate({ disputeId: dispute.id, status: 'dismissed' })}
                        className="text-[10px] font-bold text-red-600 hover:underline"
                      >
                        Dismiss
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {(!(disputes as any[]) || (disputes as any[]).length === 0) && (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground italic">No disputes found.</td></tr>
            )}

          </tbody>
        </table>
      </div>
    </div>
  );
}

function RiderKycManager() {
  const listKyc = useServerFn(adminListRiderKyc);
  const reviewDoc = useServerFn(adminReviewKycDoc);
  const setApproval = useServerFn(adminSetRiderApproval);
  const qc = useQueryClient();

  const { data: riders, isLoading } = useQuery({
    queryKey: ['admin-rider-kyc'],
    queryFn: () => listKyc()
  });

  const [selectedRider, setSelectedRider] = useState<any>(null);

  const reviewMutation = useMutation({
    mutationFn: (data: { docId: string; status: 'approved' | 'rejected'; reviewer_notes?: string }) => reviewDoc({ data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-rider-kyc'] });
      toast.success("Document reviewed");
    }
  });

  const approvalMutation = useMutation({
    mutationFn: (data: { riderId: string; status: 'approved' | 'rejected'; notes?: string }) => setApproval({ data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-rider-kyc'] });
      toast.success("Rider status updated");
    }
  });

  if (isLoading) return <div className="animate-pulse h-64 bg-muted rounded-3xl" />;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {riders?.map((rider: any) => (
          <div key={rider.user_id} className="bg-card border border-border/60 rounded-3xl p-5 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center gap-4 mb-4">
              <div className="size-12 rounded-2xl bg-primary/10 text-primary grid place-items-center font-bold relative">
                {rider.photo_url ? <img src={rider.photo_url} className="size-full object-cover rounded-2xl" /> : rider.name?.[0]}
                {rider.kyc_status === 'approved' && <div className="absolute -top-1 -right-1 bg-emerald-500 text-white rounded-full p-0.5"><Check className="size-3" /></div>}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold truncate">{rider.name}</h3>
                <p className="text-xs text-muted-foreground truncate">{rider.phone}</p>
                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase ${
                  rider.kyc_status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 
                  rider.kyc_status === 'rejected' ? 'bg-red-100 text-red-700' : 
                  'bg-amber-100 text-amber-700'
                }`}>
                  {rider.kyc_status || 'not_submitted'}
                </span>
              </div>
            </div>

            <div className="space-y-2 mb-4">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Documents ({rider.documents?.length || 0}/6)</p>
              <div className="flex flex-wrap gap-1">
                {['aadhaar', 'pan', 'driving_license', 'vehicle_rc', 'insurance', 'bank_proof'].map(type => {
                  const doc = rider.documents?.find((d: any) => d.doc_type === type);
                  return (
                    <div key={type} className={`size-6 rounded-lg border grid place-items-center ${
                      doc?.status === 'approved' ? 'bg-emerald-50 border-emerald-200 text-emerald-600' :
                      doc?.status === 'rejected' ? 'bg-red-50 border-red-200 text-red-600' :
                      doc ? 'bg-amber-50 border-amber-200 text-amber-600' : 'bg-muted/30 border-dashed border-border text-muted-foreground'
                    }`} title={type}>
                      <ShieldCheck className="size-3" />
                    </div>
                  );
                })}
              </div>
            </div>

            <button 
              onClick={() => setSelectedRider(rider)}
              className="w-full py-2 bg-muted/50 hover:bg-muted rounded-xl text-xs font-bold transition-colors"
            >
              Review Documents
            </button>
          </div>
        ))}
      </div>

      {selectedRider && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-card border border-border p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h2 className="text-xl font-bold">{selectedRider.name} - KYC Review</h2>
                <p className="text-sm text-muted-foreground">User ID: {selectedRider.user_id}</p>
              </div>
              <button onClick={() => setSelectedRider(null)} className="p-2 hover:bg-muted rounded-full">
                <Trash2 className="size-5" />
              </button>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">Submitted Documents</h3>
                {selectedRider.documents?.length > 0 ? selectedRider.documents.map((doc: any) => (
                  <div key={doc.id} className="p-4 rounded-2xl bg-muted/30 border border-border/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold capitalize">{doc.doc_type.replace(/_/g, ' ')}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase ${
                          doc.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 
                          doc.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                        }`}>{doc.status}</span>
                      </div>
                      <span className="text-[10px] font-mono">{doc.doc_number}</span>
                    </div>
                    {doc.file_url && (
                      <a href={doc.file_url} target="_blank" rel="noreferrer" className="block p-2 rounded-xl bg-card border border-border hover:border-primary transition-all text-center text-xs font-bold text-primary">
                        View Document File
                      </a>
                    )}
                    <div className="flex gap-2">
                      <button 
                        onClick={() => reviewMutation.mutate({ docId: doc.id, status: 'approved' })}
                        disabled={reviewMutation.isPending}
                        className="flex-1 py-2 bg-emerald-500 text-white rounded-xl text-xs font-bold hover:bg-emerald-600 transition-all"
                      >
                        Approve
                      </button>
                      <button 
                        onClick={() => {
                          const notes = prompt("Enter rejection reason:");
                          if (notes) reviewMutation.mutate({ docId: doc.id, status: 'rejected', reviewer_notes: notes });
                        }}
                        disabled={reviewMutation.isPending}
                        className="flex-1 py-2 bg-red-500 text-white rounded-xl text-xs font-bold hover:bg-red-600 transition-all"
                      >
                        Reject
                      </button>
                    </div>
                    {doc.reviewer_notes && <p className="text-[10px] text-red-600 italic">Note: {doc.reviewer_notes}</p>}
                  </div>
                )) : <div className="p-8 text-center text-muted-foreground italic bg-muted/10 rounded-2xl">No documents uploaded yet.</div>}
              </div>

              <div className="space-y-4">
                <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">Overall Approval</h3>
                <div className="p-6 rounded-3xl bg-primary/5 border border-primary/20 space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs font-bold">Rider Eligibility</p>
                    <p className="text-[10px] text-muted-foreground">Only approved riders can see assigned orders and withdraw their wallet balance.</p>
                  </div>
                  
                  <div className="flex flex-col gap-3">
                    <button 
                      onClick={() => approvalMutation.mutate({ riderId: selectedRider.user_id, status: 'approved' })}
                      disabled={approvalMutation.isPending}
                      className="w-full py-3 bg-primary text-white rounded-full font-bold shadow-lg shadow-primary/20 hover:opacity-90 transition-all"
                    >
                      Approve Delivery Partner
                    </button>
                    <button 
                      onClick={() => {
                        const notes = prompt("Enter rejection reason:");
                        if (notes) approvalMutation.mutate({ riderId: selectedRider.user_id, status: 'rejected', notes });
                      }}
                      disabled={approvalMutation.isPending}
                      className="w-full py-3 border border-red-200 text-red-600 bg-red-50/30 rounded-full font-bold hover:bg-red-50 transition-all"
                    >
                      Reject Application
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RiderRecruitmentManager() {
  const qc = useQueryClient();
  const listApps = useServerFn(listRiderApplications);
  const approveApp = useServerFn(approveRiderApplication);

  const { data: apps, isLoading } = useQuery({
    queryKey: ['rider-applications'],
    queryFn: () => listApps()
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => approveApp({ data: { id } }),
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ['rider-applications'] });
      qc.invalidateQueries({ queryKey: ['riders'] });
      toast.success("Application approved! Rider account created.");
      if (res?.tempPassword) {
        alert(`Rider account created!\nEmail: ${res.email}\nTemp Password: ${res.tempPassword}\n\nPlease share these credentials with the rider.`);
      }
    },
    onError: (e: any) => toast.error(e.message)
  });

  if (isLoading) return <div className="p-8 text-center"><Loader2 className="size-8 animate-spin mx-auto text-primary" /></div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-bold">Rider Applications</h2>
        <span className="text-xs text-muted-foreground">{apps?.length || 0} applications total</span>
      </div>

      <div className="grid gap-4">
        {apps?.map((app: any) => (
          <div key={app.id} className="bg-card rounded-3xl border border-border/60 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg">{app.name}</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                  app.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 
                  app.status === 'rejected' ? 'bg-red-100 text-red-700' : 
                  'bg-amber-100 text-amber-700'
                }`}>
                  {app.status}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="size-3" /> {app.email}</span>
                <span className="flex items-center gap-1"><Clock className="size-3" /> {app.phone}</span>
                <span className="flex items-center gap-1"><Truck className="size-3" /> {app.vehicle_type}</span>
                <span className="flex items-center gap-1"><Briefcase className="size-3" /> {app.experience_years}yr exp</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-2">Applied on {new Date(app.created_at).toLocaleDateString()}</p>
            </div>

            {app.status === 'pending' && (
              <div className="flex gap-2">
                <button 
                  onClick={() => approveMutation.mutate(app.id)}
                  disabled={approveMutation.isPending}
                  className="flex-1 md:flex-none px-6 py-2 bg-primary text-white rounded-full font-bold shadow-lg shadow-primary/20 hover:opacity-90 transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {approveMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  Approve
                </button>
              </div>
            )}
          </div>
        ))}
        {apps?.length === 0 && (
          <div className="p-12 text-center text-muted-foreground italic border-2 border-dashed border-border/60 rounded-3xl">
            No rider applications yet. Applications submitted via the Careers page will appear here.
          </div>
        )}
      </div>
    </div>
  );
}

