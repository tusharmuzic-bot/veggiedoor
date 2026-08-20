import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users, Loader2, Plus, X, UserPlus, Check, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatINR } from "@/lib/veggie-data";
import {
  listAdminCustomers,
  createTestCustomer,
  createStoreAdminAccount,
  type AdminCustomerRow,
} from "@/lib/admin-customers.functions";
import { CustomerQuickView } from "@/components/admin/CustomerQuickView";

export const Route = createFileRoute("/admin/customers")({
  validateSearch: (search: Record<string, unknown>): {
    customerId?: string;
  } => ({
    customerId: (search.customerId as string) || undefined,
  }),
  component: AdminCustomers,
});

type Row = AdminCustomerRow;

function AdminCustomers() {
  const searchParams = Route.useSearch();
  const { customerId: searchCustomerId } = searchParams;
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ name: "", email: "", password: "" });
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminForm, setAdminForm] = useState({ name: "", email: "", password: "", phone: "" });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchCustomers = useServerFn(listAdminCustomers);
  const createCustomerFn = useServerFn(createTestCustomer);
  const createStoreAdminFn = useServerFn(createStoreAdminAccount);
  
  const q = useQuery({ queryKey: ["admin-customers"], queryFn: () => fetchCustomers() });

  const addMutation = useMutation({
    mutationFn: (data: typeof addForm) => createCustomerFn({ data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-customers"] });
      toast.success("Test customer created");
      setShowAddModal(false);
    },
    onError: (e: Error) => toast.error(e.message)
  });

  const storeAdminMutation = useMutation({
    mutationFn: (data: typeof adminForm) => createStoreAdminFn({ data }),
    onSuccess: (res: { existed: boolean }) => {
      qc.invalidateQueries({ queryKey: ["admin-customers"] });
      toast.success(
        res.existed
          ? "Existing account upgraded to store admin"
          : "Store admin account created — you can sign in with it now",
      );
      setShowAdminModal(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });


  const rows = ((q.data ?? []) as Row[]).filter((r) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.name?.toLowerCase().includes(s) ||
      r.email?.toLowerCase().includes(s) ||
      r.phone?.toLowerCase().includes(s)
    );
  });

  const isQuickViewOpen = !!searchCustomerId;
  const selectedCustomerId = searchCustomerId || null;

  const setIsQuickViewOpen = (open: boolean) => {
    navigate({
      search: { ...searchParams, customerId: open ? selectedCustomerId : undefined } as any,
    });
  };

  const setSelectedCustomerId = (id: string | null) => {
    navigate({
      search: { 
        ...searchParams, 
        customerId: id || undefined,
        // When opening a customer, we might want to ensure other params are stable
      } as any,
    });
  };

  return (
    <section>
      <CustomerQuickView
        customerId={selectedCustomerId}
        isOpen={isQuickViewOpen}
        onClose={() => setSelectedCustomerId(null)}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Customers ({q.data?.length ?? 0})</h2>
        <div className="flex gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email or phone…"
            className="rounded-full border border-border bg-background px-4 py-2 text-sm"
          />
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <UserPlus className="size-4" /> Add Test Customer
          </button>
          <button
            onClick={() => setShowAdminModal(true)}
            className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
          >
            <ShieldCheck className="size-4" /> Add Store Admin
          </button>
        </div>
      </div>

      {showAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-card border border-border p-6 shadow-2xl">
            <h3 className="text-lg font-bold">Add Store Admin</h3>
            <p className="mt-1 mb-4 text-xs text-muted-foreground">
              Creates a real owner login with full admin access to products, orders and settings.
              If the email already exists, its password is reset and the admin role is granted.
            </p>
            <div className="space-y-4">
              <input placeholder="Full Name" className="w-full p-2 border rounded-xl" value={adminForm.name} onChange={(e) => setAdminForm(p => ({ ...p, name: e.target.value }))} />
              <input placeholder="Email" type="email" className="w-full p-2 border rounded-xl" value={adminForm.email} onChange={(e) => setAdminForm(p => ({ ...p, email: e.target.value }))} />
              <input placeholder="Phone (optional)" className="w-full p-2 border rounded-xl" value={adminForm.phone} onChange={(e) => setAdminForm(p => ({ ...p, phone: e.target.value }))} />
              <input placeholder="Password (min 10 characters)" type="password" className="w-full p-2 border rounded-xl" value={adminForm.password} onChange={(e) => setAdminForm(p => ({ ...p, password: e.target.value }))} />
              <div className="flex gap-2 pt-2">
                <button onClick={() => setShowAdminModal(false)} className="flex-1 py-2 border rounded-full font-bold">Cancel</button>
                <button
                  onClick={() => storeAdminMutation.mutate(adminForm)}
                  disabled={storeAdminMutation.isPending}
                  className="flex-1 py-2 bg-primary text-primary-foreground rounded-full font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {storeAdminMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />} Create
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-card border border-border p-6 shadow-2xl">
            <h3 className="text-lg font-bold mb-4">Create Test Customer</h3>
            <div className="space-y-4">
              <input placeholder="Full Name" className="w-full p-2 border rounded-xl" onChange={(e) => setAddForm(p => ({ ...p, name: e.target.value }))} />
              <input placeholder="Email" type="email" className="w-full p-2 border rounded-xl" onChange={(e) => setAddForm(p => ({ ...p, email: e.target.value }))} />
              <input placeholder="Password" type="password" className="w-full p-2 border rounded-xl" onChange={(e) => setAddForm(p => ({ ...p, password: e.target.value }))} />
              <div className="flex gap-2 pt-2">
                <button onClick={() => setShowAddModal(false)} className="flex-1 py-2 border rounded-full font-bold">Cancel</button>
                <button 
                  onClick={() => addMutation.mutate(addForm)} 
                  disabled={addMutation.isPending}
                  className="flex-1 py-2 bg-primary text-white rounded-full font-bold flex items-center justify-center gap-2"
                >
                  {addMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Create
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {q.isLoading ? (
        <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Users className="mx-auto size-8 text-primary" />
          <p className="mt-2">No customers match.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/60 bg-card">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Email</th>
                <th className="px-4 py-3 text-left">Phone</th>
                <th className="px-4 py-3 text-left">Orders</th>
                <th className="px-4 py-3 text-left">Spend</th>
                <th className="px-4 py-3 text-left">Last order</th>
                <th className="px-4 py-3 text-left">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => setSelectedCustomerId(r.id)}
                  onMouseEnter={() => {
                    qc.prefetchQuery({
                      queryKey: ["admin-customer-detail", r.id],
                      staleTime: 1000 * 60 * 5,
                    });
                  }}
                  onFocus={() => {
                    qc.prefetchQuery({
                      queryKey: ["admin-customer-detail", r.id],
                      staleTime: 1000 * 60 * 5,
                    });
                  }}
                  className="cursor-pointer transition-colors hover:bg-muted/20"
                >
                  <td className="px-4 py-3 font-semibold">{r.name ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.email ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.phone ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums">{r.orders}</td>
                  <td className="px-4 py-3 tabular-nums">{formatINR(r.spend)}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.last_order ? new Date(r.last_order).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
