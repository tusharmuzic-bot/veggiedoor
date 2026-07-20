import { Link } from "@tanstack/react-router";
import { Mail, MapPin, Phone, Instagram, Twitter, Facebook, Youtube } from "lucide-react";
import { Logo } from "./Logo";

const shopLinks = [
  { label: "Leafy Greens", to: "/category/$slug", params: { slug: "leafy" } },
  { label: "Root Crops", to: "/category/$slug", params: { slug: "root" } },
  { label: "Seasonal", to: "/category/$slug", params: { slug: "seasonal" } },
  { label: "Organic", to: "/category/$slug", params: { slug: "organic" } },
  { label: "Exotic", to: "/category/$slug", params: { slug: "exotic" } },
  { label: "Herbs", to: "/category/$slug", params: { slug: "herbs" } },
] as const;

const companyLinks = [
  { label: "About Us", to: "/about" },
  { label: "Our Farms", to: "/farms" },
  { label: "Sustainability", to: "/sustainability" },
  { label: "Careers", to: "/careers" },
  { label: "Contact", to: "/contact" },
] as const;

const supportLinks = [
  { label: "Help Center", to: "/help" },
  { label: "Delivery Areas", to: "/delivery-areas" },
  { label: "Track Order", to: "/track" },
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Terms of Service", to: "/terms" },
] as const;

const socials = [
  { label: "Instagram", href: "https://instagram.com", Icon: Instagram },
  { label: "Twitter", href: "https://twitter.com", Icon: Twitter },
  { label: "Facebook", href: "https://facebook.com", Icon: Facebook },
  { label: "YouTube", href: "https://youtube.com", Icon: Youtube },
];

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border/60 bg-muted/40">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-4 max-w-sm">
            <Logo />
            <p className="mt-5 text-sm text-muted-foreground leading-relaxed">
              Farm-fresh vegetables, fruits and herbs — hand-picked from Jammu growers, delivered the same day, guided by an AI nutrition assistant.
            </p>
            <div className="mt-6 space-y-3 text-sm">
              <a href="mailto:help@veggiedoor.com" className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors">
                <Mail className="size-4 text-primary" />
                <span>help@veggiedoor.com</span>
              </a>
              <a href="mailto:brandpartnerships@veggiedoor.com" className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors">
                <Mail className="size-4 text-primary" />
                <span>brandpartnerships@veggiedoor.com</span>
              </a>
              <a href="tel:+911910000000" className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors">
                <Phone className="size-4 text-primary" />
                <span>+91 191 000 0000</span>
              </a>
              <Link to="/delivery-areas" className="flex items-start gap-3 text-foreground/80 hover:text-primary transition-colors">
                <MapPin className="size-4 text-primary mt-0.5" />
                <span>Serving Jammu & nearby areas</span>
              </Link>
            </div>
          </div>

          {[
            { title: "Shop", items: shopLinks },
            { title: "Company", items: companyLinks },
            { title: "Support", items: supportLinks },
          ].map((col) => (
            <div key={col.title} className="md:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-foreground mb-4">{col.title}</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                {col.items.map((l) => (
                  <li key={l.label}>
                    {"params" in l ? (
                      <Link to={l.to} params={l.params} className="hover:text-primary transition-colors focus-visible:text-primary">
                        {l.label}
                      </Link>
                    ) : (
                      <Link to={l.to} className="hover:text-primary transition-colors focus-visible:text-primary">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} VeggieDoor. All rights reserved.</span>
            <span className="hidden sm:inline">·</span>
            <span>Made with fresh produce and fresher code in Jammu.</span>
          </div>
          <div className="flex items-center gap-2">
            {socials.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                className="grid size-9 place-items-center rounded-full border border-border/60 text-muted-foreground hover:text-primary hover:border-primary/60 transition-colors"
              >
                <Icon className="size-4" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}