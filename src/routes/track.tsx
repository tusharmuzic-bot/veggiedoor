import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Circle, Truck, MapPin, Phone, MessageCircle, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";

export const Route = createFileRoute("/track")({
  component: TrackPage,
  head: () => ({ meta: [{ title: "Track order · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

const STEPS = [
  { id: 1, label: "Order confirmed", time: "10:22 AM", done: true, active: false },
  { id: 2, label: "Harvest packed", time: "10:38 AM", done: true, active: false },
  { id: 3, label: "Out for delivery", time: "10:52 AM", done: true, active: false },
  { id: 4, label: "Arriving soon", time: "~14 min", done: false, active: true },
  { id: 5, label: "Delivered", time: "", done: false, active: false },
];

function TrackPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-12 md:py-16">
        <div className="mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Live tracking</p>
          <h1 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">Order #VG-24011</h1>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="rounded-3xl overflow-hidden border border-border/60 bg-card">
            <div className="relative h-72 bg-gradient-to-br from-primary/20 via-accent-warm/10 to-primary/5 grid place-items-center">
              <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, currentColor 1px, transparent 1px), radial-gradient(circle at 70% 60%, currentColor 1px, transparent 1px)", backgroundSize: "24px 24px", color: "var(--color-primary)" }} aria-hidden />
              <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 2, repeat: Infinity }} className="relative grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-soft)]">
                <Truck className="size-7" />
              </motion.div>
              <div className="absolute bottom-4 left-4 right-4 glass-strong rounded-2xl px-4 py-3 flex items-center gap-3">
                <MapPin className="size-4 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Arriving at</p>
                  <p className="text-sm font-semibold text-foreground truncate">42 Rosewood Lane, Bengaluru</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-muted-foreground">ETA</p>
                  <p className="font-serif text-xl text-primary leading-none">14 min</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <ol className="space-y-5">
                {STEPS.map((s) => (
                  <li key={s.id} className="flex items-start gap-4">
                    <span className={`mt-0.5 grid size-6 place-items-center rounded-full ${s.done ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                      {s.done ? <CheckCircle2 className="size-4" /> : <Circle className={`size-3 ${s.active ? "animate-pulse fill-primary text-primary" : ""}`} />}
                    </span>
                    <div className="flex-1">
                      <p className={`text-sm font-semibold ${s.done || s.active ? "text-foreground" : "text-muted-foreground"}`}>{s.label}</p>
                      {s.time && <p className="text-xs text-muted-foreground mt-0.5">{s.time}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <aside className="space-y-4">
            <div className="rounded-3xl border border-border/60 bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Your rider</p>
              <div className="mt-3 flex items-center gap-3">
                <div className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary font-serif text-xl">A</div>
                <div>
                  <p className="font-semibold text-foreground">Arjun M.</p>
                  <p className="text-xs text-muted-foreground">4.98 ★ · 2,140 deliveries</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button className="inline-flex items-center justify-center gap-2 rounded-full bg-primary/10 py-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors">
                  <Phone className="size-3.5" /> Call
                </button>
                <button className="inline-flex items-center justify-center gap-2 rounded-full bg-primary/10 py-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors">
                  <MessageCircle className="size-3.5" /> Chat
                </button>
              </div>
            </div>
            <div className="rounded-3xl border border-border/60 bg-card p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                <Clock className="size-3.5" /> Delivery slot
              </div>
              <p className="mt-2 font-serif text-2xl text-foreground">Today · 11:00 – 11:20 AM</p>
              <p className="mt-2 text-xs text-muted-foreground">On the way with 8 items · Contactless drop-off</p>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
}