import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { User, Phone, CheckCircle2, ChevronLeft, Save, Loader2, Building2, CreditCard, Landmark, AlertCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/veggie/Header";
import { useAuth } from "@/hooks/use-auth";
import { getRiderProfile, updateRiderProfile, getRiderBankDetails, updateRiderBankDetails } from "@/lib/rider.functions";
import { getMyKycDocuments, submitKycDocument } from "@/lib/rider-kyc.functions";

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
  const getBankDetails = useServerFn(getRiderBankDetails);
  const updateBank = useServerFn(updateRiderBankDetails);

  const { data: bankDetails, isLoading: isBankLoading } = useQuery({
    queryKey: ["rider-bank-details", user?.id],
    queryFn: () => getBankDetails(),
    enabled: !!user,
  });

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

  const [bankForm, setBankForm] = useState({
    account_holder_name: "",
    bank_name: "",
    account_number: "",
    ifsc_code: "",
    account_type: "savings" as "savings" | "current"
  });

  useEffect(() => {
    if (bankDetails) {
      setBankForm({
        account_holder_name: bankDetails.account_holder_name || "",
        bank_name: bankDetails.bank_name || "",
        account_number: "", // Don't pre-fill sensitive data
        ifsc_code: bankDetails.ifsc_code || "",
        account_type: (bankDetails.account_type as "savings" | "current") || "savings"
      });
    }
  }, [bankDetails]);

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

  const handleBankSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankForm.account_number) {
      toast.error("Please enter account number to update bank details");
      return;
    }
    updateBankMutation.mutate(bankForm);
  };

  const updateBankMutation = useMutation({
    mutationFn: (data: typeof bankForm) => updateBank({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rider-bank-details"] });
      toast.success("Bank details updated successfully");
      setBankForm(prev => ({ ...prev, account_number: "" }));
    },
    onError: (err: any) => toast.error(err.message || "Failed to update bank details"),
  });

  if (isLoading || isBankLoading) {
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

        <div className="mt-8 bg-card rounded-3xl border border-border/60 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="size-10 rounded-2xl bg-amber-100 text-amber-700 grid place-items-center">
              <Landmark className="size-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm">Bank Payout Details</h2>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Withdrawal Destination</p>
            </div>
          </div>

          <form onSubmit={handleBankSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">Account Holder Name</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <input
                  type="text"
                  required
                  value={bankForm.account_holder_name}
                  onChange={(e) => setBankForm(prev => ({ ...prev, account_holder_name: e.target.value }))}
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-muted/50 border border-border/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
                  placeholder="As per bank records"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">Bank Name</label>
                <div className="relative">
                  <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <input
                    type="text"
                    required
                    value={bankForm.bank_name}
                    onChange={(e) => setBankForm(prev => ({ ...prev, bank_name: e.target.value }))}
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-muted/50 border border-border/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
                    placeholder="e.g. HDFC Bank"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">IFSC Code</label>
                <div className="relative">
                  <Landmark className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={bankForm.ifsc_code}
                    onChange={(e) => setBankForm(prev => ({ ...prev, ifsc_code: e.target.value.toUpperCase() }))}
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-muted/50 border border-border/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
                    placeholder="HDFC0001234"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">Account Number</label>
              <div className="relative">
                <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <input
                  type="password"
                  required
                  value={bankForm.account_number}
                  onChange={(e) => setBankForm(prev => ({ ...prev, account_number: e.target.value }))}
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-muted/50 border border-border/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
                  placeholder={bankDetails?.account_number_masked || "Enter account number"}
                />
              </div>
              {bankDetails?.account_number_masked && (
                <p className="text-[9px] text-muted-foreground ml-1">
                  Current: {bankDetails.account_number_masked}
                </p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-start gap-3">
              <AlertCircle className="size-4 text-amber-600 mt-0.5" />
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[10px] font-bold text-amber-900 uppercase">Verification Status</p>
                  <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                    bankDetails?.verification_status === 'verified' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {bankDetails?.verification_status?.replace('_', ' ') || 'Not Added'}
                  </span>
                </div>
                <p className="text-[10px] text-amber-800/70 leading-relaxed">
                  Payouts are only processed to verified bank accounts. Verification typically takes 24-48 hours.
                </p>
                {bankDetails?.verification_error && (
                  <p className="text-[10px] text-red-600 font-bold mt-1">
                    Error: {bankDetails.verification_error}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={updateBankMutation.isPending}
              className="w-full py-4 rounded-full border border-primary/20 bg-primary/5 text-primary font-bold text-sm hover:bg-primary/10 transition-all flex items-center justify-center gap-2"
            >
              {updateBankMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Update Bank Details
            </button>
          </form>
        </div>

        <RiderKycSection />
        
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

function RiderKycSection() {
  const getKyc = useServerFn(getMyKycDocuments);
  const submitDoc = useServerFn(submitKycDocument);
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: documents, isLoading } = useQuery({
    queryKey: ['my-kyc-docs', user?.id],
    queryFn: () => getKyc(),
    enabled: !!user
  });

  const mutation = useMutation({
    mutationFn: (data: { doc_type: any; doc_number: string; file_url?: string }) => submitDoc({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-kyc-docs'] });
      toast.success("Document submitted successfully");
    },
    onError: (err: any) => toast.error(err.message || "Submission failed")
  });

  const docTypes = [
    { type: 'aadhaar', label: 'Aadhaar Card' },
    { type: 'pan', label: 'PAN Card' },
    { type: 'driving_license', label: 'Driving License' },
    { type: 'vehicle_rc', label: 'Vehicle RC' },
    { type: 'insurance', label: 'Vehicle Insurance' },
    { type: 'bank_proof', label: 'Passbook/Cancelled Cheque' },
  ] as const;

  if (isLoading) return <div className="animate-pulse h-48 bg-muted rounded-3xl mt-8" />;

  return (
    <div className="mt-8 bg-card rounded-3xl border border-border/60 p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-6">
        <div className="size-10 rounded-2xl bg-primary/10 text-primary grid place-items-center">
          <ShieldCheck className="size-5" />
        </div>
        <div>
          <h2 className="font-bold text-sm">KYC & Onboarding</h2>
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Document Verification</p>
        </div>
      </div>

      <div className="space-y-4">
        {docTypes.map(docType => {
          const doc = documents?.find(d => d.doc_type === docType.type);
          return (
            <div key={docType.type} className="p-4 rounded-2xl bg-muted/30 border border-border/40">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold">{docType.label}</span>
                {doc ? (
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase ${
                    doc.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 
                    doc.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                  }`}>{doc.status}</span>
                ) : (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 uppercase">Missing</span>
                )}
              </div>

              {(!doc || doc.status === 'rejected') ? (
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.target as HTMLFormElement;
                    const num = (form.elements.namedItem('doc_number') as HTMLInputElement).value;
                    const url = (form.elements.namedItem('file_url') as HTMLInputElement).value;
                    mutation.mutate({ doc_type: docType.type, doc_number: num, file_url: url });
                  }}
                  className="space-y-3"
                >
                  <input 
                    name="doc_number" 
                    placeholder={`Enter ${docType.label} Number`} 
                    required 
                    className="w-full px-4 py-2 text-xs rounded-xl bg-card border border-border/40 focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all" 
                  />
                  <input 
                    name="file_url" 
                    placeholder="Document Image URL (Cloud Link)" 
                    className="w-full px-4 py-2 text-xs rounded-xl bg-card border border-border/40 focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all" 
                  />
                  <button 
                    type="submit" 
                    disabled={mutation.isPending}
                    className="w-full py-2 bg-primary text-white rounded-xl text-xs font-bold hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    {mutation.isPending && <Loader2 className="size-3 animate-spin" />}
                    Upload & Submit
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span>ID: {doc.doc_number}</span>
                  {doc.reviewer_notes && <span className="text-red-500 font-medium">Note: {doc.reviewer_notes}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
