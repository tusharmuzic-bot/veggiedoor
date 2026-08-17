import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Phone, CheckCircle2, Loader2, ArrowRight, User, Truck } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/veggie/Header";
import { useAuth } from "@/hooks/use-auth";
import { completeOnboarding, getOnboardingStatus } from "@/lib/rider.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/rider/onboarding")({
  component: RiderOnboardingPage,
  head: () => ({
    meta: [
      { title: "Rider Onboarding · VeggieDoor" },
      { name: "robots", content: "noindex, nofollow" }
    ],
  }),
});

function RiderOnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const getStatus = useServerFn(getOnboardingStatus);
  const finishOnboarding = useServerFn(completeOnboarding);

  const { data: status, isLoading: statusLoading, isSuccess: isHydratedStatus } = useQuery({
    queryKey: ["rider-onboarding-status", user?.id],
    queryFn: () => getStatus(),
    enabled: !!user,
  });

  const [step, setStep] = useState(0); // 0: Welcome, 1: Details, 2: Photo, 3: Review
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);


  // If already completed, redirect to dashboard
  if (status?.onboarding_completed) {
    navigate({ to: "/rider/dashboard" as any });
  }

  // Auto-fill from profile
  useEffect(() => {
    if (status?.phone && !phone) setPhone(status.phone);
    if (status?.name && !name) setName(status.name);
  }, [status]);



  const uploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `rider-photos/${user.id}-${Math.random()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('public')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('public')
        .getPublicUrl(filePath);

      setPhotoUrl(publicUrl);
      toast.success("Photo uploaded successfully!");
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const logOnboardingStep = async (stepName: string, meta: any = {}) => {
    if (!user) return;
    try {
      await supabase.from("rider_logs").insert({
        rider_id: user.id,
        action: 'onboarding_step',
        metadata: { step: stepName, ...meta }
      });
    } catch (e) {
      console.error("Failed to log onboarding step:", e);
    }
  };

  useEffect(() => {
    if (user && isHydratedStatus) {
       logOnboardingStep('welcome', { current_step: step });
    }
  }, [user, isHydratedStatus]);

  const onboardingMutation = useMutation({
    mutationFn: () => finishOnboarding({ 
      data: { 
        name,
        phone, 
        photo_url: photoUrl 
      } 
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rider-onboarding-status"] });
      queryClient.invalidateQueries({ queryKey: ["rider-profile"] });
      toast.success("Onboarding complete! Welcome to the team.");
      navigate({ to: "/rider/dashboard" as any });
    },
    onError: (err: any) => toast.error(err.message || "Failed to complete onboarding"),
  });


  if (statusLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
        <Loader2 className="size-10 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground font-medium">Preparing onboarding...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <Header />
      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-24 pb-32 relative z-0">
        <div className="mb-8 text-center">
          <h1 className="font-serif text-3xl font-normal mb-2">Welcome, {status?.name || 'Partner'}</h1>
          <p className="text-muted-foreground text-sm">Let's get you ready for your first delivery.</p>
          
          <div className="flex items-center justify-center gap-2 mt-6">
            {[1, 2, 3].map((s) => (
              <div 
                key={s} 
                className={`h-1 w-8 rounded-full transition-colors ${step >= s ? 'bg-primary' : 'bg-muted-foreground/20'}`}
              />
            ))}
          </div>
        </div>

        <div className="bg-card rounded-3xl border border-border/60 p-8 shadow-sm">
          {step === 0 && (
            <div className="space-y-6 text-center">
              <div className="size-24 bg-primary/10 text-primary rounded-4xl grid place-items-center mx-auto ring-1 ring-primary/20 mb-6">
                <Truck className="size-12" />
              </div>
              <div className="space-y-2">
                <h2 className="font-serif text-2xl">Welcome to the Fleet</h2>
                <p className="text-sm text-muted-foreground px-4">
                  We're excited to have you onboard. Complete these quick steps to start accepting deliveries.
                </p>
              </div>
              <div className="space-y-4 pt-4">
                <div className="flex items-center gap-4 text-left p-4 rounded-2xl bg-muted/30 border border-border/40">
                  <div className="size-10 rounded-xl bg-white shadow-sm grid place-items-center flex-shrink-0">
                    <User className="size-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-bold">Profile Details</p>
                    <p className="text-[10px] text-muted-foreground">Verify your name and contact info</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-left p-4 rounded-2xl bg-muted/30 border border-border/40">
                  <div className="size-10 rounded-xl bg-white shadow-sm grid place-items-center flex-shrink-0">
                    <Camera className="size-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-bold">Rider Photo</p>
                    <p className="text-[10px] text-muted-foreground">Used for customer identification</p>
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setStep(1);
                  logOnboardingStep('details_view');
                }}
                className="w-full py-4 rounded-full bg-primary text-white font-bold text-sm shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2 mt-4"
              >
                Start Onboarding
                <ArrowRight className="size-4" />
              </button>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center space-y-4">
                <div className="size-20 bg-primary/10 text-primary rounded-3xl grid place-items-center mx-auto ring-1 ring-primary/20">
                  <User className="size-10" />
                </div>
                <div>
                  <h2 className="font-bold text-lg">Verify your details</h2>
                  <p className="text-xs text-muted-foreground mt-1">Make sure your information is correct.</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-muted/50 border border-border/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
                      placeholder="Your full name"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">Phone Number</label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-muted/50 border border-border/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
                      placeholder="+91 00000 00000"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(0)}
                  className="flex-1 py-3.5 rounded-full border border-border text-xs font-bold hover:bg-muted transition-all"
                >
                  Back
                </button>
                <button
                  id="next-step-button"
                  onClick={() => {
                    if (phone.length >= 10 && name.length >= 2) {
                      setStep(2);
                      logOnboardingStep('photo_view');
                    } else {
                      toast.error("Please enter a valid name and phone number");
                    }
                  }}
                  className="flex-[2] py-4 rounded-full bg-primary text-white font-bold text-sm shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  Next Step
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center space-y-4">
                {photoUrl ? (
                  <div className="size-32 rounded-3xl overflow-hidden mx-auto ring-4 ring-primary/20">
                    <img src={photoUrl} alt="Rider Photo" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="size-32 bg-primary/10 text-primary rounded-3xl grid place-items-center mx-auto ring-1 ring-primary/20">
                    {isUploading ? <Loader2 className="size-8 animate-spin" /> : <Camera className="size-10" />}
                  </div>
                )}
                <div>
                  <h2 className="font-bold text-lg">Rider Photo</h2>
                  <p className="text-xs text-muted-foreground mt-1">Take a clear photo for your partner ID.</p>
                </div>
              </div>

              <input 
                type="file" 
                accept="image/*" 
                capture="user"
                className="hidden" 
                ref={fileInputRef}
                onChange={uploadPhoto}
              />

              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="w-full py-4 rounded-full border-2 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 transition-all flex flex-col items-center justify-center gap-1 group"
              >
                <span className="text-xs font-bold text-muted-foreground group-hover:text-primary">
                  {photoUrl ? 'Change Photo' : 'Capture / Upload Photo'}
                </span>
                <span className="text-[10px] text-muted-foreground/60">Max size 2MB</span>
              </button>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 py-3.5 rounded-full border border-border text-xs font-bold hover:bg-muted transition-all"
                >
                  Back
                </button>
                <button
                  disabled={!photoUrl || isUploading}
                  onClick={() => {
                    setStep(3);
                    logOnboardingStep('review_view');
                  }}
                  className="flex-[2] py-3.5 rounded-full bg-primary text-white font-bold text-xs shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
                >
                  Confirm Photo
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div className="text-center space-y-4">
                <div className="size-20 bg-emerald-100 text-emerald-600 rounded-3xl grid place-items-center mx-auto">
                  <CheckCircle2 className="size-10" />
                </div>
                <div>
                  <h2 className="font-bold text-lg">All set!</h2>
                  <p className="text-xs text-muted-foreground mt-1">Review your details before finishing.</p>
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-2xl bg-muted/50 border border-border/40">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-bold">{name}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Phone</span>
                  <span className="font-bold">{phone}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Role</span>
                  <span className="font-bold">Delivery Partner</span>
                </div>
              </div>

              <button
                onClick={() => onboardingMutation.mutate()}
                disabled={onboardingMutation.isPending}
                className="w-full py-4 rounded-full bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-500/20 hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                {onboardingMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                Complete Onboarding
              </button>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}