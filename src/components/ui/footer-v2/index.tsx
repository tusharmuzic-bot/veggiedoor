import React from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Link } from '@tanstack/react-router';
import { z } from 'zod';

export interface FooterLink {
  label: string;
  href: string;
  open_in_new_tab?: boolean;
}

export interface FooterLinkGroup {
  title: string;
  links: FooterLink[];
}

export interface SocialLink {
  icon: React.ReactNode;
  href: string;
  label: string;
}

export interface Footer2Props {
  logo: React.ReactNode;
  brandName: string;
  tagline: string;
  socialLinks: SocialLink[];
  socialText: string;
  linkGroups: FooterLinkGroup[];
  newsletterTitle: string;
  newsletterSubtitle: string;
  newsletterPlaceholder?: string;
  newsletterButtonText?: string;
  newsletterLoading?: boolean;
  /** Inline (non-floating) result message for the async subscribe call. */
  newsletterStatus?: { kind: "success" | "error"; message: string } | null;
  onNewsletterSubscribe?: (email: string) => void;
  copyright: string;
  floatingIcon?: React.ReactNode;
  className?: string;
}

export function Footer2({
  logo,
  brandName,
  tagline,
  socialLinks,
  socialText,
  linkGroups,
  newsletterTitle,
  newsletterSubtitle,
  newsletterPlaceholder = 'Enter email address',
  newsletterButtonText = 'Subscribe',
  newsletterLoading = false,
  newsletterStatus = null,
  onNewsletterSubscribe,
  copyright,
  floatingIcon,
  className,
}: Footer2Props) {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    try {
      z.string().email("Please enter a valid email address").parse(email);
      if (onNewsletterSubscribe) {
        onNewsletterSubscribe(email);
        setEmail("");
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        setError(err.errors[0].message);
      }
    }
  };
  return (
    <footer className={cn("bg-background border-t border-border", className)}>
      <div className="mx-auto max-w-7xl px-6 py-12 md:py-16">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-4 flex flex-col space-y-6">
            <div className="flex items-center space-x-3">
              <div className="text-primary scale-110">{logo}</div>
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed max-w-xs">
              {tagline}
            </p>
            <div className="flex flex-col space-y-4">
              <span className="text-sm font-semibold">{socialText}</span>
              <div className="flex space-x-4">
                {socialLinks.map((social, idx) => (
                  <a
                    key={idx}
                    href={social.href}
                    aria-label={social.label}
                    target="_blank"
                    rel="noreferrer"
                    className="text-muted-foreground hover:text-primary transition-colors"
                    onClick={() => {
                      import("posthog-js").then(({ default: posthog }) => {
                        posthog.capture("social_link_clicked", { platform: social.label, href: social.href });
                      });
                    }}
                  >
                    {social.icon}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Links Columns */}
          <div className="md:col-span-8">
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:grid-cols-3">
              {linkGroups.map((group, idx) => (
                <div key={idx} className="flex flex-col space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider">{group.title}</h3>
                  <ul className="flex flex-col space-y-2">
                    {group.links.map((link, lIdx) => (
                      <li key={lIdx}>
                        {link.href.startsWith("http") ? (
                          <a
                            href={link.href}
                            target={link.open_in_new_tab ? "_blank" : undefined}
                            rel={link.open_in_new_tab ? "noreferrer" : undefined}
                            className="text-sm text-muted-foreground hover:text-primary transition-colors"
                          >
                            {link.label}
                          </a>
                        ) : (
                          <Link
                            to={link.href}
                            className="text-sm text-muted-foreground hover:text-primary transition-colors"
                          >
                            {link.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              
              {/* Newsletter Column */}
              <div className="col-span-2 sm:col-span-1 md:col-span-1 flex flex-col space-y-4">
                <div className="flex flex-col space-y-2">
                  <span className="text-xs font-medium text-primary uppercase tracking-tighter">
                    {newsletterSubtitle}
                  </span>
                  <h3 className="text-sm font-bold uppercase tracking-wider">{newsletterTitle}</h3>
                </div>
                <form className="flex flex-col space-y-2" onSubmit={handleSubmit}>
                  <Input
                    type="email"
                    placeholder={newsletterPlaceholder}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={cn("bg-muted border-none h-9 text-sm", error && "ring-1 ring-destructive")}
                  />
                  {error && (
                    <p className="text-[10px] text-destructive px-1" role="alert" data-testid="newsletter-status">
                      {error}
                    </p>
                  )}
                  {!error && newsletterStatus && (
                    <p
                      role={newsletterStatus.kind === "error" ? "alert" : "status"}
                      aria-live="polite"
                      data-testid="newsletter-status"
                      className={cn(
                        "text-[10px] px-1",
                        newsletterStatus.kind === "error" ? "text-destructive" : "text-primary",
                      )}
                    >
                      {newsletterStatus.message}
                    </p>
                  )}
                  <Button type="submit" size="sm" className="w-full relative overflow-hidden" disabled={newsletterLoading}>
                    {newsletterLoading ? (
                      <span className="flex items-center gap-2">
                        <span className="size-3 border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin rounded-full" />
                        Processing...
                      </span>
                    ) : newsletterButtonText}
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-muted-foreground">{copyright}</p>
          {floatingIcon && (
            <div className="text-primary animate-bounce">
              {floatingIcon}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
