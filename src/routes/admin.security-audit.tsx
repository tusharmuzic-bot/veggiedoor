import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  ShieldCheck, 
  Loader2, 
  Search, 
  Calendar, 
  Mail, 
  Network, 
  UserX, 
  ShieldAlert, 
  CheckCircle2,
  Filter
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow, format } from "date-fns";

export const Route = createFileRoute("/admin/security-audit")({
  component: SecurityDashboard,
  head: () => ({
    meta: [
      { title: "Security & Login Protection · VeggieDoor Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type LoginAttempt = {
  id: string;
  identifier: string;
  ip_address: string;
  success: boolean;
  reason: string | null;
  user_agent: string | null;
  challenge_verified: boolean;
  created_at: string;
};

type Metric = {
  metric_name: string;
  count: number;
};

function SecurityDashboard() {
  const [activeTab, setActiveTab] = useState<"attempts" | "metrics">("attempts");
  const [emailFilter, setEmailFilter] = useState("");
  const [ipFilter, setIpFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "success" | "failure">("all");

  const attemptsQuery = useQuery({
    queryKey: ["admin-login-attempts", emailFilter, ipFilter, statusFilter],
    queryFn: async () => {
      let q = supabase
        .from("auth_login_attempts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

      if (emailFilter) q = q.ilike("identifier", `%${emailFilter}%`);
      if (ipFilter) q = q.ilike("ip_address", `%${ipFilter}%`);
      if (statusFilter === "success") q = q.eq("success", true);
      if (statusFilter === "failure") q = q.eq("success", false);

      const { data, error } = await q;
      if (error) throw error;
      return data as LoginAttempt[];
    },
  });

  const metricsQuery = useQuery({
    queryKey: ["admin-security-metrics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("security_metrics")
        .select("metric_name")
        .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
      
      if (error) throw error;
      
      const counts: Record<string, number> = {};
      data.forEach(m => {
        counts[m.metric_name] = (counts[m.metric_name] || 0) + 1;
      });
      
      return Object.entries(counts).map(([name, count]) => ({ metric_name: name, count }));
    },
  });

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <ShieldCheck className="h-6 w-6 text-primary" aria-hidden />
            Security & Login Protection
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor login attempts, rate limits, and brute-force protection metrics.
          </p>
        </div>
        
        <div className="flex bg-muted p-1 rounded-lg">
          <button 
            onClick={() => setActiveTab("attempts")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === "attempts" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Login Attempts
          </button>
          <button 
            onClick={() => setActiveTab("metrics")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === "metrics" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            7-Day Metrics
          </button>
        </div>
      </header>

      {activeTab === "attempts" ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Filter by email..."
                value={emailFilter}
                onChange={(e) => setEmailFilter(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-background border rounded-md focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </div>
            <div className="relative">
              <Network className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Filter by IP..."
                value={ipFilter}
                onChange={(e) => setIpFilter(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-background border rounded-md focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-background border rounded-md focus:ring-2 focus:ring-primary/20 outline-none appearance-none"
              >
                <option value="all">All Statuses</option>
                <option value="success">Success Only</option>
                <option value="failure">Failure Only</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left border-b">
                  <tr>
                    <th className="px-4 py-3 font-medium">When</th>
                    <th className="px-4 py-3 font-medium">Identifier</th>
                    <th className="px-4 py-3 font-medium">IP Address</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Challenge</th>
                    <th className="px-4 py-3 font-medium">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {attemptsQuery.isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                        Loading attempts...
                      </td>
                    </tr>
                  ) : attemptsQuery.data?.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                        No matching attempts found.
                      </td>
                    </tr>
                  ) : (
                    attemptsQuery.data?.map((r) => (
                      <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-medium text-foreground">
                            {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {format(new Date(r.created_at), "MMM d, HH:mm:ss")}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{r.identifier}</td>
                        <td className="px-4 py-3 font-mono text-xs">{r.ip_address}</td>
                        <td className="px-4 py-3">
                          {r.success ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                              <CheckCircle2 className="h-3 w-3" /> Success
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                              <UserX className="h-3 w-3" /> Failed
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {r.challenge_verified ? (
                            <span className="text-primary text-xs font-medium">Verified</span>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px] truncate">
                          {r.reason || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {metricsQuery.isLoading ? (
            <div className="col-span-full py-12 text-center text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin mx-auto" />
            </div>
          ) : (
            metricsQuery.data?.map((m) => {
              const Icon = m.metric_name.includes("limit") || m.metric_name.includes("lock") 
                ? ShieldAlert 
                : m.metric_name.includes("success") 
                  ? CheckCircle2 
                  : ShieldCheck;
              
              const colorClass = m.metric_name.includes("limit") || m.metric_name.includes("lock") || m.metric_name.includes("failed")
                ? "text-destructive bg-destructive/10"
                : "text-primary bg-primary/10";

              return (
                <div key={m.metric_name} className="p-6 rounded-2xl border bg-card shadow-[var(--shadow-card)]">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${colorClass}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="text-3xl font-serif font-normal">{m.count}</div>
                  <div className="mt-1 text-sm text-muted-foreground uppercase tracking-wider font-semibold">
                    {m.metric_name.replace(/_/g, ' ')}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <footer className="pt-6 border-t text-[11px] text-muted-foreground flex items-center gap-2">
        <Calendar className="h-3 w-3" />
        Data retention: 30 days for attempts, 90 days for aggregate metrics.
      </footer>
    </div>
  );
}
