import React from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FooterLink {
  label: string;
  href: string;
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
  copyright,
  floatingIcon,
  className,
}: Footer2Props) {
  return (
    <footer className={cn("bg-background border-t border-border", className)}>
      <div className="mx-auto max-w-7xl px-6 py-12 md:py-16">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-4 flex flex-col space-y-6">
            <div className="flex items-center space-x-3">
              <div className="text-primary">{logo}</div>
              <span className="text-xl font-bold tracking-tight">{brandName}</span>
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
                    className="text-muted-foreground hover:text-primary transition-colors"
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
                        <a
                          href={link.href}
                          className="text-sm text-muted-foreground hover:text-primary transition-colors"
                        >
                          {link.label}
                        </a>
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
                <form className="flex flex-col space-y-2" onSubmit={(e) => e.preventDefault()}>
                  <Input
                    type="email"
                    placeholder={newsletterPlaceholder}
                    className="bg-muted border-none h-9 text-sm"
                  />
                  <Button type="submit" size="sm" className="w-full">
                    {newsletterButtonText}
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
