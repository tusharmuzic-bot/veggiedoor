import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageShell } from "@/components/veggie/PageShell";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { Mail, MessageSquare, Send, CheckCircle2, Loader2, Phone, MapPin } from "lucide-react";
import { submitSupportTicket } from "@/lib/support.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support — VeggieDoor" },
      { name: "description", content: "Need help with your order? Contact VeggieDoor support for assistance with deliveries, payments, or product quality." },
    ],
  }),
  component: SupportPage,
});

function SupportPage() {
  const [submitted, setSubmitted] = useState(false);
  const submitTicket = useServerFn(submitSupportTicket);

  const mutation = useMutation({
    mutationFn: (data: { name: string; email: string; subject: string; message: string }) => 
      submitTicket({ data }),
    onSuccess: () => {
      setSubmitted(true);
      toast.success("Support ticket submitted!");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to submit ticket");
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    mutation.mutate({
      name: formData.get("name") as string,
      email: formData.get("email") as string,
      subject: formData.get("subject") as string,
      message: formData.get("message") as string,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageShell
        eyebrow="Help Center"
        title="We're here to help"
        description="Have a question about your order or our service? Send us a message and our team will get back to you within 2 hours during operating hours."
      >
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {submitted ? (
              <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-12 text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="mx-auto mb-6 grid size-16 place-items-center rounded-full bg-emerald-500 text-white">
                  <CheckCircle2 className="size-8" />
                </div>
                <h2 className="font-serif text-3xl font-bold text-foreground">Message Received</h2>
                <p className="mt-4 text-muted-foreground max-w-md mx-auto leading-relaxed">
                  Thank you for reaching out. A support specialist has been assigned to your request and will contact you via email shortly.
                </p>
                <button 
                  onClick={() => setSubmitted(false)}
                  className="mt-8 font-bold text-primary hover:underline"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <section className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8 md:p-10">
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Your Name</label>
                      <input 
                        name="name" 
                        required 
                        className="w-full rounded-2xl border border-border bg-background px-4 py-3 focus:ring-2 focus:ring-primary/20 outline-none transition-all" 
                        placeholder="Arjun Sharma" 
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Email Address</label>
                      <input 
                        name="email" 
                        type="email" 
                        required 
                        className="w-full rounded-2xl border border-border bg-background px-4 py-3 focus:ring-2 focus:ring-primary/20 outline-none transition-all" 
                        placeholder="arjun@example.com" 
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Subject</label>
                    <input 
                      name="subject" 
                      required 
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 focus:ring-2 focus:ring-primary/20 outline-none transition-all" 
                      placeholder="Order #VD-1234 delivery delay" 
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Message</label>
                    <textarea 
                      name="message" 
                      required 
                      rows={5}
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none" 
                      placeholder="How can we help you today?" 
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="w-full sm:w-auto bg-primary text-primary-foreground font-bold py-4 px-8 rounded-full hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 disabled:opacity-50 inline-flex items-center justify-center gap-2"
                  >
                    {mutation.isPending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />}
                    Send Message
                  </button>
                </form>
              </section>
            )}
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-8">
              <h3 className="font-serif text-xl font-bold mb-6">Contact Info</h3>
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary shrink-0">
                    <Phone className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Call us</div>
                    <div className="font-bold">+91 99060 XXXXX</div>
                    <div className="text-xs text-muted-foreground mt-0.5">Mon–Sun, 7 AM – 10 PM</div>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary shrink-0">
                    <Mail className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email</div>
                    <div className="font-bold text-primary">help@veggiedoor.com</div>
                    <div className="text-xs text-muted-foreground mt-0.5">2-hour response time</div>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary shrink-0">
                    <MapPin className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Office</div>
                    <div className="font-bold">Gandhi Nagar, Jammu</div>
                    <div className="text-xs text-muted-foreground mt-0.5">Jammu & Kashmir, 180004</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-primary/20 bg-primary/5 p-8">
              <h3 className="font-serif text-xl font-bold mb-4">Real-time Support</h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-6">
                Logged in users can use the live chat for instant assistance with active orders.
              </p>
              <button className="w-full py-3 rounded-full bg-primary text-primary-foreground font-bold text-sm shadow-md hover:bg-primary/90 transition-colors">
                Open Live Chat
              </button>
            </div>
          </div>
        </div>
      </PageShell>
      <Footer />
    </div>
  );
}
