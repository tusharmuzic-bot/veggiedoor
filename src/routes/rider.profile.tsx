import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { User, Phone, CheckCircle2, ChevronLeft, Save, Loader2, Building2, CreditCard, Landmark, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/veggie/Header";
import { useAuth } from "@/hooks/use-auth";
import { getRiderProfile, updateRiderProfile } from "@/lib/rider.functions";

export const Route = createFileRoute("/rider/profile")({
  component: RiderProfilePage,
  head: () => ({
    meta: [
      { title: "Rider Profile · VeggieDoor" },
      { name: "robots", content: "noindex, nofollow" }
    ],
  }),
});

function RiderProfilePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const getProfile = useServerFn(getRiderProfile);
  const updateProfile = useServerFn(updateRiderProfile);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["rider-profile", user?.id],
    queryFn: () => getProfile(),
    enabled: !!user,
  });

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    is_online: false
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || "",
        phone: profile.phone || "",
        is_online: profile.is_online || false
      });
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: (data: typeof formData) => updateProfile({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rider-profile"] });
      toast.success("Profile updated successfully");
    },
    onError: (err: any) => toast.error(err.message || "Failed to update profile"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
        <Loader2 className="size-10 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground font-medium">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <Header />
      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-24 pb-32">
        <div className="flex items-center gap-4 mb-8">
          <button 
            onClick={() => navigate({ to: "/rider/dashboard" as any })}
            className="p-2 rounded-2xl bg-card border border-border/60 text-muted-foreground hover:text-primary transition-colors"
          >
            <ChevronLeft className="size-5" />
          </button>
          <h1 className="font-bold text-xl font-serif">Rider Profile</h1>
        </div>

        <div className="bg-card rounded-3xl border border-border/60 p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col items-center mb-6">
              <div className="size-20 rounded-3xl bg-primary/10 text-primary grid place-items-center font-bold text-2xl ring-1 ring-primary/20 mb-3">
                {formData.name?.[0] || profile?.name?.[0] || 'R'}
              </div>
              <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Delivery Partner</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">Full Name</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-muted/50 border border-border/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
                    placeholder="Enter your name"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">Phone Number</label>
                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-muted/50 border border-border/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
                    placeholder="Enter phone number"
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between p-4 rounded-2xl bg-muted/30 border border-border/40">
                <div>
                  <p className="text-xs font-bold">Online Status</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Control your availability for orders</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, is_online: !prev.is_online }))}
                  className={`w-12 h-6 rounded-full transition-colors relative ${formData.is_online ? 'bg-emerald-500' : 'bg-slate-300'}`}
                >
                  <div className={`absolute top-1 size-4 bg-white rounded-full transition-all ${formData.is_online ? 'left-7' : 'left-1'}`} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="w-full py-4 rounded-full bg-primary text-white font-bold text-sm shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              {updateMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Save Profile Changes
            </button>
          </form>
        </div>
        
        <div className="mt-8 p-6 rounded-3xl bg-emerald-500/5 border border-emerald-500/10 flex items-start gap-4">
          <div className="size-10 rounded-2xl bg-emerald-500 text-white grid place-items-center flex-shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-emerald-900">Verified Partner</h3>
            <p className="text-[11px] text-emerald-800/70 leading-relaxed mt-1">
              Your profile information is used for order assignments and customer communication during active deliveries.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
