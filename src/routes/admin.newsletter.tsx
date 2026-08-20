import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { 
  Users, 
  Loader2, 
  Mail, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Download, 
  Trash2, 
  Send,
  Filter,
  Search,
  CheckCircle,
  FileText
} from "lucide-react";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { listSubscribers } from "@/lib/newsletter.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/newsletter")({
  component: AdminNewsletter,
});

function AdminNewsletter() {
  const qc = useQueryClient();
  const fetchSubscribers = useServerFn(listSubscribers);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: subscribers, isLoading } = useQuery({
    queryKey: ["admin-newsletter-subscribers"],
    queryFn: () => fetchSubscribers(),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("newsletter_subscriptions" as any)
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-newsletter-subscribers"] });
      toast.success("Subscriber removed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filteredRows = useMemo(() => {
    if (!subscribers) return [];
    return subscribers.filter((s: any) => {
      const matchesSearch = s.email.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [subscribers, search, statusFilter]);

  const exportCsv = () => {
    if (!filteredRows.length) return;
    const headers = ["Email", "Status", "Joined At", "Verified At", "IP Address"];
    const rows = filteredRows.map((s: any) => [
      s.email,
      s.status,
      s.created_at,
      s.verified_at || "N/A",
      s.ip_address || "N/A"
    ]);
    
    const csvContent = "data:text/csv;charset=utf-8," + 
      headers.join(",") + "\n" + 
      rows.map(e => e.join(",")).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `newsletter_subscribers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-serif text-3xl">Newsletter Subscribers</h1>
          <p className="text-sm text-muted-foreground">Manage your audience and track subscription growth.</p>
        </div>
        <button
          onClick={exportCsv}
          disabled={!filteredRows.length}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          <Download className="size-4" /> Export CSV
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard 
          icon={<Users className="size-4 text-blue-500" />} 
          label="Total" 
          value={subscribers?.length || 0} 
        />
        <StatsCard 
          icon={<CheckCircle2 className="size-4 text-emerald-500" />} 
          label="Active" 
          value={subscribers?.filter((s: any) => s.status === 'active').length || 0} 
        />
        <StatsCard 
          icon={<Clock className="size-4 text-amber-500" />} 
          label="Pending" 
          value={subscribers?.filter((s: any) => s.status === 'pending').length || 0} 
        />
        <StatsCard 
          icon={<XCircle className="size-4 text-rose-500" />} 
          label="Unsubscribed" 
          value={subscribers?.filter((s: any) => s.status === 'unsubscribed').length || 0} 
        />
      </div>

      <div className="rounded-3xl border border-border/60 bg-card p-4">
        <div className="mb-4 flex flex-wrap gap-4">
          <div className="flex flex-1 items-center gap-2 rounded-2xl border border-border bg-background px-3 py-2">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by email..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-background px-3 py-2">
            <Filter className="size-4 text-muted-foreground" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-sm outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="unsubscribed">Unsubscribed</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="grid place-items-center py-20">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="grid place-items-center py-20 text-muted-foreground">
            <Mail className="mb-2 size-8 opacity-20" />
            <p>No subscribers found matching your filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-4 font-bold">Email</th>
                  <th className="p-4 font-bold">Status</th>
                  <th className="p-4 font-bold">Joined</th>
                  <th className="p-4 font-bold">Verified</th>
                  <th className="p-4 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredRows.map((s: any) => (
                  <tr key={s.id} className="group transition-colors hover:bg-muted/20">
                    <td className="p-4 font-medium">{s.email}</td>
                    <td className="p-4">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {new Date(s.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {s.verified_at ? new Date(s.verified_at).toLocaleDateString() : "—"}
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => {
                          if (window.confirm("Delete this subscriber?")) {
                            deleteMutation.mutate(s.id);
                          }
                        }}
                        className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-500"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatsCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: number }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-bold tabular-nums">{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-600 border-emerald-100",
    pending: "bg-amber-50 text-amber-600 border-amber-100",
    unsubscribed: "bg-slate-50 text-slate-600 border-slate-100",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${styles[status]}`}>
      {status}
    </span>
  );
}
