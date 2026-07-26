// Premium account mega-menu. Grouped, iconified links to every Account
// Center surface. Mobile: full-screen sheet. Desktop: 2-column popover.
// Every item is a real <Link>; nothing labeled "Soon".
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  User, Package, Heart, MapPin, CreditCard, Gift, Bell, BellRing, Shield,
  Settings, Sparkles, LifeBuoy, UserPlus, Radar, LayoutDashboard, LogOut, ChevronRight, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { User as SbUser } from "@supabase/supabase-js";
import { fetchUserRoles, hasAdminAccess } from "@/lib/admin-permissions";

type Item = { label: string; to: string; icon: React.ComponentType<{ className?: string }>; hint?: string };
type Group = { title: string; items: Item[] };

const GROUPS: Group[] = [
  {
    title: "Account",
    items: [
      { label: "Overview", to: "/account", icon: LayoutDashboard, hint: "Snapshot of your account" },
      { label: "My profile", to: "/account/profile", icon: User, hint: "Name, photo, contact" },
    ],
  },
  {
    title: "Shopping",
    items: [
      { label: "Orders", to: "/account/orders", icon: Package, hint: "History, invoices, reorder" },
      { label: "Live tracking", to: "/account/track", icon: Radar, hint: "Active deliveries" },
      { label: "Wishlist", to: "/wishlist", icon: Heart },
      { label: "Addresses", to: "/account/addresses", icon: MapPin, hint: "Home, office, other" },
      { label: "Payment methods", to: "/account/payment-methods", icon: CreditCard },
    ],
  },
  {
    title: "Rewards",
    items: [
      { label: "Coupons & rewards", to: "/account/rewards", icon: Gift },
      { label: "Invite friends", to: "/account/invite", icon: UserPlus, hint: "Earn credit" },
    ],
  },
  {
    title: "Communications",
    items: [
      { label: "Notification inbox", to: "/account/inbox", icon: Bell },
      { label: "Notification preferences", to: "/account/notifications", icon: BellRing },
      { label: "AI conversations", to: "/account/ai", icon: Sparkles },
    ],
  },
  {
    title: "Settings",
    items: [
      { label: "Security & privacy", to: "/account/security", icon: Shield },
      { label: "Account settings", to: "/account/settings", icon: Settings, hint: "Theme, language, region" },
    ],
  },
  {
    title: "Support",
    items: [
      { label: "Help & support", to: "/account/support", icon: LifeBuoy, hint: "Tickets, FAQs, contact" },
    ],
  },
];

export function ProfileMenu({ user }: { user: SbUser }) {
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { setOpen(false); setMobileOpen(false); }
    }
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    fetchUserRoles(user.id).then((roles) => {
      if (alive) setIsAdmin(hasAdminAccess(roles));
    });
    return () => { alive = false; };
  }, [user.id]);

  async function signOut() {
    setOpen(false); setMobileOpen(false);
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/", replace: true });
  }

  const displayName = (user.user_metadata?.display_name as string | undefined)
    ?? user.email?.split("@")[0] ?? "there";
  const initial = (displayName ?? "V").toString().charAt(0).toUpperCase();
  const avatarUrl = user.user_metadata?.avatar_url as string | undefined;
  const groups = isAdmin
    ? [
        {
          title: "Admin",
          items: [
            { label: "Open admin panel", to: "/admin", icon: Shield, hint: "CMS dashboard" },
          ],
        },
        ...GROUPS,
      ]
    : GROUPS;

  const AvatarButton = ({ onClick, ariaExpanded }: { onClick: () => void; ariaExpanded: boolean }) => (
    <button
      onClick={onClick}
      aria-label="Account menu"
      aria-haspopup="menu"
      aria-expanded={ariaExpanded}
      className="grid size-11 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/15 transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 overflow-hidden"
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="size-11 rounded-full object-cover" />
      ) : (
        <span className="text-sm font-bold">{initial}</span>
      )}
    </button>
  );

  const Header = () => (
    <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3.5 bg-gradient-to-br from-primary/5 to-transparent">
      <div className="grid size-11 place-items-center rounded-full bg-primary/15 text-primary overflow-hidden">
        {avatarUrl ? <img src={avatarUrl} alt="" className="size-11 rounded-full object-cover" /> : <span className="text-sm font-bold">{initial}</span>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
      </div>
      <Link to="/account/profile" onClick={() => { setOpen(false); setMobileOpen(false); }} className="text-[10px] font-bold uppercase tracking-wider text-primary hover:underline">
        Edit
      </Link>
    </div>
  );

  const Body = ({ onNav }: { onNav: () => void }) => (
    <div className="grid gap-x-4 gap-y-2 p-2 sm:grid-cols-2">
      {groups.map((g) => (
        <div key={g.title} className="p-1.5">
          <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">{g.title}</p>
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.to}>
                <Link
                  to={it.to}
                  onClick={onNav}
                  className="group flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  <it.icon className="size-4 shrink-0 text-primary/80" />
                  <span className="flex-1 truncate">
                    <span className="font-medium text-foreground">{it.label}</span>
                    {it.hint && <span className="ml-1 text-[11px] text-muted-foreground/80">· {it.hint}</span>}
                  </span>
                  <ChevronRight className="size-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <div ref={wrapRef} className="relative hidden sm:block">
        <AvatarButton onClick={() => setOpen((v) => !v)} ariaExpanded={open} />
        {open && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-[560px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-2xl backdrop-blur-md"
          >
            <Header />
            <Body onNav={() => setOpen(false)} />
            <button
              onClick={signOut}
              className="flex w-full items-center gap-2 border-t border-border/60 px-4 py-3 text-left text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-4" /> Sign out
            </button>
          </div>
        )}
      </div>

      {/* Mobile */}
      <div className="sm:hidden">
        <AvatarButton onClick={() => setMobileOpen(true)} ariaExpanded={mobileOpen} />
        {mobileOpen && (
          <div className="fixed inset-0 z-[80] flex flex-col bg-background/95 backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
              <p className="text-sm font-bold uppercase tracking-widest text-primary">Your account</p>
              <button onClick={() => setMobileOpen(false)} aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-muted">
                <X className="size-5" />
              </button>
            </div>
            <Header />
            <div className="flex-1 overflow-y-auto">
              <Body onNav={() => setMobileOpen(false)} />
            </div>
            <button
              onClick={signOut}
              className="flex items-center justify-center gap-2 border-t border-border/60 px-4 py-4 text-sm font-semibold text-destructive hover:bg-muted"
            >
              <LogOut className="size-4" /> Sign out
            </button>
          </div>
        )}
      </div>
    </>
  );
}