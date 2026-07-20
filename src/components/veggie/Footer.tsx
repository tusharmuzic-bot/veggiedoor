import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border/60 bg-muted/40">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2 max-w-sm">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground">
                <Sparkles className="size-4" />
              </span>
              <span className="font-serif text-xl font-black text-primary tracking-tight">VeggieDoor</span>
            </div>
            <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
              Farm-fresh vegetables, fruits and herbs — sourced from growers in your region, delivered the same day, guided by an AI nutrition assistant.
            </p>
          </div>
          {[
            { title: "Shop", links: ["Leafy Greens", "Root Crops", "Seasonal", "Organic", "Herbs"] },
            { title: "Company", links: ["Our Farms", "Sustainability", "Careers", "Contact"] },
            { title: "Support", links: ["Help Center", "Delivery Areas", "Privacy", "Terms"] },
          ].map((col) => (
            <div key={col.title}>
              <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-foreground mb-4">{col.title}</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                {col.links.map((l) => (
                  <li key={l}><a href="#" className="hover:text-primary transition-colors focus-visible:text-primary">{l}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 pt-8 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} VeggieDoor. Built for the modern kitchen.</span>
          <span>Made with fresh produce and fresher code.</span>
        </div>
      </div>
    </footer>
  );
}