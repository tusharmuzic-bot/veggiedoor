import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { UserCog, Shield, Search, X, Check, Mail, Plus, Loader2 } from "lucide-react";
import { inviteAndGrantRole } from "@/lib/admin-role.functions";
import { useServerFn } from "@tanstack/react-start";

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
  const [q, setQ] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<AppRole>("content_editor");
  const [isInviting, setIsInviting] = useState(false);
  const inviteFn = useServerFn(inviteAndGrantRole);

  const { data: users, isLoading } = useQuery({
    queryKey: ["admin-role-users"],
    queryFn: async () => {
      const [profiles, roles] = await Promise.all([
        supabase.from("profiles").select("id, display_name, avatar_url"),
        supabase.from("user_roles").select("user_id, role"),
      ]);

      // Fetch emails for existing users so we can show them
      const { data: authList } = await supabase.auth.admin.listUsers();
      const emailMap = new Map<string, string>();
      authList?.users?.forEach(u => emailMap.set(u.id, u.email || ""));

      const byUser = new Map<string, AppRole[]>();
      for (const r of roles.data ?? []) {
        const arr = byUser.get(r.user_id) ?? [];
        arr.push(r.role as AppRole);
        byUser.set(r.user_id, arr);
      }
      return (profiles.data ?? []).map((p) => ({ 
        ...p, 
        email: emailMap.get(p.id) || "",
        roles: byUser.get(p.id) ?? [] 
      }));
    },
  });

  const onInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail) return;
    setIsInviting(true);
    try {
      const res = await inviteFn({ data: { email: inviteEmail, role: inviteRole } } as any);
      toast.success(`Invite sent to ${inviteEmail} with ${inviteRole} role`);
      setInviteEmail("");
      qc.invalidateQueries({ queryKey: ["admin-role-users"] });
    } catch (err: any) {
      toast.error(err.message || "Failed to invite user");
    } finally {
      setIsInviting(false);
    }
  };

  const toggle = async (userId: string, role: AppRole, has: boolean) => {
    if (has) {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId)
        .eq("role", role);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Removed ${role}`);
    } else {
      const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Granted ${role}`);
    }
    qc.invalidateQueries({ queryKey: ["admin-role-users"] });
  };

  const filtered = (users ?? []).filter(
    (u) => 
      !q || 
      (u.display_name ?? "").toLowerCase().includes(q.toLowerCase()) || 
      (u.email ?? "").toLowerCase().includes(q.toLowerCase()) ||
      u.id.includes(q),
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-serif text-3xl md:text-4xl">Roles & access</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Assign roles to users. Super Admin bypasses every check.
        </p>
      </div>

      <section className="mb-6 rounded-3xl border border-border/60 bg-card p-5">
        <h2 className="mb-3 flex items-center gap-2 font-serif text-xl">
          <Shield className="size-5 text-primary" /> Role definitions
        </h2>
        <div className="grid gap-2 md:grid-cols-2">
          {ALL_ROLES.map((r) => (
            <div key={r} className="flex items-start gap-3 rounded-xl border border-border/50 p-3">
              <span className="mt-0.5 rounded-md bg-primary/10 px-2 py-1 text-[10px] font-bold uppercase text-primary">
                {r}
              </span>
              <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[r]}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        {/* Search */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Search Users</label>
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5 shadow-sm">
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
          <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Grant Role to Email</label>
          <form onSubmit={onInvite} className="flex items-center gap-2 rounded-2xl border border-border bg-card p-1 shadow-sm">
            <div className="flex flex-1 items-center gap-2 px-3">
              <Mail className="size-4 text-muted-foreground" />
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Enter user email…"
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as AppRole)}
              className="bg-transparent px-2 text-xs font-semibold outline-none border-x border-border/50"
            >
              {ALL_ROLES.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={isInviting || !inviteEmail}
              className="flex items-center gap-2 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isInviting ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
              Grant
            </button>
          </form>
          <p className="px-1 text-[10px] text-muted-foreground">
            Invited users will receive an email to set their password. Existing users get roles instantly.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-4 text-left font-bold tracking-wider">User Identity</th>
              <th className="p-4 text-left font-bold tracking-wider">Assigned Permissions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filtered.map((u) => (
              <tr key={u.id} className="group hover:bg-muted/30">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    {u.avatar_url ? (
                      <img src={u.avatar_url} alt="" className="size-10 rounded-full object-cover shadow-sm" />
                    ) : (
                      <div className="grid size-10 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary shadow-inner">
                        {(u.display_name ?? u.email ?? "?").slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-foreground">{u.display_name ?? "Unnamed"}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                      <p className="text-[10px] text-muted-foreground/60 font-mono mt-0.5">{u.id}</p>
                    </div>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_ROLES.map((r) => {
                      const has = u.roles.includes(r);
                      return (
                        <button
                          key={r}
                          onClick={() => toggle(u.id, r, has)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${has ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted"}`}
                        >
                          {has && <Check className="size-3" />} {r}
                        </button>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={2} className="p-10 text-center text-sm text-muted-foreground">
                  <UserCog className="mx-auto mb-2 size-8" />
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
