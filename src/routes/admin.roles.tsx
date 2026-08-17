import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  UserCog, 
  Shield, 
  Search, 
  X, 
  Check, 
  Mail, 
  Plus, 
  Loader2, 
  History, 
  Calendar, 
  Download,
  Filter,
  ArrowUpDown,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Save
} from "lucide-react";

import { inviteAndGrantRole, listRoleAudit, removeUserRole } from "@/lib/admin-role.functions";
import { 
  getRoleEmailTemplates, 
  saveRoleEmailTemplates, 
  listRoleEmailLogs,
  resendRoleEmail,
  type RoleEmailTemplates 
} from "@/lib/role-notifications.functions";

import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";

export const Route = createFileRoute("/admin/roles")({
  component: RolesAdmin,
  head: () => ({
    meta: [{ title: "Roles & Access · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

const ALL_ROLES = [
  "customer",
  "content_editor",
  "customer_support",
  "inventory_manager",
  "order_manager",
  "delivery_manager",
  "marketing_manager",
  "admin",
  "super_admin",
] as const;
type AppRole = (typeof ALL_ROLES)[number];

const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  customer: "Regular shopper — default role for all sign-ups.",
  content_editor: "Can create and edit blog posts and recipes.",
  customer_support: "Can read messages and manage support inbox.",
  inventory_manager: "Can manage products, categories, and stock.",
  order_manager: "Can view and update order statuses.",
  delivery_manager: "Can dispatch and track deliveries.",
  marketing_manager: "Manages coupons, banners, and campaigns.",
  admin: "Full access to the admin panel.",
  super_admin: "God mode — bypasses every role check.",
};

function RolesAdmin() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<"users" | "invitations" | "audit" | "emails" | "logs">("users");
  const [q, setQ] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<AppRole>("content_editor");
  const [expiresAt, setExpiresAt] = useState("");
  const [isInviting, setIsInviting] = useState(false);
  
  const inviteFn = useServerFn(inviteAndGrantRole);
  const auditFn = useServerFn(listRoleAudit);
  const removeFn = useServerFn(removeUserRole);

  // Users & Roles Query
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ["admin-role-users"],
    queryFn: async () => {
      const [profiles, roles] = await Promise.all([
        supabase.from("profiles").select("id, display_name, avatar_url"),
        supabase.from("user_roles").select("*"),
      ]);

      const { data: authList } = await supabase.auth.admin.listUsers();
      const emailMap = new Map<string, string>();
      authList?.users?.forEach(u => emailMap.set(u.id, u.email || ""));

      const byUser = new Map<string, any[]>();
      for (const r of roles.data ?? []) {
        const arr = byUser.get(r.user_id) ?? [];
        arr.push(r);
        byUser.set(r.user_id, arr);
      }
      return (profiles.data ?? []).map((p) => ({ 
        ...p, 
        email: emailMap.get(p.id) || "",
        roles: byUser.get(p.id) ?? [] 
      }));
    },
  });

  // Audit Logs Query
  const { data: auditLogs, isLoading: auditLoading } = useQuery({
    queryKey: ["admin-role-audit"],
    queryFn: () => auditFn(),
    enabled: activeTab === "audit",
  });

  const onInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail) return;
    
    // Prevent non-super_admins from even trying to grant super_admin
    if (inviteRole === 'super_admin' && !(Route.useLoaderData() as any)?.roles?.includes('super_admin')) {
      toast.error("Only Super Admins can grant the Super Admin role.");
      return;
    }

    setIsInviting(true);
    try {
      await inviteFn({ 
        data: { 
          email: inviteEmail, 
          role: inviteRole,
          expiresAt: expiresAt || null
        } 
      } as any);
      toast.success(`Invite sent to ${inviteEmail} with ${inviteRole} role`);
      setInviteEmail("");
      setExpiresAt("");
      qc.invalidateQueries({ queryKey: ["admin-role-users"] });
      qc.invalidateQueries({ queryKey: ["admin-role-audit"] });
    } catch (err: any) {
      toast.error(err.message || "Failed to invite user");
    } finally {
      setIsInviting(false);
    }
  };

  const toggle = async (userId: string, role: string, has: boolean) => {
    // Prevent revoking/granting super_admin unless user is super_admin
    const userRoles = (users ?? []).find(u => u.id === (Route.useLoaderData() as any).userId)?.roles?.map((r: any) => r.role) || [];
    const isSuper = userRoles.includes('super_admin');

    if (role === 'super_admin' && !isSuper) {
      toast.error("Access Denied: Only Super Admins can manage the Super Admin role.");
      return;
    }

    if (has) {
      if (!window.confirm(`Are you sure you want to revoke the ${role} role?`)) return;
      try {
        await removeFn({ data: { userId, role } });
        toast.success(`Removed ${role}`);
      } catch (err: any) {
        toast.error(err.message || "Failed to remove role");
        return;
      }
    } else {
      try {
        await inviteFn({ 
          data: { 
            email: filteredUsers.find(u => u.id === userId)?.email || "", 
            role,
            expiresAt: null
          } 
        } as any);
        toast.success(`Granted ${role}`);
      } catch (err: any) {
        toast.error(err.message || "Failed to grant role");
        return;
      }
    }
    qc.invalidateQueries({ queryKey: ["admin-role-users"] });
    qc.invalidateQueries({ queryKey: ["admin-role-audit"] });
  };

  const filteredUsers = useMemo(() => {
    return (users ?? []).filter(
      (u) => 
        !q || 
        (u.display_name ?? "").toLowerCase().includes(q.toLowerCase()) || 
        (u.email ?? "").toLowerCase().includes(q.toLowerCase()) ||
        u.id.includes(q),
    );
  }, [users, q]);

  const pendingInvites = useMemo(() => {
    const invites: any[] = [];
    (users ?? []).forEach(u => {
      u.roles.forEach((r: any) => {
        if (r.status === 'sent' || r.status === 'expired') {
          invites.push({ ...r, email: u.email, displayName: u.display_name });
        }
      });
    });
    return invites.sort((a, b) => new Date(b.invited_at || 0).getTime() - new Date(a.invited_at || 0).getTime());
  }, [users]);

  const exportAudit = () => {
    if (!auditLogs) return;
    const headers = ["ID", "Actor Email", "Action", "Entity", "Date", "Details"];
    const rows = auditLogs.map(log => [
      log.id,
      log.actor_email,
      log.action,
      log.entity,
      log.created_at,
      JSON.stringify(log.metadata)
    ]);
    
    const csvContent = "data:text/csv;charset=utf-8," + 
      headers.join(",") + "\n" + 
      rows.map(e => e.join(",")).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `role_audit_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-serif text-3xl md:text-4xl">Roles & access</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage user permissions, track invitations, and audit access changes.
          </p>
        </div>
        
        <div className="flex bg-muted/50 p-1 rounded-2xl w-fit">
          <button 
            onClick={() => setActiveTab("users")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeTab === 'users' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            Users
          </button>
          <button 
            onClick={() => setActiveTab("invitations")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${activeTab === 'invitations' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            Invitations
            {pendingInvites.length > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                {pendingInvites.length}
              </span>
            )}
          </button>
          <button 
            onClick={() => setActiveTab("audit")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeTab === 'audit' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            Audit Log
          </button>
          <button 
            onClick={() => setActiveTab("emails")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeTab === 'emails' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            Email Templates
          </button>
          <button 
            onClick={() => setActiveTab("logs")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeTab === 'logs' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            Email Logs
          </button>
        </div>
      </div>

      {/* Role Definitions - Only on Users tab */}
      {activeTab === "users" && (
        <section className="rounded-3xl border border-border/60 bg-card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-serif text-xl">
            <Shield className="size-5 text-primary" /> Role definitions
          </h2>
          <div className="grid gap-2 md:grid-cols-3">
            {ALL_ROLES.map((r) => (
              <div key={r} className="flex flex-col gap-1 rounded-xl border border-border/50 p-3 bg-muted/20">
                <span className="w-fit rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                  {r}
                </span>
                <p className="text-[11px] text-muted-foreground leading-tight">{ROLE_DESCRIPTIONS[r]}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Content Area */}
      <div className="space-y-6">
        {activeTab === "users" && (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Search */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Search Users</label>
                <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5 shadow-sm focus-within:ring-2 focus-within:ring-primary/20 transition-all">
                  <Search className="size-4 text-muted-foreground" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Filter by name, email or ID…"
                    className="w-full bg-transparent text-sm outline-none"
                  />
                  {q && (
                    <button onClick={() => setQ("")}>
                      <X className="size-4 text-muted-foreground" />
                    </button>
                  )}
                </div>
              </div>

              {/* Invite / Grant New */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Grant / Invite</label>
                <form onSubmit={onInvite} className="flex flex-col gap-2 p-1 bg-card border border-border rounded-2xl shadow-sm sm:flex-row sm:items-center">
                  <div className="flex flex-1 items-center gap-2 px-3 py-2 sm:py-0">
                    <Mail className="size-4 text-muted-foreground" />
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="Enter email…"
                      className="w-full bg-transparent text-sm outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 px-2 border-t sm:border-t-0 sm:border-l border-border/50 py-2 sm:py-0">
                    <Calendar className="size-4 text-muted-foreground" />
                    <input 
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="bg-transparent text-[11px] outline-none w-28"
                      title="Expiry date (optional)"
                    />
                  </div>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as AppRole)}
                    className="bg-transparent px-3 py-2 sm:py-0 text-xs font-semibold outline-none border-t sm:border-t-0 sm:border-x border-border/50 appearance-none"
                  >
                    {ALL_ROLES.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={isInviting || !inviteEmail}
                    className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50"
                  >
                    {isInviting ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
                    Grant
                  </button>
                </form>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border/60">
                    <tr>
                      <th className="p-4 text-left font-bold tracking-wider">User Identity</th>
                      <th className="p-4 text-left font-bold tracking-wider">Active Permissions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {usersLoading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="p-4"><div className="h-10 w-40 bg-muted rounded-lg" /></td>
                          <td className="p-4"><div className="h-10 w-60 bg-muted rounded-lg" /></td>
                        </tr>
                      ))
                    ) : filteredUsers.map((u) => (
                      <tr key={u.id} className="group hover:bg-muted/30 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            {u.avatar_url ? (
                              <img src={u.avatar_url} alt="" className="size-10 rounded-full object-cover ring-2 ring-primary/10 shadow-sm" />
                            ) : (
                              <div className="grid size-10 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary shadow-inner border border-primary/20">
                                {(u.display_name ?? u.email ?? "?").slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-foreground">{u.display_name ?? "Unnamed"}</p>
                              <p className="text-xs text-muted-foreground">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-1.5">
                            {ALL_ROLES.map((r) => {
                              const existing = u.roles.find(role => role.role === r);
                              const has = !!existing;
                              const isExpired = existing?.status === 'expired';
                              
                              return (
                                <div key={r} className="relative group/role">
                                  <button
                                    onClick={() => toggle(u.id, r, has)}
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                                      has 
                                        ? isExpired 
                                          ? "bg-destructive/10 text-destructive border border-destructive/20"
                                          : "bg-primary text-primary-foreground shadow-sm hover:brightness-110" 
                                        : "border border-border text-muted-foreground hover:bg-muted"
                                    }`}
                                  >
                                    {has && !isExpired && <Check className="size-3" />}
                                    {isExpired && <AlertCircle className="size-3" />}
                                    {r}
                                  </button>
                                  {has && existing.expires_at && (
                                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/role:block z-10 w-max">
                                      <div className="bg-foreground text-background text-[10px] px-2 py-1 rounded-md shadow-lg flex items-center gap-1.5">
                                        <Clock className="size-2.5" />
                                        Expires: {format(new Date(existing.expires_at), 'PP')}
                                      </div>
                                      <div className="w-2 h-2 bg-foreground rotate-45 mx-auto -mt-1" />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!usersLoading && filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan={2} className="p-12 text-center text-sm text-muted-foreground">
                          <UserCog className="mx-auto mb-3 size-10 opacity-20" />
                          No users found matching your search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === "invitations" && (
          <div className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border/60">
                  <tr>
                    <th className="p-4 text-left font-bold tracking-wider">Invitee</th>
                    <th className="p-4 text-left font-bold tracking-wider">Role & Status</th>
                    <th className="p-4 text-left font-bold tracking-wider">Sent</th>
                    <th className="p-4 text-left font-bold tracking-wider">Expires</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {pendingInvites.map((invite, i) => (
                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="grid size-8 place-items-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                            {invite.email.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-foreground">{invite.displayName || "Invited User"}</p>
                            <p className="text-xs text-muted-foreground">{invite.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                            {invite.role}
                          </span>
                          {invite.status === 'sent' ? (
                            <span className="flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-500">
                              <Send className="size-2.5" /> Pending
                            </span>
                          ) : invite.status === 'expired' ? (
                            <span className="flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold text-destructive">
                              <AlertCircle className="size-2.5" /> Expired
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-500">
                              <CheckCircle2 className="size-2.5" /> {invite.status}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-xs text-muted-foreground">
                        {invite.invited_at ? format(new Date(invite.invited_at), 'PPP p') : 'Unknown'}
                      </td>
                      <td className="p-4 text-xs">
                        {invite.expires_at ? (
                          <span className={new Date(invite.expires_at) < new Date() ? 'text-destructive font-bold' : 'text-muted-foreground'}>
                            {format(new Date(invite.expires_at), 'PP')}
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic">Never</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {pendingInvites.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-12 text-center text-sm text-muted-foreground">
                        <Mail className="mx-auto mb-3 size-10 opacity-20" />
                        No pending invitations.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "emails" && <RoleEmailEditor />}

        {activeTab === "logs" && <RoleEmailLogs />}

        {activeTab === "audit" && (
          <div className="space-y-4">

            <div className="flex justify-end">
              <button 
                onClick={exportAudit}
                disabled={!auditLogs || auditLogs.length === 0}
                className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold transition-all hover:bg-muted disabled:opacity-50"
              >
                <Download className="size-3" />
                Export CSV
              </button>
            </div>
            
            <div className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border/60">
                    <tr>
                      <th className="p-4 text-left font-bold tracking-wider">Action</th>
                      <th className="p-4 text-left font-bold tracking-wider">Details</th>
                      <th className="p-4 text-left font-bold tracking-wider">By Admin</th>
                      <th className="p-4 text-left font-bold tracking-wider">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {auditLoading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="p-4"><div className="h-6 w-24 bg-muted rounded" /></td>
                          <td className="p-4"><div className="h-6 w-48 bg-muted rounded" /></td>
                          <td className="p-4"><div className="h-6 w-32 bg-muted rounded" /></td>
                          <td className="p-4"><div className="h-6 w-40 bg-muted rounded" /></td>
                        </tr>
                      ))
                    ) : auditLogs?.map((log) => (
                      <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                        <td className="p-4">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            log.action.includes('grant') ? 'bg-green-500/10 text-green-500' : 
                            log.action.includes('invite') ? 'bg-blue-500/10 text-blue-500' :
                            'bg-destructive/10 text-destructive'
                          }`}>
                            {log.action.replace('role.', '')}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="text-xs">
                            <span className="text-muted-foreground">User: </span>
                            <span className="font-mono text-[10px]">{log.entity_id}</span>
                            {log.metadata && typeof log.metadata === 'object' && (
                              <div className="mt-1 flex gap-2">
                                {(log.metadata as any).role && (
                                  <span className="text-[9px] font-bold text-foreground">ROLE: {(log.metadata as any).role}</span>
                                )}
                                {(log.metadata as any).email && (
                                  <span className="text-[9px] font-bold text-foreground">EMAIL: {(log.metadata as any).email}</span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-4 text-xs font-semibold">{log.actor_email || 'System'}</td>
                        <td className="p-4 text-xs text-muted-foreground">{format(new Date(log.created_at), 'PPP p')}</td>
                      </tr>
                    ))}
                    {!auditLoading && auditLogs?.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-12 text-center text-sm text-muted-foreground">
                          <History className="mx-auto mb-3 size-10 opacity-20" />
                          No audit records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RoleEmailLogs() {
  const getLogs = useServerFn(listRoleEmailLogs);
  const resend = useServerFn(resendRoleEmail);
  const qc = useQueryClient();

  const { data: logs, isLoading } = useQuery({
    queryKey: ["role-email-logs"],
    queryFn: () => getLogs(),
  });

  const onResend = async (logId: string) => {
    try {
      await resend({ data: { logId } });
      toast.success("Email resent successfully");
      qc.invalidateQueries({ queryKey: ["role-email-logs"] });
    } catch (err: any) {
      toast.error(err.message || "Failed to resend email");
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border/60">
              <tr>
                <th className="p-4 text-left font-bold tracking-wider">Recipient</th>
                <th className="p-4 text-left font-bold tracking-wider">Type / Status</th>
                <th className="p-4 text-left font-bold tracking-wider">Sent At</th>
                <th className="p-4 text-left font-bold tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading ? (
                [...Array(3)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="p-4"><div className="h-6 w-40 bg-muted rounded" /></td>
                    <td className="p-4"><div className="h-6 w-32 bg-muted rounded" /></td>
                    <td className="p-4"><div className="h-6 w-32 bg-muted rounded" /></td>
                    <td className="p-4"><div className="h-6 w-20 bg-muted rounded" /></td>
                  </tr>
                ))
              ) : logs?.map((log: any) => (
                <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-4">
                    <div className="font-semibold">{log.recipient_email}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{log.role_name}</div>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground">{log.template_type}</span>
                      <span className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        log.status === 'sent' ? 'bg-green-500/10 text-green-500' :
                        log.status === 'failed' ? 'bg-destructive/10 text-destructive' :
                        'bg-blue-500/10 text-blue-500'
                      }`}>
                        {log.status}
                      </span>
                    </div>
                  </td>
                  <td className="p-4 text-xs text-muted-foreground">
                    {log.sent_at ? format(new Date(log.sent_at), 'PPP p') : 'Scheduled'}
                  </td>
                  <td className="p-4">
                    <button
                      onClick={() => onResend(log.id)}
                      className="rounded-lg p-2 text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                      title="Resend email"
                    >
                      <Send className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {!isLoading && logs?.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-12 text-center text-sm text-muted-foreground">
                    <Mail className="mx-auto mb-3 size-10 opacity-20" />
                    No email logs found.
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


function RoleEmailEditor() {
  const getTemplates = useServerFn(getRoleEmailTemplates);
  const saveTemplates = useServerFn(saveRoleEmailTemplates);
  const qc = useQueryClient();

  const { data: templates, isLoading } = useQuery({
    queryKey: ["role-email-templates"],
    queryFn: () => getTemplates(),
  });

  const [form, setForm] = useState<RoleEmailTemplates | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<keyof RoleEmailTemplates>("invitation");
  const [isSaving, setIsSaving] = useState(false);

  useState(() => {
    if (templates) setForm(templates);
  });

  const onSave = async () => {
    if (!form) return;
    setIsSaving(true);
    try {
      await saveTemplates({ data: form });
      toast.success("Email templates updated");
      qc.invalidateQueries({ queryKey: ["role-email-templates"] });
    } catch (err: any) {
      toast.error(err.message || "Failed to save templates");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || (!form && templates)) {
    if (templates && !form) setForm(templates);
    return (
      <div className="grid place-items-center p-12">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!form) return null;

  const current = form[activeSubTab];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
        <div className="mb-6 flex flex-wrap gap-2 border-b border-border/50 pb-4">
          {(["invitation", "expiration", "revocation"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveSubTab(tab)}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all ${
                activeSubTab === tab 
                  ? "bg-primary text-primary-foreground shadow-md" 
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground">Subject Line</label>
              <input
                value={current.subject}
                onChange={(e) => setForm({
                  ...form,
                  [activeSubTab]: { ...current, subject: e.target.value }
                })}
                className="mt-1 w-full rounded-xl border border-border bg-muted/30 px-4 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-muted-foreground">Button Text</label>
              <input
                value={current.buttonText}
                onChange={(e) => setForm({
                  ...form,
                  [activeSubTab]: { ...current, buttonText: e.target.value }
                })}
                className="mt-1 w-full rounded-xl border border-border bg-muted/30 px-4 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Email Body</label>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">{"{name}"}</span>
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">{"{role}"}</span>
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">{"{expiryDate}"}</span>
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">{"{actionLink}"}</span>
                </div>
              </div>
              <textarea
                value={current.body}
                rows={8}
                onChange={(e) => setForm({
                  ...form,
                  [activeSubTab]: { ...current, body: e.target.value }
                })}
                className="w-full rounded-2xl border border-border bg-muted/30 px-4 py-3 text-sm font-medium leading-relaxed outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <button
              onClick={onSave}
              disabled={isSaving}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-primary-foreground shadow-lg transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              Save Template
            </button>
          </div>

          <div className="space-y-4">
            <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">Live Preview</label>
            <div className="rounded-2xl border border-dashed border-border/60 bg-muted/10 p-4">
              <div className="mx-auto max-w-md overflow-hidden rounded-xl border border-border/40 bg-white shadow-2xl">
                <div className="bg-primary p-6 text-center">
                  <h1 className="font-serif text-xl font-bold text-white">VeggieDoor</h1>
                </div>
                <div className="p-8">
                  <h2 className="mb-4 text-lg font-bold text-slate-900">{current.subject.replace("{role}", "Order Manager")}</h2>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                    {current.body
                      .replace("{name}", "John Doe")
                      .replace("{role}", "Order Manager")
                      .replace("{expiryDate}", format(new Date(), 'PP'))
                      .replace("{actionLink}", "https://veggiedoor.com/auth/setup")}
                  </div>
                  <div className="mt-8 text-center">
                    <button className="rounded-full bg-primary px-8 py-3 text-sm font-bold text-white shadow-lg">
                      {current.buttonText}
                    </button>
                  </div>
                  <div className="mt-10 border-t border-slate-100 pt-6 text-center text-[10px] text-slate-400 uppercase tracking-widest">
                    Sent with love by VeggieDoor Admin
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
