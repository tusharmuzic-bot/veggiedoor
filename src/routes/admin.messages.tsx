import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listSupportTickets, updateTicketStatus } from "@/lib/support.functions";
import { 
  MessageSquare, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Search, 
  Filter,
  User,
  Mail,
  Calendar,
  ChevronRight,
  MoreVertical,
  Loader2
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/messages")({
  component: SupportAdminPage,
  head: () => ({
    meta: [
      { title: "Support Messages · Admin" },
      { name: "robots", content: "noindex, nofollow" }
    ],
  }),
});

function SupportAdminPage() {
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [search, setSearch] = useState("");
  
  const qc = useQueryClient();
  const fetchTickets = useServerFn(listSupportTickets);
  const updateStatus = useServerFn(updateTicketStatus);

  const { data: tickets, isLoading } = useQuery({
    queryKey: ['support-tickets'],
    queryFn: () => fetchTickets()
  });

  const mutation = useMutation({
    mutationFn: (args: { id: string, status: string, notes?: string }) => updateStatus({ data: args }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support-tickets'] });
      toast.success("Ticket status updated");
    },
    onError: (err: any) => toast.error(err.message)
  });

  const filtered = (tickets || []).filter(t => {
    const matchesFilter = filter === 'all' || (filter === 'open' ? !t.is_read : t.is_read);
    const matchesSearch = 
      t.name?.toLowerCase().includes(search.toLowerCase()) || 
      t.email?.toLowerCase().includes(search.toLowerCase()) || 
      t.subject?.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Support Messages</h1>
          <p className="text-sm text-muted-foreground">Manage customer inquiries and support requests.</p>
        </div>
        
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input 
              placeholder="Search tickets..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 border rounded-full text-sm w-full sm:w-64 focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </div>
          <select 
            value={filter}
            onChange={(e) => setFilter(e.target.value as any)}
            className="px-4 py-2 border rounded-full text-sm bg-card outline-none"
          >
            <option value="all">All Status</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 border-2 border-dashed rounded-3xl">
          <MessageSquare className="size-12 mx-auto mb-4 opacity-20" />
          <p className="text-muted-foreground">No support messages found.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((ticket: any) => (
            <div key={ticket.id} className="group rounded-2xl border border-border/60 bg-card p-6 shadow-sm hover:shadow-md transition-all">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                <div className="space-y-4 flex-1">
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      ticket.is_read ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {ticket.is_read ? 'Resolved' : 'Open'}
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="size-3" />
                      {format(new Date(ticket.created_at), "MMM d, h:mm a")}
                    </span>
                  </div>
                  
                  <div>
                    <h3 className="text-lg font-bold text-foreground">{ticket.subject}</h3>
                    <p className="mt-2 text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                      {ticket.message}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <div className="flex items-center gap-2 text-xs">
                      <div className="size-6 rounded-full bg-primary/10 grid place-items-center text-primary font-bold">
                        {ticket.name?.[0]}
                      </div>
                      <span className="font-semibold">{ticket.name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Mail className="size-3" />
                      {ticket.email}
                    </div>
                  </div>
                </div>

                <div className="lg:w-64 space-y-4 pt-4 lg:pt-0 lg:border-l lg:pl-6 border-border/40">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Admin Notes</label>
                    <textarea 
                      defaultValue={ticket.admin_notes || ""}
                      onBlur={(e) => {
                        if (e.target.value !== (ticket.admin_notes || "")) {
                          mutation.mutate({ id: ticket.id, status: ticket.is_read ? 'resolved' : 'open', notes: e.target.value });
                        }
                      }}
                      className="w-full text-xs p-3 rounded-xl border bg-muted/30 focus:bg-background transition-all outline-none resize-none"
                      placeholder="Add resolution notes..."
                      rows={3}
                    />
                  </div>
                  
                  <button 
                    onClick={() => mutation.mutate({ 
                      id: ticket.id, 
                      status: ticket.is_read ? 'open' : 'resolved',
                      notes: ticket.admin_notes 
                    })}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                      ticket.is_read 
                        ? 'bg-muted text-foreground hover:bg-border' 
                        : 'bg-emerald-500 text-white hover:bg-emerald-600'
                    }`}
                  >
                    {ticket.is_read ? <Clock className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
                    {ticket.is_read ? 'Mark as Open' : 'Mark Resolved'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
