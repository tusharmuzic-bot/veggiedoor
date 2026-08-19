import { createFileRoute, Link } from "@tanstack/react-router";
import { Briefcase, MapPin, Heart, Zap, Users, Leaf, Truck, ArrowRight, Loader2, CheckCircle2, Upload, IndianRupee, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/veggie/PageShell";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { submitRiderApplication } from "@/lib/recruitment.functions";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { submitRiderApplication } from "@/lib/recruitment.functions";
import { toast } from "sonner";

const ROLES = [
  {
    title: "Senior Product Engineer",
    team: "Engineering",
    type: "Full-time",
    location: "Jammu / Remote",
  },
  { title: "Operations Lead", team: "Operations", type: "Full-time", location: "Jammu" },
  { title: "Farm Sourcing Manager", team: "Supply", type: "Full-time", location: "Jammu" },
  { title: "Product Designer", team: "Design", type: "Full-time", location: "Remote (IST)" },
  { title: "Delivery Partner (Rider)", team: "Fleet", type: "Full-time", location: "Jammu", isRider: true },
  { title: "Customer Happiness", team: "Support", type: "Full-time", location: "Jammu" },
];

export const Route = createFileRoute("/careers")({
  head: () => ({
    meta: [
      { title: "Careers — VeggieDoor" },
      {
        name: "description",
        content:
          "Join VeggieDoor and help modernise farm-to-home delivery across Jammu. Open roles in engineering, operations, design and supply.",
      },
      { property: "og:title", content: "Careers — VeggieDoor" },
      {
        property: "og:description",
        content:
          "Help modernise farm-to-home delivery across Jammu. Open roles across engineering, ops and design.",
      },
      { property: "og:url", content: "https://www.veggiedoor.com/careers" },
    ],
    links: [{ rel: "canonical", href: "https://www.veggiedoor.com/careers" }],
  }),
  component: CareersPage,
});

const perks = [
  { Icon: Heart, title: "Full health cover", desc: "Family floater + mental-wellness stipend." },
  { Icon: Zap, title: "Fast decisions", desc: "Small teams, short docs, weekly ship." },
  { Icon: Users, title: "Learning budget", desc: "₹40k/year for books, courses and conferences." },
  {
    Icon: Leaf,
    title: "Fresh produce every week",
    desc: "A weekly VeggieDoor basket on the house.",
  },
];

function CareersPage() {
  const [showRiderForm, setShowRiderForm] = useState(false);
  const submitApplication = useServerFn(submitRiderApplication);

  const mutation = useMutation({
    mutationFn: (data: { 
      name: string; 
      email: string; 
      phone: string; 
      vehicle_type?: string; 
      experience_years?: string;
      photo_url?: string;
      kyc_documents_url?: Record<string, string>;
    }) => submitApplication({ data }),
    onSuccess: () => {
      toast.success("Application submitted successfully!");
      setShowRiderForm(false);
      setUploading(false);
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to submit application");
      setUploading(false);
    },
  });

  const [uploading, setUploading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setUploading(true);
    const formData = new FormData(e.currentTarget);
    
    // File upload logic for KYC and Photo
    let photoUrl = "";
    const kycDocs: Record<string, string> = {};

    try {
      const photoFile = formData.get("photo") as File;
      const kycFile = formData.get("kyc_doc") as File;

      if (photoFile && photoFile.size > 0) {
        const path = `applications/photos/${Date.now()}-${photoFile.name}`;
        const { data, error } = await supabase.storage.from("rider-assets").upload(path, photoFile);
        if (error) throw error;
        photoUrl = supabase.storage.from("rider-assets").getPublicUrl(data.path).data.publicUrl;
      }

      if (kycFile && kycFile.size > 0) {
        const path = `applications/kyc/${Date.now()}-${kycFile.name}`;
        const { data, error } = await supabase.storage.from("rider-assets").upload(path, kycFile);
        if (error) throw error;
        kycDocs["id_proof"] = supabase.storage.from("rider-assets").getPublicUrl(data.path).data.publicUrl;
      }

      await mutation.mutateAsync({
        name: formData.get("name") as string,
        email: formData.get("email") as string,
        phone: formData.get("phone") as string,
        vehicle_type: formData.get("vehicle_type") as string,
        experience_years: formData.get("experience_years") as string,
        photo_url: photoUrl,
        kyc_documents_url: kycDocs,
      });
    } catch (err: any) {
      toast.error("File upload failed: " + err.message);
      setUploading(false);
    }
  };

  return (
    <PageShell
      eyebrow="We're hiring"
      title="Careers at VeggieDoor"
      description="A small, senior team rethinking how a city eats — from farm to door in under 90 minutes."
    >
      <section className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {perks.map(({ Icon, title, desc }) => (
          <div
            key={title}
            className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur"
          >
            <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-5" />
            </div>
            <div className="mt-4 font-serif text-lg font-bold text-foreground">{title}</div>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{desc}</p>
          </div>
        ))}
      </section>

      {showRiderForm ? (
        <section className="rounded-3xl border border-primary/20 bg-primary/5 backdrop-blur p-8 md:p-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="max-w-xl mx-auto">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-primary text-primary-foreground p-2 rounded-xl">
                <Truck className="size-6" />
              </div>
              <h2 className="font-serif text-3xl font-bold text-foreground">Join the Fleet</h2>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Full Name</label>
                  <input name="name" required className="w-full rounded-xl border border-border bg-background px-4 py-2 focus:ring-2 focus:ring-primary/20" placeholder="Ahmad Lone" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Phone Number</label>
                  <input name="phone" required type="tel" className="w-full rounded-xl border border-border bg-background px-4 py-2 focus:ring-2 focus:ring-primary/20" placeholder="+91 9906XXXXXX" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Email Address</label>
                <input name="email" required type="email" className="w-full rounded-xl border border-border bg-background px-4 py-2 focus:ring-2 focus:ring-primary/20" placeholder="ahmad@example.com" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Vehicle Type</label>
                  <select name="vehicle_type" className="w-full rounded-xl border border-border bg-background px-4 py-2 focus:ring-2 focus:ring-primary/20">
                    <option value="bike">Bike / Scooty</option>
                    <option value="cycle">Bicycle</option>
                    <option value="electric">Electric Vehicle</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Delivery Experience</label>
                  <select name="experience_years" className="w-full rounded-xl border border-border bg-background px-4 py-2 focus:ring-2 focus:ring-primary/20">
                    <option value="none">No experience</option>
                    <option value="1">1 Year</option>
                    <option value="2+">2+ Years</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Profile Photo</label>
                  <input name="photo" type="file" accept="image/*" required className="w-full text-xs file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">KYC Document (ID/License)</label>
                  <input name="kyc_doc" type="file" accept=".pdf,image/*" required className="w-full text-xs file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20" />
                </div>
              </div>
              <div className="pt-4 flex items-center gap-4">
                <button
                  type="submit"
                  disabled={mutation.isPending || uploading}
                  className="flex-1 bg-primary text-primary-foreground font-bold py-3 px-6 rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {(mutation.isPending || uploading) ? <Loader2 className="size-5 animate-spin" /> : <CheckCircle2 className="size-5" />}
                  {uploading ? "Uploading..." : "Submit Application"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRiderForm(false)}
                  className="px-6 py-3 rounded-xl border border-border font-medium hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8 md:p-10">
          <div className="flex items-center gap-3">
            <Briefcase className="size-5 text-primary" />
            <h2 className="font-serif text-3xl font-bold text-foreground">Open roles</h2>
          </div>
          <div className="mt-6 divide-y divide-border/60">
            {ROLES.map((r) => (
              <div
                key={r.title}
                className="py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <div className="font-semibold text-foreground">{r.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 font-semibold">
                      {r.team}
                    </span>
                    <span>{r.type}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3" />
                      {r.location}
                    </span>
                  </div>
                </div>
                {r.isRider ? (
                  <button
                    onClick={() => setShowRiderForm(true)}
                    className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold hover:bg-primary/90 transition-colors"
                  >
                    Apply Now
                    <ArrowRight className="size-4" />
                  </button>
                ) : (
                  <a
                    href={`mailto:help@veggiedoor.com?subject=Application — ${encodeURIComponent(r.title)}`}
                    className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                  >
                    Apply
                  </a>
                )}
              </div>
            ))}
          </div>

          <p className="mt-6 text-sm text-muted-foreground">
            Don't see a fit? Write to{" "}
            <a className="text-primary hover:underline" href="mailto:help@veggiedoor.com">
              help@veggiedoor.com
            </a>{" "}
            with a note and portfolio — we always meet exceptional people.
          </p>
        </section>
      )}
    </PageShell>
  );
}
