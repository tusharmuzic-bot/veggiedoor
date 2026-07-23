import { Link } from "@tanstack/react-router";
import { ReduceMotionToggle } from "@/components/veggie/ReduceMotionToggle";
import { Mail, MapPin, Phone, Instagram, Twitter, Facebook, Youtube, type LucideIcon } from "lucide-react";
import { Logo } from "./Logo";
import { useNavMenu, useSiteContent } from "@/lib/use-site-bundle";

const SOCIAL_ICONS: Record<string, LucideIcon> = {
  Instagram, Twitter, Facebook, Youtube, YouTube: Youtube,
};

type FooterContent = {
  tagline?: string;
  email?: string;
  partnerships_email?: string;
  phone?: string;
  phone_href?: string;
  region?: string;
  tagline_bottom?: string;
  socials?: Array<{ label: string; href: string; icon: string }>;
};

export function Footer() {
  const shopLinks = useNavMenu("footer_shop");
  const companyLinks = useNavMenu("footer_company");
  const supportLinks = useNavMenu("footer_support");
  const footer = useSiteContent<FooterContent>("footer", {}) ?? {};
  const columns = [
    { title: "Shop", items: shopLinks },
    { title: "Company", items: companyLinks },
    { title: "Support", items: supportLinks },
  ];
  return (
    <footer className="mt-24 border-t border-border/60 bg-muted/40">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-4 max-w-sm">
            <Logo />
            {footer.tagline && (
              <p className="mt-5 text-sm text-muted-foreground leading-relaxed">{footer.tagline}</p>
            )}
            <div className="mt-6 space-y-3 text-sm">
              {footer.email && (
                <a href={`mailto:${footer.email}`} className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors">
                  <Mail className="size-4 text-primary" /><span>{footer.email}</span>
                </a>
              )}
              {footer.partnerships_email && (
                <a href={`mailto:${footer.partnerships_email}`} className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors">
                  <Mail className="size-4 text-primary" /><span>{footer.partnerships_email}</span>
                </a>
              )}
              {footer.phone && (
                <a href={footer.phone_href ?? `tel:${footer.phone.replace(/\s+/g, "")}`} className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors">
                  <Phone className="size-4 text-primary" /><span>{footer.phone}</span>
                </a>
              )}
              {footer.region && (
                <Link to="/delivery-areas" className="flex items-start gap-3 text-foreground/80 hover:text-primary transition-colors">
                  <MapPin className="size-4 text-primary mt-0.5" /><span>{footer.region}</span>
                </Link>
              )}
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title} className="md:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-foreground mb-4">{col.title}</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                {col.items.map((l) => (
                  <li key={l.id}>
                    {l.href.startsWith("http") ? (
                      <a
                        href={l.href}
                        target={l.open_in_new_tab ? "_blank" : undefined}
                        rel={l.open_in_new_tab ? "noreferrer" : undefined}
                        className="hover:text-primary transition-colors focus-visible:text-primary"
                      >
                        {l.label}
                      </a>
                    ) : (
                      <Link to={l.href} className="hover:text-primary transition-colors focus-visible:text-primary">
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
            {footer.tagline_bottom && (
              <>
                <span className="hidden sm:inline">·</span>
                <span>{footer.tagline_bottom}</span>
              </>
            )}
            <span className="hidden sm:inline">·</span>
            <ReduceMotionToggle compact />
          </div>
          <div className="flex items-center gap-2">
            {(footer.socials ?? []).map((s) => {
              const Icon = SOCIAL_ICONS[s.icon] ?? Instagram;
              return (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={s.label}
                  className="grid size-9 place-items-center rounded-full border border-border/60 text-muted-foreground hover:text-primary hover:border-primary/60 transition-colors"
                >
                  <Icon className="size-4" />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}