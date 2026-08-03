import { Link } from "@tanstack/react-router";
import {
  Mail,
  MapPin,
  Phone,
  Instagram,
  Twitter,
  Facebook,
  Youtube,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "./Logo";
import { useNavMenu, useSiteContent } from "@/lib/use-site-bundle";
import { useSiteSettings } from "@/lib/use-site-bundle";
import { socialUrl, telHref, type SocialPlatform } from "@/lib/social-url";

const SOCIAL_ICONS: Record<string, LucideIcon> = {
  Instagram,
  Twitter,
  Facebook,
  Youtube,
  YouTube: Youtube,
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
  const settings = useSiteSettings();
  // Prefer values from Website Settings when present, then fall back to
  // the legacy site_content.footer block so existing setups keep working.
  const brandName = settings.brand_name || "VeggieDoor";
  const copyright =
    settings.copyright || `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`;
  const tagline = settings.footer_tagline || footer.tagline;
  const email = settings.support_email || footer.email;
  const partnershipsEmail = settings.partnerships_email || footer.partnerships_email;
  const phone = settings.support_phone || footer.phone;
  const region = settings.address || footer.region;
  const socials = [
    {
      label: "Instagram",
      platform: "instagram" as SocialPlatform,
      icon: "Instagram",
      raw: settings.instagram,
    },
    {
      label: "Facebook",
      platform: "facebook" as SocialPlatform,
      icon: "Facebook",
      raw: settings.facebook,
    },
    {
      label: "Twitter",
      platform: "twitter" as SocialPlatform,
      icon: "Twitter",
      raw: settings.twitter,
    },
    {
      label: "YouTube",
      platform: "youtube" as SocialPlatform,
      icon: "Youtube",
      raw: settings.youtube,
    },
  ]
    .map((s) => ({ label: s.label, icon: s.icon, href: socialUrl(s.platform, s.raw) }))
    .filter((s): s is { label: string; icon: string; href: string } => !!s.href);
  // Fall back to the legacy site_content.footer socials, also normalized.
  const socialList = socials.length
    ? socials
    : (footer.socials ?? [])
        .map((s) => ({
          label: s.label,
          icon: s.icon,
          href: socialUrl((s.icon || s.label).toLowerCase() as SocialPlatform, s.href),
        }))
        .filter((s): s is { label: string; icon: string; href: string } => !!s.href);
  const columns = [
    { title: "Shop", items: shopLinks },
    { title: "Company", items: companyLinks },
    { title: "Support", items: supportLinks },
  ];
  return (
    <footer data-storefront-chrome="footer" className="mt-24 border-t border-border/60 bg-muted/40">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-4 max-w-sm">
            <Logo />
            {tagline && (
              <p className="mt-5 text-sm text-muted-foreground leading-relaxed">{tagline}</p>
            )}
            <div className="mt-6 space-y-3 text-sm">
              {email && (
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors"
                >
                  <Mail className="size-4 text-primary" />
                  <span>{email}</span>
                </a>
              )}
              {partnershipsEmail && (
                <a
                  href={`mailto:${partnershipsEmail}`}
                  className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors"
                >
                  <Mail className="size-4 text-primary" />
                  <span>{partnershipsEmail}</span>
                </a>
              )}
              {phone && (
                <a
                  href={telHref(phone) ?? footer.phone_href ?? "#"}
                  className="flex items-center gap-3 text-foreground/80 hover:text-primary transition-colors"
                >
                  <Phone className="size-4 text-primary" />
                  <span>{phone}</span>
                </a>
              )}
              {region && (
                <Link
                  to="/delivery-areas"
                  className="flex items-start gap-3 text-foreground/80 hover:text-primary transition-colors"
                >
                  <MapPin className="size-4 text-primary mt-0.5" />
                  <span>{region}</span>
                </Link>
              )}
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title} className="md:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-foreground mb-4">
                {col.title}
              </h4>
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
                      <Link
                        to={l.href}
                        className="hover:text-primary transition-colors focus-visible:text-primary"
                      >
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
            <span>{copyright}</span>
            {footer.tagline_bottom && (
              <>
                <span className="hidden sm:inline">·</span>
                <span>{footer.tagline_bottom}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {socialList.map((s) => {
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
